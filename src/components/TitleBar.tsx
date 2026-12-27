import { LockKeyhole, Settings, SunMoon } from "lucide-react";
import { type MouseEvent, useEffect, useState } from "react";
import { useI18n } from "../lib/i18n";
import {
  closeWindow,
  getWindowMaximized,
  minimizeWindow,
  startWindowDragging,
  subscribeWindowMaximized,
  toggleMaximizeWindow,
} from "../lib/windowControls";
import type { ThemePreference } from "../types";
import { Brand } from "./Brand";

interface TitleBarProps {
  variant: "shell" | "gate";
  title?: string;
  busy?: boolean;
  theme?: ThemePreference;
  onCycleTheme?: () => void;
  onOpenSettings?: () => void;
  onLock?: () => void;
  onMaximizedChange?: (maximized: boolean) => void;
}

const INTERACTIVE_SELECTOR = "button, a, input, select, textarea, [data-no-drag]";

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR));
}

function MinimizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <line x1="0" y1="5" x2="10" y2="5" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

function MaximizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <rect
        x="0.5"
        y="0.5"
        width="9"
        height="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

function RestoreGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.5 2.5V0.5H9.5V7.5H7.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <rect
        x="0.5"
        y="2.5"
        width="7"
        height="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M0.5 0.5L9.5 9.5M9.5 0.5L0.5 9.5" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

export function TitleBar({
  variant,
  title,
  busy = false,
  onCycleTheme,
  onOpenSettings,
  onLock,
  onMaximizedChange,
}: TitleBarProps) {
  const { t } = useI18n();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    const apply = (next: boolean) => {
      if (!active) return;
      setMaximized(next);
      onMaximizedChange?.(next);
    };

    void getWindowMaximized().then(apply);
    void subscribeWindowMaximized(apply)
      .then((cleanup) => {
        if (active) {
          unlisten = cleanup;
        } else {
          cleanup();
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      unlisten?.();
    };
  }, [onMaximizedChange]);

  const handleDragMouseDown = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.detail !== 1) return;
    if (isInteractiveTarget(event.target)) return;
    void startWindowDragging();
  };

  const handleDragDoubleClick = (event: MouseEvent<HTMLElement>) => {
    if (isInteractiveTarget(event.target)) return;
    void toggleMaximizeWindow();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: native desktop titlebar drag region is intentionally pointer-only chrome
    <header
      className={`titlebar titlebar--${variant}`}
      data-tauri-drag-region
      onMouseDown={handleDragMouseDown}
      onDoubleClick={handleDragDoubleClick}
    >
      {variant === "shell" ? (
        <>
          <div className="titlebar__brand" data-tauri-drag-region>
            <Brand compact />
          </div>
          <div className="titlebar__center" data-tauri-drag-region>
            {title && (
              <span className="titlebar__context" aria-hidden="true">
                {title}
              </span>
            )}
          </div>
          <div className="titlebar__utils" data-no-drag>
            {onCycleTheme && (
              <button
                type="button"
                className="titlebar__util-btn"
                onClick={onCycleTheme}
                aria-label={t("切换主题")}
                title={t("切换主题")}
              >
                <SunMoon size={15} />
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                className="titlebar__util-btn"
                onClick={onOpenSettings}
                aria-label={t("设置")}
                title={t("设置")}
              >
                <Settings size={15} />
              </button>
            )}
            {onLock && (
              <button
                type="button"
                className="titlebar__lock-btn"
                onClick={onLock}
                aria-label={t("锁定")}
                title={t("锁定")}
              >
                <LockKeyhole size={14} />
                <span>{t("锁定")}</span>
              </button>
            )}
            <span className="titlebar__divider" aria-hidden="true" />
          </div>
        </>
      ) : (
        <div className="titlebar__spacer" data-tauri-drag-region />
      )}

      <div className="titlebar__win-controls" data-no-drag>
        <button
          type="button"
          className="titlebar__win-btn"
          onClick={() => void minimizeWindow()}
          aria-label={t("最小化")}
          title={t("最小化")}
        >
          <MinimizeGlyph />
        </button>
        <button
          type="button"
          className="titlebar__win-btn"
          onClick={() => void toggleMaximizeWindow()}
          aria-label={maximized ? t("还原窗口") : t("最大化")}
          title={maximized ? t("还原窗口") : t("最大化")}
        >
          {maximized ? <RestoreGlyph /> : <MaximizeGlyph />}
        </button>
        <button
          type="button"
          className="titlebar__win-btn titlebar__win-btn--close"
          onClick={() => void closeWindow()}
          aria-label={t("关闭窗口")}
          title={t("关闭窗口")}
        >
          <CloseGlyph />
        </button>
      </div>

      {busy && <span className="busy-bar" aria-hidden="true" />}
    </header>
  );
}
