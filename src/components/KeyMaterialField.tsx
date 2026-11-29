import { open } from "@tauri-apps/plugin-dialog";
import { Eye, EyeOff, FileKey2, FileUp, RefreshCw, Trash2 } from "lucide-react";
import type { AttachmentMeta } from "../types";
import { formatBytes } from "../lib/format";
import { useI18n } from "../lib/i18n";

export type KeyMaterialMode = "value" | "file";

interface KeyMaterialFieldProps {
  /** Element id prefix; the value textarea is `${id}-value`. */
  id: string;
  label: string;
  className?: string;
  mode: KeyMaterialMode;
  onModeChange: (mode: KeyMaterialMode) => void;
  value: string;
  revealed: boolean;
  onToggleReveal: () => void;
  onValueChange: (value: string) => void;
  filledText: string;
  placeholder: string;
  /** File stored for this field, unless saving is about to drop it. */
  storedFile?: AttachmentMeta;
  /** Name of the stored file that saving removes. */
  droppedFileName?: string;
  /** File picked in this editing session; it is imported when the credential is saved. */
  pendingPath: string;
  onPendingChange: (path: string) => void;
  onDropStored: () => void;
  disabled: boolean;
  onError: (message: string) => void;
}

const baseName = (path: string) => path.split(/[\\/]/).pop() || path;

/**
 * Key material of one standard field: pasted text or an encrypted file. The
 * field holds one or the other; what happens to a stored file on save is
 * spelled out under the control.
 */
export function KeyMaterialField({
  id,
  label,
  className = "",
  mode,
  onModeChange,
  value,
  revealed,
  onToggleReveal,
  onValueChange,
  filledText,
  placeholder,
  storedFile,
  droppedFileName,
  pendingPath,
  onPendingChange,
  onDropStored,
  disabled,
  onError,
}: KeyMaterialFieldProps) {
  const { t } = useI18n();
  const isFile = mode === "file";
  const pick = async () => {
    try {
      const selected = await open({ multiple: false, title: t("选择密钥或证书文件") });
      if (typeof selected === "string") onPendingChange(selected);
    } catch {
      onError(t("无法打开文件选择窗口，请重试。"));
    }
  };
  const shownFile = pendingPath
    ? {
        name: baseName(pendingPath),
        note: storedFile
          ? t("保存后替换 {name}", { name: storedFile.filename })
          : t("保存时加密存入凭证库"),
      }
    : storedFile
      ? {
          name: storedFile.filename,
          note: `${storedFile.format.toUpperCase()} · ${formatBytes(storedFile.sizeBytes)}`,
        }
      : null;

  return (
    // A pasted value needs the whole row; a file fits beside the next field.
    <div
      className={`field-slot key-material ${isFile ? "" : "field-slot--wide"} ${className}`.trim()}
    >
      <div className="key-material__head">
        <label htmlFor={`${id}-value`}>{t(label)}</label>
        <fieldset className="key-material__mode">
          <legend className="sr-only">{t("{label}的输入方式", { label: t(label) })}</legend>
          <div className="key-material__options">
            <button
              type="button"
              className={!isFile ? "active" : ""}
              aria-pressed={!isFile}
              disabled={disabled}
              onClick={() => onModeChange("value")}
            >
              {t("值")}
            </button>
            <button
              type="button"
              className={isFile ? "active" : ""}
              aria-pressed={isFile}
              disabled={disabled}
              onClick={() => onModeChange("file")}
            >
              {t("文件")}
            </button>
          </div>
        </fieldset>
      </div>
      {isFile ? (
        <div className="key-file">
          {shownFile ? (
            <div className="attachment-row">
              <span>
                <FileKey2 size={18} />
              </span>
              <div>
                <strong>{shownFile.name}</strong>
                <small>{shownFile.note}</small>
              </div>
              <button
                type="button"
                onClick={() => void pick()}
                aria-label={t("重新选择文件")}
                disabled={disabled}
              >
                <RefreshCw size={16} />
              </button>
              <button
                type="button"
                className="bare-danger"
                onClick={() => (pendingPath ? onPendingChange("") : onDropStored())}
                aria-label={pendingPath ? t("放弃所选文件") : t("移除文件")}
                disabled={disabled}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={() => void pick()}
                disabled={disabled}
              >
                <FileUp size={16} /> {t("选择文件")}
              </button>
              {droppedFileName && (
                <small className="form-hint">
                  {t("保存后移除已存文件 {name}", { name: droppedFileName })}
                </small>
              )}
            </>
          )}
          {!shownFile && (
            <small className="form-hint">{t("单个文件不超过 10 MB，保存时加密存入凭证库。")}</small>
          )}
        </div>
      ) : (
        <>
          <div className={`secret-input secret-input--multiline ${revealed ? "is-revealed" : ""}`}>
            <textarea
              id={`${id}-value`}
              rows={5}
              value={value}
              name={`${id}-value`}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => onValueChange(event.target.value)}
              placeholder={placeholder}
            />
            <button
              type="button"
              onClick={onToggleReveal}
              aria-label={
                revealed
                  ? t("遮罩 {label}", { label: t(label) })
                  : t("显示 {label}", { label: t(label) })
              }
            >
              {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            {!revealed && value && (
              <span className="secret-input__mask" aria-hidden="true">
                {filledText}
              </span>
            )}
          </div>
          {storedFile && (
            <small className="form-hint">
              {t("保存后用填写的内容替换已存文件 {name}", { name: storedFile.filename })}
            </small>
          )}
        </>
      )}
    </div>
  );
}
