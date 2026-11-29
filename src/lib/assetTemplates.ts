import type { AssetInput, AssetKind, SecretFieldInput } from "../types";

export const KIND_LABELS: Record<AssetKind, string> = {
  web_account: "网站账号",
  api_credential: "API 凭证",
  server: "服务器",
  database: "数据库",
  recovery: "恢复凭证",
  secret_file: "密钥 / 证书",
};

export const KIND_SHORT: Record<AssetKind, string> = {
  web_account: "账号",
  api_credential: "API",
  server: "主机",
  database: "数据",
  recovery: "恢复",
  secret_file: "密钥",
};

export type ServerAuthMethod = "password" | "ssh_key";

export const SERVER_AUTH_LABELS: Record<ServerAuthMethod, string> = {
  password: "用户名 + 密码",
  ssh_key: "用户名 + SSH 密钥",
};

const field = (key: string, label: string, sensitive = true, value = ""): SecretFieldInput => ({
  key,
  label,
  value,
  sensitive,
});

const serverFields = (authMethod: ServerAuthMethod): SecretFieldInput[] => [
  field("host", "IP / 主机名", false),
  field("port", "端口", false, "22"),
  field("provider", "云平台", false),
  field("os", "操作系统", false),
  field("auth_method", "登录方式", false, SERVER_AUTH_LABELS[authMethod]),
  field("username", "用户名", false),
  ...(authMethod === "password"
    ? [field("password", "登录密码")]
    : [field("private_key", "SSH 私钥"), field("key_passphrase", "密钥口令")]),
];

export const SERVER_MANAGED_FIELD_KEYS = new Set([
  "host",
  "port",
  "provider",
  "os",
  "auth_method",
  "username",
  "password",
  "private_key",
  "key_passphrase",
]);

// Standard fields whose value the user chooses themselves, so the in-app
// password generator is offered for them; provider-issued secrets (TOTP,
// backup codes, API keys…) are typed in manually.
export const GENERATABLE_FIELD_KEYS = new Set([
  "password",
  "key_passphrase",
  "passphrase",
  "cert_password",
  "keystore_password",
  "key_password",
]);

// Key assets (`secret_file`, the compatibility name) are specialised by a key
// type that swaps the standard field set, the way a server record swaps its
// login method. Field names follow what each platform actually issues.
export type KeyType =
  | "generic"
  | "ssh"
  | "tls"
  | "code_signing"
  | "wechat_pay"
  | "alipay"
  | "wechat_app"
  | "open_platform"
  | "apple"
  | "android"
  | "pgp"
  | "signing";

export const KEY_TYPE_LABELS: Record<KeyType, string> = {
  generic: "通用密钥文件",
  ssh: "SSH 密钥",
  tls: "TLS / SSL 证书",
  code_signing: "代码签名证书",
  wechat_pay: "微信支付",
  alipay: "支付宝开放平台",
  wechat_app: "微信小程序 / 公众号",
  open_platform: "开放平台应用密钥",
  apple: "Apple 签名与发布",
  android: "Android 签名密钥",
  pgp: "PGP / GPG 密钥",
  signing: "Webhook / 签名密钥",
};

const KEY_TYPE_FIELDS: Record<KeyType, SecretFieldInput[]> = {
  generic: [field("passphrase", "文件口令"), field("purpose", "用途", false)],
  ssh: [
    field("private_key", "私钥"),
    field("public_key", "公钥"),
    field("key_passphrase", "私钥口令"),
    field("key_fingerprint", "指纹", false),
  ],
  tls: [
    field("certificate", "证书 / 证书链"),
    field("private_key", "私钥"),
    field("ca_chain", "中间证书 / CA 证书"),
    field("cert_password", "证书口令（PFX / JKS）"),
    field("domain", "域名", false),
    field("issuer", "签发机构", false),
  ],
  code_signing: [
    field("signing_cert", "证书文件（.pfx / .p12）"),
    field("private_key", "私钥"),
    field("cert_password", "证书口令"),
    field("cert_thumbprint", "证书指纹 / 序列号", false),
  ],
  wechat_pay: [
    field("mchid", "商户号", false),
    field("appid", "AppID", false),
    field("apiv3_key", "APIv3 密钥"),
    field("api_key_v2", "APIv2 密钥"),
    field("private_key", "商户 API 私钥"),
    field("certificate", "商户 API 证书"),
    field("cert_serial", "商户证书序列号", false),
    field("platform_key", "微信支付公钥 / 平台证书"),
    field("platform_serial", "公钥 ID / 平台证书序列号", false),
    field("notify_url", "回调地址", false),
  ],
  alipay: [
    field("appid", "APPID", false),
    field("private_key", "应用私钥"),
    field("public_key", "应用公钥"),
    field("alipay_public_key", "支付宝公钥"),
    field("app_cert", "应用公钥证书"),
    field("alipay_cert", "支付宝公钥证书"),
    field("root_cert", "支付宝根证书"),
    field("aes_key", "接口内容加密密钥（AES）"),
  ],
  wechat_app: [
    field("appid", "AppID", false),
    field("app_secret", "AppSecret（小程序密钥 / 开发者密码）"),
    field("upload_key", "代码上传私钥（miniprogram-ci）"),
    field("message_token", "消息校验 Token"),
    field("encoding_aes_key", "消息加解密密钥（EncodingAESKey）"),
  ],
  open_platform: [
    field("appid", "AppKey / Client ID", false),
    field("app_secret", "AppSecret / Client Secret"),
    field("redirect_uri", "回调地址（Redirect URI）", false),
  ],
  apple: [
    field("team_id", "Team ID / Issuer ID", false),
    field("signing_cert", "发布 / 签名证书（.p12）"),
    field("cert_password", "证书口令"),
    field("provisioning_profile", "描述文件（.mobileprovision）"),
    field("asc_key", "App Store Connect API 密钥（.p8）"),
    field("asc_key_id", "ASC 密钥 ID（Key ID）", false),
    field("apns_key", "推送密钥（APNs .p8）"),
    field("apns_key_id", "APNs 密钥 ID", false),
  ],
  android: [
    field("keystore", "签名文件（.jks / .keystore / .p12）"),
    field("keystore_password", "密钥库口令"),
    field("key_alias", "密钥别名（Key Alias）", false),
    field("key_password", "密钥口令（Key Password）"),
    field("key_sha1", "签名指纹（SHA1 / MD5）", false),
  ],
  pgp: [
    field("private_key", "私钥"),
    field("public_key", "公钥"),
    field("key_passphrase", "私钥口令"),
    field("key_id", "Key ID", false),
    field("key_fingerprint", "指纹", false),
  ],
  signing: [
    field("signing_secret", "签名密钥（Webhook Secret）"),
    field("aes_key", "加密密钥（AES）"),
    field("algorithm", "签名算法", false),
    field("endpoint_url", "回调 / 接口地址", false),
  ],
};

// Key material: the value is pasted or a file is imported and kept as an
// encrypted file linked to the field. A field holds one or the other.
const KEY_TYPE_FILE_FIELDS: Partial<Record<KeyType, readonly string[]>> = {
  ssh: ["private_key", "public_key"],
  tls: ["certificate", "private_key", "ca_chain"],
  code_signing: ["signing_cert", "private_key"],
  wechat_pay: ["private_key", "certificate", "platform_key"],
  alipay: [
    "private_key",
    "public_key",
    "alipay_public_key",
    "app_cert",
    "alipay_cert",
    "root_cert",
  ],
  wechat_app: ["upload_key"],
  apple: ["signing_cert", "provisioning_profile", "asc_key", "apns_key"],
  android: ["keystore"],
  pgp: ["private_key", "public_key"],
};

// Material that the platform only hands out as a file opens in file mode.
const KEY_TYPE_FILE_DEFAULTS: Partial<Record<KeyType, readonly string[]>> = {
  code_signing: ["signing_cert"],
  wechat_pay: ["private_key", "certificate", "platform_key"],
  alipay: ["app_cert", "alipay_cert", "root_cert"],
  wechat_app: ["upload_key"],
  apple: ["signing_cert", "provisioning_profile", "asc_key", "apns_key"],
  android: ["keystore"],
};

// Platforms that issue exactly one kind of key fill the platform field for it.
const KEY_TYPE_PLATFORM: Partial<Record<KeyType, string>> = {
  wechat_pay: "微信支付",
  alipay: "支付宝",
  wechat_app: "微信公众平台",
  apple: "Apple Developer",
};

export const FILE_FIELD_KEYS = new Set(Object.values(KEY_TYPE_FILE_FIELDS).flat());

export const KEY_MANAGED_FIELD_KEYS = new Set([
  "key_type",
  ...Object.values(KEY_TYPE_FIELDS)
    .flat()
    .map((item) => item.key),
]);

export function getKeyType(input: Pick<AssetInput, "fields">): KeyType {
  const stored = input.fields.find((item) => item.key === "key_type")?.value;
  return (
    (Object.keys(KEY_TYPE_LABELS) as KeyType[]).find(
      (keyType) => keyType !== "generic" && stored === KEY_TYPE_LABELS[keyType],
    ) ?? "generic"
  );
}

function keyTypeTemplate(keyType: KeyType): SecretFieldInput[] {
  return keyType === "generic"
    ? KEY_TYPE_FIELDS.generic
    : [field("key_type", "密钥类型", false, KEY_TYPE_LABELS[keyType]), ...KEY_TYPE_FIELDS[keyType]];
}

/** Standard fields of the key type currently selected, in template order. */
export function keyTypeFields(input: Pick<AssetInput, "fields">): SecretFieldInput[] {
  return keyTypeTemplate(getKeyType(input));
}

/** Fields of a key type that are imported from a file unless a value is pasted. */
export function fileDefaultFields(input: Pick<AssetInput, "fields">): readonly string[] {
  return KEY_TYPE_FILE_DEFAULTS[getKeyType(input)] ?? [];
}

export function filePassphrase(input: AssetInput): string {
  const passphraseFields =
    input.kind === "server"
      ? ["key_passphrase"]
      : ["passphrase", "cert_password", "keystore_password"];
  return (
    passphraseFields
      .map((key) => input.fields.find((item) => item.key === key)?.value ?? "")
      .find(Boolean) ?? ""
  );
}

export const FIELD_TEMPLATES: Record<AssetKind, SecretFieldInput[]> = {
  web_account: [
    field("username", "用户名", false),
    field("password", "密码"),
    field("login_url", "登录 URL", false),
    field("totp_secret", "TOTP 密钥"),
    field("backup_codes", "备用验证码"),
    field("recovery_contact", "密保邮箱 / 手机"),
  ],
  api_credential: [
    field("api_key", "API Key"),
    field("access_key_id", "Access Key ID", false),
    field("secret_access_key", "Secret Access Key"),
    field("token", "长期 Token"),
    field("scopes", "权限范围", false),
    field("quota", "配额", false),
  ],
  server: serverFields("password"),
  database: [
    field("engine", "数据库类型", false),
    field("host", "主机", false),
    field("port", "端口", false),
    field("database", "数据库名", false),
    field("username", "用户名", false),
    field("password", "密码"),
    field("connection_mode", "连接方式", false),
  ],
  recovery: [
    field("recovery_code", "恢复码"),
    field("pin", "PIN"),
    field("security_question", "安全问题", false),
    field("security_answer", "安全答案"),
    field("license_key", "许可证密钥"),
  ],
  secret_file: KEY_TYPE_FIELDS.generic,
};

export function emptyAsset(kind: AssetKind = "web_account"): AssetInput {
  return {
    kind,
    title: "",
    platform: "",
    usernameHint: "",
    environment: "",
    notes: "",
    favorite: false,
    expiresAt: null,
    parentAssetId: null,
    folderId: null,
    tags: [],
    fields: FIELD_TEMPLATES[kind].map((item) => ({ ...item })),
  };
}

export function switchAssetKind(input: AssetInput, kind: AssetKind): AssetInput {
  const values = new Map(input.fields.map((item) => [item.key, item.value]));
  return {
    ...input,
    kind,
    fields: FIELD_TEMPLATES[kind].map((item) => ({
      ...item,
      value: values.get(item.key) ?? item.value,
    })),
  };
}

export function getServerAuthMethod(input: AssetInput): ServerAuthMethod {
  const stored = input.fields.find((item) => item.key === "auth_method")?.value;
  if (stored === SERVER_AUTH_LABELS.ssh_key || stored === "ssh_key") return "ssh_key";
  if (input.fields.some((item) => item.key === "private_key" && item.value.trim()))
    return "ssh_key";
  return "password";
}

export function switchServerAuthMethod(
  input: AssetInput,
  authMethod: ServerAuthMethod,
): AssetInput {
  if (input.kind !== "server") return input;
  const values = new Map(input.fields.map((item) => [item.key, item.value]));
  const customFields = input.fields.filter((item) => !SERVER_MANAGED_FIELD_KEYS.has(item.key));
  return {
    ...input,
    fields: [
      ...serverFields(authMethod).map((item) => ({
        ...item,
        value:
          item.key === "auth_method"
            ? SERVER_AUTH_LABELS[authMethod]
            : (values.get(item.key) ?? item.value),
      })),
      ...customFields,
    ],
  };
}

/** Rewrites a key asset for `keyType`: template order, other types dropped, custom fields kept. */
export function switchKeyType(input: AssetInput, keyType: KeyType): AssetInput {
  if (input.kind !== "secret_file") return input;
  const values = new Map(input.fields.map((item) => [item.key, item.value]));
  // The type label is never inherited from the previous type.
  values.delete("key_type");
  // A platform the user typed is kept; an empty or auto-filled one follows the type.
  const platform = input.platform.trim();
  const previousPlatform = KEY_TYPE_PLATFORM[getKeyType(input)];
  return {
    ...input,
    platform:
      platform && platform !== previousPlatform
        ? input.platform
        : (KEY_TYPE_PLATFORM[keyType] ?? ""),
    fields: [
      ...keyTypeTemplate(keyType).map((item) => ({
        ...item,
        value: values.get(item.key) ?? item.value,
      })),
      ...input.fields.filter((item) => !KEY_MANAGED_FIELD_KEYS.has(item.key)),
    ],
  };
}
