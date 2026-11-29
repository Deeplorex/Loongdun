import { describe, expect, it } from "vitest";
import {
  emptyAsset,
  FIELD_TEMPLATES,
  FILE_FIELD_KEYS,
  filePassphrase,
  getKeyType,
  getServerAuthMethod,
  KEY_MANAGED_FIELD_KEYS,
  KEY_TYPE_LABELS,
  switchAssetKind,
  switchKeyType,
  switchServerAuthMethod,
} from "./assetTemplates";
import type { AssetInput } from "../types";

const KEY_TYPES = Object.keys(KEY_TYPE_LABELS) as (keyof typeof KEY_TYPE_LABELS)[];
const fieldsOf = (keyType: keyof typeof KEY_TYPE_LABELS) =>
  switchKeyType(emptyAsset("secret_file"), keyType).fields;
const setValue = (input: AssetInput, key: string, value: string): AssetInput => ({
  ...input,
  fields: input.fields.map((item) => (item.key === key ? { ...item, value } : item)),
});

describe("asset templates", () => {
  it("covers every supported long-lived asset kind", () => {
    expect(Object.keys(FIELD_TEMPLATES)).toEqual([
      "web_account",
      "api_credential",
      "server",
      "database",
      "recovery",
      "secret_file",
    ]);
  });

  it("defines the concise standard field list for every asset kind", () => {
    expect(
      Object.fromEntries(
        Object.entries(FIELD_TEMPLATES).map(([kind, fields]) => [
          kind,
          fields.map((item) => item.key),
        ]),
      ),
    ).toEqual({
      web_account: [
        "username",
        "password",
        "login_url",
        "totp_secret",
        "backup_codes",
        "recovery_contact",
      ],
      api_credential: ["api_key", "access_key_id", "secret_access_key", "token", "scopes", "quota"],
      server: ["host", "port", "provider", "os", "auth_method", "username", "password"],
      database: ["engine", "host", "port", "database", "username", "password", "connection_mode"],
      recovery: ["recovery_code", "pin", "security_question", "security_answer", "license_key"],
      secret_file: ["passphrase", "purpose"],
    });
    expect(FIELD_TEMPLATES.web_account.find((item) => item.key === "totp_secret")?.label).toBe(
      "TOTP 密钥",
    );
  });

  it("preserves matching field values when switching kind", () => {
    const account = emptyAsset("web_account");
    const username = account.fields.find((item) => item.key === "username");
    if (username) username.value = "caozh";
    const server = switchAssetKind(account, "server");
    expect(server.fields.find((item) => item.key === "username")?.value).toBe("caozh");
    expect(server.fields.find((item) => item.key === "port")?.value).toBe("22");
  });

  it("uses mutually exclusive password and SSH key fields for servers", () => {
    const passwordServer = emptyAsset("server");
    expect(getServerAuthMethod(passwordServer)).toBe("password");
    expect(passwordServer.fields.some((item) => item.key === "password")).toBe(true);
    expect(passwordServer.fields.some((item) => item.key === "private_key")).toBe(false);

    const keyServer = switchServerAuthMethod(passwordServer, "ssh_key");
    expect(getServerAuthMethod(keyServer)).toBe("ssh_key");
    expect(keyServer.fields.some((item) => item.key === "password")).toBe(false);
    expect(keyServer.fields.some((item) => item.key === "private_key")).toBe(true);
    expect(keyServer.fields.some((item) => item.key === "key_passphrase")).toBe(true);
  });

  it("gives every key type the fields its platform actually issues", () => {
    expect(KEY_TYPES).toEqual([
      "generic",
      "ssh",
      "tls",
      "code_signing",
      "wechat_pay",
      "alipay",
      "wechat_app",
      "open_platform",
      "apple",
      "android",
      "pgp",
      "signing",
    ]);
    // A WeChat Pay merchant signs with a private key, shows a certificate and
    // verifies answers with a public key; both key versions and the ids ride along.
    expect(fieldsOf("wechat_pay").map((item) => item.key)).toEqual([
      "key_type",
      "mchid",
      "appid",
      "apiv3_key",
      "api_key_v2",
      "private_key",
      "certificate",
      "cert_serial",
      "platform_key",
      "platform_serial",
      "notify_url",
    ]);
    // Alipay has a public-key mode and a certificate mode with three certificates.
    expect(fieldsOf("alipay").map((item) => item.key)).toEqual([
      "key_type",
      "appid",
      "private_key",
      "public_key",
      "alipay_public_key",
      "app_cert",
      "alipay_cert",
      "root_cert",
      "aes_key",
    ]);
    // Generic keys keep the two fields existing credentials already have.
    expect(fieldsOf("generic").map((item) => item.key)).toEqual(["passphrase", "purpose"]);

    // Field keys are unique per type, and together they are exactly the keys
    // the key kind manages, so no field of another type leaks out as custom.
    const everyKey = new Set<string>();
    for (const keyType of KEY_TYPES) {
      const keys = fieldsOf(keyType).map((item) => item.key);
      expect(new Set(keys).size, keyType).toBe(keys.length);
      for (const key of keys) everyKey.add(key);
    }
    expect(everyKey).toEqual(KEY_MANAGED_FIELD_KEYS);
  });

  it("masks key material and keeps platform identifiers visible", () => {
    for (const keyType of KEY_TYPES) {
      for (const item of fieldsOf(keyType)) {
        if (FILE_FIELD_KEYS.has(item.key))
          expect(item.sensitive, `${keyType}.${item.key}`).toBe(true);
      }
    }
    const wechatPay = fieldsOf("wechat_pay");
    for (const key of ["mchid", "appid", "cert_serial", "platform_serial", "notify_url"]) {
      expect(wechatPay.find((item) => item.key === key)?.sensitive, key).toBe(false);
    }
    for (const key of ["apiv3_key", "api_key_v2", "private_key", "certificate", "platform_key"]) {
      expect(wechatPay.find((item) => item.key === key)?.sensitive, key).toBe(true);
    }
  });

  it("switches the key type: shared values and custom fields stay, the rest follows", () => {
    const wechatPay = setValue(
      switchKeyType(emptyAsset("secret_file"), "wechat_pay"),
      "appid",
      "wx1234567890",
    );
    // Platforms that issue exactly one kind of key fill the platform field.
    expect(wechatPay.platform).toBe("微信支付");
    expect(getKeyType(wechatPay)).toBe("wechat_pay");

    const typedPlatform = { ...wechatPay, platform: "我的小程序后台" };
    const miniProgram = switchKeyType(
      {
        ...typedPlatform,
        fields: [
          ...typedPlatform.fields,
          { key: "custom_1", label: "负责人", value: "张三", sensitive: false },
        ],
      },
      "wechat_app",
    );
    // A platform the user typed is kept over the default of the new type.
    expect(miniProgram.platform).toBe("我的小程序后台");
    expect(miniProgram.fields.map((item) => item.key)).toEqual([
      "key_type",
      "appid",
      "app_secret",
      "upload_key",
      "message_token",
      "encoding_aes_key",
      "custom_1",
    ]);
    // The AppID is shared by both types; merchant identifiers are not.
    expect(miniProgram.fields.find((item) => item.key === "appid")?.value).toBe("wx1234567890");
    expect(miniProgram.fields.find((item) => item.key === "key_type")?.value).toBe(
      "微信小程序 / 公众号",
    );
    expect(getKeyType(miniProgram)).toBe("wechat_app");

    expect(switchKeyType(miniProgram, "generic").fields.map((item) => item.key)).toEqual([
      "passphrase",
      "purpose",
      "custom_1",
    ]);
    expect(switchKeyType(wechatPay, "ssh").platform).toBe("");
    expect(switchKeyType(wechatPay, "alipay").platform).toBe("支付宝");
  });

  it("reads the key type of stored credentials and leaves other kinds alone", () => {
    expect(getKeyType(emptyAsset("secret_file"))).toBe("generic");
    expect(
      getKeyType({
        ...emptyAsset("secret_file"),
        fields: [
          { key: "key_type", label: "密钥类型", value: "Android 签名密钥", sensitive: false },
        ],
      }),
    ).toBe("android");
    const server = emptyAsset("server");
    expect(switchKeyType(server, "ssh")).toBe(server);
    // A typed key is still a `secret_file` to the vault.
    expect(switchKeyType(emptyAsset("secret_file"), "wechat_pay").kind).toBe("secret_file");
    expect(FIELD_TEMPLATES.secret_file.map((item) => item.key)).toEqual(["passphrase", "purpose"]);
  });

  it("unlocks imported files with the passphrase field of that key type", () => {
    expect(filePassphrase(setValue(emptyAsset("secret_file"), "passphrase", "open-sesame"))).toBe(
      "open-sesame",
    );
    expect(
      filePassphrase(
        setValue(switchKeyType(emptyAsset("secret_file"), "tls"), "cert_password", "pfx-secret"),
      ),
    ).toBe("pfx-secret");
    expect(
      filePassphrase(
        setValue(
          switchServerAuthMethod(emptyAsset("server"), "ssh_key"),
          "key_passphrase",
          "ssh-secret",
        ),
      ),
    ).toBe("ssh-secret");
    // WeChat Pay files are not protected by a passphrase of their own.
    expect(filePassphrase(switchKeyType(emptyAsset("secret_file"), "wechat_pay"))).toBe("");
  });
});
