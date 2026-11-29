import { open } from "@tauri-apps/plugin-dialog";
import { Dices, Eye, EyeOff, Plus, Star, Trash2, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { AssetLinksEditor } from "./AssetLinksEditor";
import { DEFAULT_GENERATOR_RULES, PasswordGeneratorPanel } from "./PasswordGeneratorPanel";
import { KeyMaterialField, type KeyMaterialMode } from "./KeyMaterialField";
import {
  emptyAsset,
  FIELD_TEMPLATES,
  fileDefaultFields,
  FILE_FIELD_KEYS,
  GENERATABLE_FIELD_KEYS,
  getKeyType,
  getServerAuthMethod,
  KEY_MANAGED_FIELD_KEYS,
  KEY_TYPE_LABELS,
  keyTypeFields,
  KIND_LABELS,
  SERVER_AUTH_LABELS,
  SERVER_MANAGED_FIELD_KEYS,
  type KeyType,
  type ServerAuthMethod,
  switchAssetKind,
  switchKeyType,
  switchServerAuthMethod,
} from "../lib/assetTemplates";
import { normalizePlatformName, platformOptionsFor } from "../lib/platformCatalog";
import { useI18n } from "../lib/i18n";
import type {
  AssetFileChanges,
  AssetInput,
  AssetKind,
  AssetSummary,
  AttachmentMeta,
  Folder,
  PasswordGeneratorOptions,
  SecretFieldInput,
  Project,
} from "../types";

interface AssetEditorProps {
  projects?: Project[];
  initial?: AssetInput | null;
  /** Files already stored for `initial`; a key material field shows the file it holds. */
  attachments?: AttachmentMeta[];
  assets: AssetSummary[];
  folders: Folder[];
  generatorRules?: PasswordGeneratorOptions;
  onGeneratorRulesSave?: (rules: PasswordGeneratorOptions) => Promise<void>;
  onCancel: () => void;
  onSave: (
    input: AssetInput,
    files?: AssetFileChanges,
    onPersisted?: (id: string) => void,
  ) => Promise<void>;
}

const SERVER_FILE_FIELD_KEYS = new Set(["private_key"]);
const NO_ATTACHMENTS: AttachmentMeta[] = [];

// A field holding a stored file opens as a file, and so does material the
// platform only hands out as a file, unless a value is already pasted.
function initialFileModes(draft: AssetInput, attachments: AttachmentMeta[]): Set<string> {
  const modes = new Set<string>();
  for (const file of attachments) if (file.fieldKey) modes.add(file.fieldKey);
  if (draft.kind !== "secret_file") return modes;
  const filled = new Set(draft.fields.filter((item) => item.value.trim()).map((item) => item.key));
  for (const key of fileDefaultFields(draft)) if (!filled.has(key)) modes.add(key);
  return modes;
}

const ENVIRONMENT_KINDS = new Set<AssetKind>(["api_credential", "server", "database"]);
const ENVIRONMENT_OPTIONS = ["Dev", "Test", "Staging", "Prod"] as const;
const ENVIRONMENT_LABELS: Record<(typeof ENVIRONMENT_OPTIONS)[number], string> = {
  Dev: "开发",
  Test: "测试",
  Staging: "预发布",
  Prod: "生产",
};
const TITLE_PLACEHOLDERS: Record<AssetKind, string> = {
  web_account: "例如：Google 主账号",
  api_credential: "例如：GitHub API",
  server: "例如：家庭服务器",
  database: "例如：家庭服务数据库",
  recovery: "例如：硬盘恢复密钥",
  secret_file: "例如：微信支付商户私钥",
};
const SERVER_OS_OPTIONS = [
  "Ubuntu Linux",
  "Debian Linux",
  "RHEL / CentOS",
  "Rocky / AlmaLinux",
  "Windows Server",
  "其他 Linux",
  "其他",
] as const;
const STANDARD_FIELD_OPTIONS: Partial<Record<string, readonly string[]>> = {
  engine: [
    "MySQL",
    "PostgreSQL",
    "MariaDB",
    "Microsoft SQL Server",
    "Oracle Database",
    "SQLite",
    "MongoDB",
    "Redis",
    "ClickHouse",
    "Elasticsearch",
    "TiDB",
    "OceanBase",
    "达梦数据库",
    "人大金仓 KingbaseES",
    "其他",
  ],
  connection_mode: [
    "TCP/IP 直连",
    "TLS/SSL",
    "SSH 隧道",
    "Unix Socket",
    "本机文件",
    "云代理",
    "其他",
  ],
};
const includesOption = (options: readonly string[], value: string) => options.includes(value);

const FIELD_PLACEHOLDERS: Record<string, string> = {
  username: "例如：name@example.com",
  password: "输入密码",
  login_url: "https://example.com/login",
  totp_secret: "Base32 种子",
  backup_codes: "用逗号或换行分隔",
  recovery_contact: "备用邮箱或手机",
  api_key: "API Key",
  access_key_id: "Access Key ID",
  secret_access_key: "Secret Access Key",
  token: "长期 Token",
  scopes: "例如：read, write",
  quota: "例如：每月 10,000 次",
  engine: "MySQL / PostgreSQL / SQL Server",
  host: "db.example.com",
  port: "3306",
  database: "数据库名",
  connection_mode: "TCP / TLS / SSH Tunnel",
  recovery_code: "恢复码",
  pin: "PIN",
  security_question: "安全问题",
  security_answer: "安全答案",
  license_key: "许可证密钥",
  passphrase: "文件口令",
  purpose: "用途",
  private_key: "粘贴 PEM / OpenSSH 私钥内容",
  public_key: "粘贴公钥内容",
  key_fingerprint: "SHA256:…",
  certificate: "粘贴 PEM 证书内容",
  ca_chain: "粘贴中间证书或 CA 证书内容",
  cert_password: "PFX / JKS 文件口令",
  domain: "www.example.com",
  issuer: "Let's Encrypt / 阿里云",
  signing_cert: "粘贴证书文件内容",
  cert_thumbprint: "SHA-1 / SHA-256 指纹",
  mchid: "10 位数字商户号",
  appid: "wx… / 2021…",
  apiv3_key: "32 位字母与数字",
  api_key_v2: "32 位字母与数字",
  cert_serial: "商户 API 证书序列号",
  platform_key: "粘贴微信支付公钥或平台证书内容",
  platform_serial: "PUB_KEY_ID_… / 平台证书序列号",
  notify_url: "https://example.com/api/notify",
  alipay_public_key: "粘贴支付宝公钥内容",
  app_cert: "粘贴应用公钥证书内容",
  alipay_cert: "粘贴支付宝公钥证书内容",
  root_cert: "粘贴支付宝根证书内容",
  aes_key: "AES 密钥",
  app_secret: "平台生成的应用密钥",
  upload_key: "粘贴 private.wx….key 的内容",
  encoding_aes_key: "43 位消息加解密密钥",
  redirect_uri: "https://example.com/callback",
  team_id: "10 位 Team ID",
  provisioning_profile: "粘贴描述文件内容",
  asc_key: "粘贴 .p8 私钥内容",
  asc_key_id: "ASC 密钥 ID",
  apns_key: "粘贴 .p8 私钥内容",
  apns_key_id: "APNs 密钥 ID",
  keystore: "粘贴 Base64 编码的文件内容",
  keystore_password: "输入口令",
  key_alias: "例如：release",
  key_password: "输入口令",
  key_sha1: "SHA1 / MD5 签名指纹",
  key_id: "例如：0x1A2B3C4D",
  signing_secret: "whsec_… / 签名密钥",
  algorithm: "HMAC-SHA256 / MD5 / RSA-SHA256",
  endpoint_url: "https://example.com/webhook",
};

export function AssetEditor({
  initial,
  assets,
  attachments = NO_ATTACHMENTS,
  folders,
  projects = [],
  generatorRules,
  onGeneratorRulesSave,
  onCancel,
  onSave,
}: AssetEditorProps) {
  const { t } = useI18n();
  const titleId = useId();
  const [draft, setDraft] = useState<AssetInput>(() => initial || emptyAsset());
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [generatorField, setGeneratorField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sourcePath, setSourcePath] = useState("");
  const [fileModes, setFileModes] = useState<Set<string>>(() =>
    initialFileModes(draft, attachments),
  );
  const [pendingFiles, setPendingFiles] = useState<Map<string, string>>(() => new Map());
  const [removedFiles, setRemovedFiles] = useState<Set<string>>(() => new Set());
  const isEdit = Boolean(initial?.id);
  const valid = draft.title.trim().length > 0;
  const serverAuthMethod = getServerAuthMethod(draft);
  const keyType = draft.kind === "secret_file" ? getKeyType(draft) : null;
  const platformOptions = platformOptionsFor(draft.kind);
  const standardTemplates =
    draft.kind === "server"
      ? []
      : draft.kind === "secret_file"
        ? keyTypeFields(draft)
        : FIELD_TEMPLATES[draft.kind];
  const standardFieldKeys =
    draft.kind === "server"
      ? SERVER_MANAGED_FIELD_KEYS
      : draft.kind === "secret_file"
        ? KEY_MANAGED_FIELD_KEYS
        : new Set(standardTemplates.map((item) => item.key));
  // The key type picker above the fields owns that value, like the login-method picker.
  const standardFields = standardTemplates
    .filter((item) => item.key !== "key_type")
    .map((template) => ({
      ...template,
      value: draft.fields.find((item) => item.key === template.key)?.value ?? template.value,
    }));
  const fileFieldKeys = draft.kind === "server" ? SERVER_FILE_FIELD_KEYS : FILE_FIELD_KEYS;
  const storedFiles = new Map(
    attachments.filter((file) => file.fieldKey).map((file) => [file.fieldKey as string, file]),
  );
  const customFields = draft.fields
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !standardFieldKeys.has(item.key));

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onCancel();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onCancel, saving]);

  const update = <K extends keyof AssetInput>(key: K, value: AssetInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const updateField = (index: number, next: Partial<SecretFieldInput>) => {
    update(
      "fields",
      draft.fields.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)),
    );
  };
  const fieldValue = (key: string) => draft.fields.find((item) => item.key === key)?.value ?? "";
  const updateFieldValue = (key: string, value: string) => {
    setDraft((current) => {
      const hasField = current.fields.some((item) => item.key === key);
      if (hasField) {
        return {
          ...current,
          fields: current.fields.map((item) => (item.key === key ? { ...item, value } : item)),
        };
      }
      const template = FIELD_TEMPLATES[current.kind].find((item) => item.key === key);
      return template
        ? { ...current, fields: [...current.fields, { ...template, value }] }
        : current;
    });
  };
  const toggleReveal = (key: string) => {
    setRevealed((current) => {
      const next = new Set(current);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };
  const changeServerAuthMethod = (method: ServerAuthMethod) => {
    setDraft((current) => switchServerAuthMethod(current, method));
    setRevealed(new Set());
    setGeneratorField(null);
  };
  const changeKind = (kind: AssetKind) => {
    const switched = switchAssetKind(draft, kind);
    setDraft(switched);
    setSourcePath("");
    setFileModes(initialFileModes(switched, []));
    setPendingFiles(new Map());
    setRemovedFiles(new Set());
  };
  const changeKeyType = (next: KeyType) => {
    const switched = switchKeyType(draft, next);
    const kept = new Set(switched.fields.map((item) => item.key));
    const hasValue = (key: string) =>
      Boolean(switched.fields.find((item) => item.key === key)?.value.trim());
    setDraft(switched);
    setFileModes(
      (current) =>
        new Set(
          [...current, ...fileDefaultFields(switched)].filter(
            (key) => kept.has(key) && (current.has(key) || storedFiles.has(key) || !hasValue(key)),
          ),
        ),
    );
    setPendingFiles((current) => new Map([...current].filter(([key]) => kept.has(key))));
    setRevealed(new Set());
    setGeneratorField(null);
  };
  const setFileMode = (key: string, mode: KeyMaterialMode) => {
    setFileModes((current) => {
      const next = new Set(current);
      mode === "file" ? next.add(key) : next.delete(key);
      return next;
    });
    // A picked file that was never saved is abandoned when the field returns to a value.
    if (mode === "value")
      setPendingFiles((current) => {
        if (!current.has(key)) return current;
        const next = new Map(current);
        next.delete(key);
        return next;
      });
  };
  const setPendingFile = (key: string, path: string) => {
    setPendingFiles((current) => {
      const next = new Map(current);
      path ? next.set(key, path) : next.delete(key);
      return next;
    });
    setError("");
  };
  const dropStoredFile = (key: string) => setRemovedFiles((current) => new Set(current).add(key));
  const materialField = (key: string) => ({
    mode: fileModes.has(key) ? ("file" as const) : ("value" as const),
    onModeChange: (mode: KeyMaterialMode) => setFileMode(key, mode),
    value: fieldValue(key),
    revealed: revealed.has(key),
    onToggleReveal: () => toggleReveal(key),
    onValueChange: (value: string) => updateFieldValue(key, value),
    storedFile: removedFiles.has(key) ? undefined : storedFiles.get(key),
    droppedFileName: removedFiles.has(key) ? storedFiles.get(key)?.filename : undefined,
    pendingPath: pendingFiles.get(key) ?? "",
    onPendingChange: (path: string) => setPendingFile(key, path),
    onDropStored: () => dropStoredFile(key),
    disabled: saving,
    onError: setError,
  });
  const generatorPanel = (fieldKey: string, applyValue: (value: string) => void) =>
    generatorField === fieldKey ? (
      <PasswordGeneratorPanel
        rules={generatorRules ?? DEFAULT_GENERATOR_RULES}
        onApply={applyValue}
        onPersistRules={onGeneratorRulesSave ?? (async () => undefined)}
        onClose={() => setGeneratorField(null)}
      />
    ) : null;
  const generateButton = (fieldKey: string) => (
    <button
      type="button"
      className="secret-input__generate"
      onClick={() => setGeneratorField((current) => (current === fieldKey ? null : fieldKey))}
      aria-label={t("生成密码")}
      aria-expanded={generatorField === fieldKey}
    >
      <Dices size={16} />
    </button>
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError("");
    try {
      const prepared =
        draft.kind === "server"
          ? switchServerAuthMethod(draft, serverAuthMethod)
          : draft.kind === "secret_file" && keyType
            ? switchKeyType(draft, keyType)
            : draft;
      const fieldTemplates = new Map(standardTemplates.map((item) => [item.key, item]));
      const normalizedFields = prepared.fields.map((item) => {
        const template = fieldTemplates.get(item.key);
        return prepared.kind !== "server" && template
          ? { ...item, label: template.label, sensitive: template.sensitive }
          : item;
      });
      // Key material is one or the other: a field importing a file gives up its
      // value, and a field holding a value (or gone with its key type) gives up
      // the file it stored.
      const imports: AssetFileChanges["imports"] = [];
      const clearFields = new Set(removedFiles);
      const keptKeys = new Set(normalizedFields.map((item) => item.key));
      if (keyType === "generic" && sourcePath) imports.push({ path: sourcePath });
      for (const [key, path] of pendingFiles) {
        if (!keptKeys.has(key)) continue;
        imports.push({ fieldKey: key, path });
        clearFields.delete(key);
      }
      for (const key of storedFiles.keys()) {
        const field = normalizedFields.find((item) => item.key === key);
        if (!field || (!fileModes.has(key) && field.value.trim())) clearFields.add(key);
      }
      const importing = new Set(imports.map((file) => file.fieldKey));
      const username = normalizedFields.find((item) => item.key === "username")?.value.trim();
      const input = {
        ...prepared,
        fields: normalizedFields.map((item) =>
          importing.has(item.key) ? { ...item, value: "" } : item,
        ),
        title: prepared.title.trim(),
        platform: normalizePlatformName(prepared.platform),
        usernameHint: username || "",
        environment: ENVIRONMENT_KINDS.has(prepared.kind) ? prepared.environment.trim() : "",
        tags: prepared.tags.filter(Boolean),
      };
      const files: AssetFileChanges = { imports, clearFields: [...clearFields] };
      if (imports.length > 0 || files.clearFields.length > 0) {
        await onSave(input, files, (id) =>
          setDraft((current) => ({
            ...current,
            id,
            links: current.links
              ? {
                  relations: current.links.relations.map((relation) => ({
                    ...relation,
                    sourceAssetId: relation.sourceAssetId || id,
                    targetAssetId: relation.targetAssetId || id,
                  })),
                  bindings: current.links.bindings.map((binding) => ({ ...binding, assetId: id })),
                }
              : undefined,
          })),
        );
      } else {
        await onSave(input);
      }
    } catch (reason) {
      setError(String(reason));
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <div>
            <h2 id={titleId}>{isEdit ? t("编辑凭证") : t("新增凭证")}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onCancel}
            aria-label={t("关闭")}
            disabled={saving}
          >
            <X size={19} />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className="editor-scroll">
            {!isEdit && (
              <fieldset className="kind-picker">
                <legend className="sr-only">{t("资产类型")}</legend>
                {(Object.keys(KIND_LABELS) as AssetKind[]).map((kind) => (
                  <button
                    type="button"
                    aria-pressed={draft.kind === kind}
                    className={draft.kind === kind ? "active" : ""}
                    key={kind}
                    onClick={() => changeKind(kind)}
                  >
                    {t(KIND_LABELS[kind])}
                  </button>
                ))}
              </fieldset>
            )}
            <div className="form-grid form-grid--two">
              <label className="span-two">
                <span>{t("名称 *")}</span>
                <input
                  value={draft.title}
                  name="asset-title"
                  onChange={(event) => update("title", event.target.value)}
                  placeholder={t(TITLE_PLACEHOLDERS[draft.kind])}
                  required
                />
              </label>
              <label>
                <span>{t("平台")}</span>
                <input
                  value={draft.platform}
                  name="asset-platform"
                  list={`${titleId}-platform-options`}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => update("platform", event.target.value)}
                  onBlur={() => update("platform", normalizePlatformName(draft.platform))}
                  placeholder={platformOptions
                    .slice(0, 3)
                    .map((option) => option.name)
                    .join(" / ")}
                />
                <datalist id={`${titleId}-platform-options`}>
                  {platformOptions.map((option) => (
                    <option key={option.name} value={option.name} />
                  ))}
                </datalist>
                <small className="form-hint">{t("从常用平台中选择，也可输入其他名称")}</small>
              </label>
              {ENVIRONMENT_KINDS.has(draft.kind) && (
                <label>
                  <span>{t("环境")}</span>
                  <select
                    value={draft.environment}
                    name="asset-environment"
                    onChange={(event) => update("environment", event.target.value)}
                  >
                    <option value="">{t("通用 / 未指定")}</option>
                    {draft.environment &&
                      !includesOption(ENVIRONMENT_OPTIONS, draft.environment) && (
                        <option value={draft.environment}>
                          {draft.environment} ({t("已有值")})
                        </option>
                      )}
                    {ENVIRONMENT_OPTIONS.map((environment) => (
                      <option key={environment} value={environment}>
                        {t(ENVIRONMENT_LABELS[environment])}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <span>{t("过期日期")}</span>
                <input
                  type="date"
                  name="asset-expiry"
                  value={draft.expiresAt?.slice(0, 10) || ""}
                  onChange={(event) => update("expiresAt", event.target.value || null)}
                />
              </label>
              <label>
                <span>{t("文件夹")}</span>
                <select
                  value={draft.folderId || ""}
                  name="asset-folder"
                  onChange={(event) => update("folderId", event.target.value || null)}
                >
                  <option value="">{t("未归档")}</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.parentId ? "↳ " : ""}
                      {folder.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("标签")}</span>
                <input
                  value={draft.tags.join(", ")}
                  name="asset-tags"
                  onChange={(event) =>
                    update(
                      "tags",
                      event.target.value.split(/[,，]/).map((tag) => tag.trim()),
                    )
                  }
                  placeholder={t("个人、工作、重要")}
                />
              </label>
            </div>

            <div className="secret-fields-head">
              <div>
                <h3>
                  {draft.kind === "server"
                    ? t("服务器连接")
                    : t("{kind}标准字段", { kind: t(KIND_LABELS[draft.kind]) })}
                </h3>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  update("fields", [
                    ...draft.fields,
                    {
                      key: `custom_${Date.now()}`,
                      label: t("自定义字段"),
                      value: "",
                      sensitive: true,
                    },
                  ])
                }
              >
                <Plus size={15} />
                {t("添加自定义字段")}
              </button>
            </div>

            {keyType && (
              <fieldset className="key-type-picker">
                <legend className="key-type-picker__label">{t("密钥类型")}</legend>
                <div className="key-type-picker__box">
                  <div className="key-type-picker__options">
                    {(Object.keys(KEY_TYPE_LABELS) as KeyType[]).map((type) => (
                      <button
                        type="button"
                        key={type}
                        className={keyType === type ? "active" : ""}
                        aria-pressed={keyType === type}
                        onClick={() => changeKeyType(type)}
                      >
                        {t(KEY_TYPE_LABELS[type])}
                      </button>
                    ))}
                  </div>
                </div>
              </fieldset>
            )}

            {draft.kind === "server" && (
              <section className="server-connection-fields" aria-label={t("服务器连接信息")}>
                <div className="server-field-grid">
                  <label className="span-two">
                    <span>{t("IP / 主机名")}</span>
                    <input
                      value={fieldValue("host")}
                      name="server-host"
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => updateFieldValue("host", event.target.value)}
                      placeholder={t("例如：192.168.1.20 或 server.example.com")}
                    />
                  </label>
                  <label>
                    <span>{t("端口")}</span>
                    <input
                      value={fieldValue("port")}
                      name="server-port"
                      inputMode="numeric"
                      onChange={(event) => updateFieldValue("port", event.target.value)}
                      placeholder="22"
                    />
                  </label>
                  <label>
                    <span>{t("操作系统")}</span>
                    <select
                      value={fieldValue("os")}
                      name="server-os"
                      onChange={(event) => updateFieldValue("os", event.target.value)}
                    >
                      <option value="">{t("未选择")}</option>
                      {fieldValue("os") && !includesOption(SERVER_OS_OPTIONS, fieldValue("os")) && (
                        <option value={fieldValue("os")}>
                          {fieldValue("os")} ({t("已有值")})
                        </option>
                      )}
                      {SERVER_OS_OPTIONS.map((operatingSystem) => (
                        <option key={operatingSystem} value={operatingSystem}>
                          {t(operatingSystem)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="span-two">
                    <span>{t("云平台 / 机房")}</span>
                    <input
                      value={fieldValue("provider")}
                      name="server-provider"
                      onChange={(event) => updateFieldValue("provider", event.target.value)}
                      placeholder={t("阿里云 / AWS / 腾讯云 / 家庭机房")}
                    />
                  </label>
                </div>

                <fieldset className="server-auth-picker">
                  <legend>{t("登录方式")}</legend>
                  <div>
                    {(Object.keys(SERVER_AUTH_LABELS) as ServerAuthMethod[]).map((method) => (
                      <button
                        type="button"
                        key={method}
                        className={serverAuthMethod === method ? "active" : ""}
                        aria-pressed={serverAuthMethod === method}
                        onClick={() => changeServerAuthMethod(method)}
                      >
                        {t(SERVER_AUTH_LABELS[method])}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="server-field-grid server-field-grid--credentials">
                  <label className="span-two">
                    <span>{t("登录用户名")}</span>
                    <input
                      value={fieldValue("username")}
                      name="server-username"
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => updateFieldValue("username", event.target.value)}
                      placeholder="root / ubuntu / Administrator"
                    />
                  </label>

                  {serverAuthMethod === "password" ? (
                    <div className="field-group span-two">
                      <span>{t("登录密码")}</span>
                      <div className="secret-input secret-input--generatable">
                        <input
                          type={revealed.has("password") ? "text" : "password"}
                          value={fieldValue("password")}
                          name="server-password"
                          autoComplete="new-password"
                          spellCheck={false}
                          onChange={(event) => updateFieldValue("password", event.target.value)}
                          aria-label={t("登录密码")}
                        />
                        {generateButton("password")}
                        <button
                          type="button"
                          onClick={() => toggleReveal("password")}
                          aria-label={
                            revealed.has("password") ? t("隐藏登录密码") : t("显示登录密码")
                          }
                        >
                          {revealed.has("password") ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {generatorPanel("password", (value) => updateFieldValue("password", value))}
                    </div>
                  ) : (
                    <>
                      <KeyMaterialField
                        id={`${titleId}-server-private-key`}
                        className="span-two"
                        label="SSH 私钥"
                        filledText={t("私钥已填写")}
                        placeholder={t("粘贴 OpenSSH、PEM 或 PPK 私钥内容")}
                        {...materialField("private_key")}
                      />
                      <div className="field-group span-two">
                        <span>{t("密钥口令（可选）")}</span>
                        <div className="secret-input secret-input--generatable">
                          <input
                            type={revealed.has("key_passphrase") ? "text" : "password"}
                            value={fieldValue("key_passphrase")}
                            name="server-key-passphrase"
                            autoComplete="new-password"
                            spellCheck={false}
                            onChange={(event) =>
                              updateFieldValue("key_passphrase", event.target.value)
                            }
                            aria-label={t("密钥口令")}
                          />
                          {generateButton("key_passphrase")}
                          <button
                            type="button"
                            onClick={() => toggleReveal("key_passphrase")}
                            aria-label={
                              revealed.has("key_passphrase") ? t("隐藏密钥口令") : t("显示密钥口令")
                            }
                          >
                            {revealed.has("key_passphrase") ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </button>
                        </div>
                        {generatorPanel("key_passphrase", (value) =>
                          updateFieldValue("key_passphrase", value),
                        )}
                      </div>
                    </>
                  )}
                </div>
                <p className="server-auth-note">
                  {serverAuthMethod === "password"
                    ? t("适用于 SSH、远程桌面或控制台的用户名密码登录。")
                    : t("私钥和口令只保存在这条凭证中。")}
                </p>
              </section>
            )}

            {standardFields.length > 0 && (
              <section
                className="standard-field-editor"
                aria-label={t("{kind}标准字段", { kind: t(KIND_LABELS[draft.kind]) })}
              >
                {standardFields.map((item) =>
                  fileFieldKeys.has(item.key) ? (
                    <KeyMaterialField
                      key={item.key}
                      id={`${titleId}-standard-${item.key}`}
                      label={item.label}
                      filledText={t("已填写内容")}
                      placeholder={t(FIELD_PLACEHOLDERS[item.key])}
                      {...materialField(item.key)}
                    />
                  ) : (
                    <div className="field-slot" key={item.key}>
                      <label htmlFor={`${titleId}-standard-${item.key}`}>
                        <span>{t(item.label)}</span>
                        {STANDARD_FIELD_OPTIONS[item.key] ? (
                          <select
                            id={`${titleId}-standard-${item.key}`}
                            value={item.value}
                            name={`standard-${item.key}`}
                            onChange={(event) => updateFieldValue(item.key, event.target.value)}
                          >
                            <option value="">{t("未选择")}</option>
                            {item.value &&
                              !STANDARD_FIELD_OPTIONS[item.key]?.includes(item.value) && (
                                <option value={item.value}>
                                  {item.value} ({t("已有值")})
                                </option>
                              )}
                            {STANDARD_FIELD_OPTIONS[item.key]?.map((option) => (
                              <option key={option} value={option}>
                                {t(option)}
                              </option>
                            ))}
                          </select>
                        ) : item.sensitive ? (
                          <div
                            className={`secret-input ${
                              GENERATABLE_FIELD_KEYS.has(item.key)
                                ? "secret-input--generatable"
                                : ""
                            }`}
                          >
                            <input
                              id={`${titleId}-standard-${item.key}`}
                              type={revealed.has(item.key) ? "text" : "password"}
                              value={item.value}
                              name={`standard-${item.key}`}
                              autoComplete="off"
                              spellCheck={false}
                              placeholder={t(FIELD_PLACEHOLDERS[item.key])}
                              onChange={(event) => updateFieldValue(item.key, event.target.value)}
                            />
                            {GENERATABLE_FIELD_KEYS.has(item.key) && generateButton(item.key)}
                            <button
                              type="button"
                              onClick={() => toggleReveal(item.key)}
                              aria-label={
                                revealed.has(item.key)
                                  ? t("隐藏 {label}", { label: t(item.label) })
                                  : t("显示 {label}", { label: t(item.label) })
                              }
                            >
                              {revealed.has(item.key) ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        ) : (
                          <input
                            id={`${titleId}-standard-${item.key}`}
                            type={item.key === "login_url" ? "url" : "text"}
                            value={item.value}
                            name={`standard-${item.key}`}
                            autoComplete="off"
                            spellCheck={false}
                            inputMode={item.key === "port" ? "numeric" : undefined}
                            placeholder={t(FIELD_PLACEHOLDERS[item.key])}
                            onChange={(event) => updateFieldValue(item.key, event.target.value)}
                          />
                        )}
                      </label>
                      {generatorPanel(item.key, (value) => updateFieldValue(item.key, value))}
                    </div>
                  ),
                )}
              </section>
            )}

            {keyType === "generic" && (
              <section className="field-group key-file-picker" aria-label={t("密钥文件")}>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={saving}
                  onClick={async () => {
                    try {
                      const selected = await open({
                        multiple: false,
                        title: t("选择密钥或证书文件"),
                      });
                      if (typeof selected === "string") {
                        setSourcePath(selected);
                        setError("");
                        if (!draft.title.trim())
                          update("title", selected.split(/[\\/]/).pop() || "");
                      }
                    } catch {
                      setError(t("无法打开文件选择窗口，请重试。"));
                    }
                  }}
                >
                  <Plus size={16} /> {t("选择密钥或证书文件")}
                </button>
                {sourcePath && (
                  <div className="attachment-row">
                    <span>{sourcePath.split(/[\\/]/).pop()}</span>
                    <button type="button" disabled={saving} onClick={() => setSourcePath("")}>
                      {t("移除所选文件")}
                    </button>
                  </div>
                )}
                <small>
                  {t("每个文件最多 10 MB，保存时加密存入凭证库。已有文件可在详情中管理。")}
                </small>
              </section>
            )}

            {customFields.length > 0 && (
              <>
                <h4 className="supplementary-fields-title">{t("自定义字段")}</h4>
                <div className="secret-field-editor">
                  {customFields.map(({ item, index }) => (
                    <div className="secret-field-row" key={item.key}>
                      <input
                        className="secret-field-row__label"
                        value={item.label}
                        onChange={(event) => updateField(index, { label: event.target.value })}
                        aria-label={t("字段 {number} 名称", { number: index + 1 })}
                      />
                      <div
                        className={`secret-input ${
                          item.sensitive ? "secret-input--generatable" : ""
                        }`}
                      >
                        <input
                          type={item.sensitive && !revealed.has(item.key) ? "password" : "text"}
                          value={item.value}
                          name={`secret-${item.key}`}
                          autoComplete="off"
                          spellCheck={false}
                          onChange={(event) => updateField(index, { value: event.target.value })}
                          aria-label={item.label}
                        />
                        {item.sensitive && generateButton(item.key)}
                        {item.sensitive && (
                          <button
                            type="button"
                            onClick={() => toggleReveal(item.key)}
                            aria-label={revealed.has(item.key) ? t("隐藏") : t("显示")}
                          >
                            {revealed.has(item.key) ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        )}
                      </div>
                      <label className="sensitive-toggle">
                        <input
                          type="checkbox"
                          checked={item.sensitive}
                          onChange={(event) =>
                            updateField(index, { sensitive: event.target.checked })
                          }
                        />
                        <span>{t("敏感")}</span>
                      </label>
                      <button
                        type="button"
                        className="bare-danger"
                        onClick={() =>
                          update(
                            "fields",
                            draft.fields.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                        aria-label={t("删除 {label}", { label: item.label })}
                      >
                        <Trash2 size={15} />
                      </button>
                      {item.sensitive &&
                        generatorPanel(item.key, (value) => updateField(index, { value }))}
                    </div>
                  ))}
                </div>
              </>
            )}

            <AssetLinksEditor
              draft={draft}
              assets={assets}
              projects={projects}
              disabled={saving}
              onChange={(next) => setDraft((current) => ({ ...current, ...next }))}
            />
            <label className="field-group">
              <span>{t("备注")}</span>
              <textarea
                rows={4}
                value={draft.notes}
                name="asset-notes"
                onChange={(event) => update("notes", event.target.value)}
                placeholder={t("用途、注意事项或更换步骤……")}
              />
            </label>
            <label className="favorite-check">
              <input
                type="checkbox"
                checked={draft.favorite}
                onChange={(event) => update("favorite", event.target.checked)}
              />
              <Star size={16} fill={draft.favorite ? "currentColor" : "none"} />
              <span>{t("加入星标收藏")}</span>
            </label>
            {error && (
              <div className="inline-error" role="alert">
                {error}
              </div>
            )}
          </div>
          <footer className="modal-actions">
            <button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>
              {t("取消")}
            </button>
            <button type="submit" className="primary-button" disabled={!valid || saving}>
              {saving ? t("正在保存…") : t("保存凭证")}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
