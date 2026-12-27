import {
  Check,
  Clock3,
  Copy,
  KeyRound,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { KIND_LABELS } from "../lib/assetTemplates";
import { daysUntil, expiryState, todayIso } from "../lib/expiry";
import { formatDate } from "../lib/format";
import { useI18n } from "../lib/i18n";
import type { AssetSummary } from "../types";
import { PlatformLogo } from "./PlatformLogo";

interface AssetListProps {
  title: string;
  assets: AssetSummary[];
  selectedId?: string;
  query: string;
  searchInputId: string;
  expiryReminderDays: number;
  emptyTitle?: string;
  onQueryChange: (query: string) => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onCopy: (assetId: string, fieldKey: string) => void | Promise<void>;
}

const SORT_LABELS: Record<"updated" | "title" | "expiry", string> = {
  updated: "最近更新",
  title: "名称",
  expiry: "到期时间",
};

export function AssetList({
  title,
  assets,
  selectedId,
  query,
  searchInputId,
  expiryReminderDays,
  emptyTitle,
  onQueryChange,
  onSelect,
  onCreate,
  onCopy,
}: AssetListProps) {
  const { language, t } = useI18n();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"updated" | "title" | "expiry">("updated");
  const [expiryOnly, setExpiryOnly] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");
  const toolsRef = useRef<HTMLDivElement>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  const today = todayIso();

  useEffect(() => {
    return () => {
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    };
  }, []);

  const expiryLabel = (asset: AssetSummary) => {
    if (!asset.expiresAt) return { className: "", text: t("长期有效") };
    const state = expiryState(asset.expiresAt, today, expiryReminderDays);
    if (!state) return { className: "", text: formatDate(asset.expiresAt, language) };
    const days = daysUntil(asset.expiresAt, today);
    if (state === "expired") {
      return {
        className: "asset-card__expiry--expired",
        text: t("已过期 {days} 天", { days: -days }),
      };
    }
    if (days === 0) return { className: "asset-card__expiry--expiring", text: t("今天到期") };
    return {
      className: "asset-card__expiry--expiring",
      text: t("{days} 天后到期", { days }),
    };
  };

  useEffect(() => {
    if (!filtersOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!toolsRef.current?.contains(event.target as Node)) setFiltersOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFiltersOpen(false);
    };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [filtersOpen]);

  const displayedAssets = useMemo(() => {
    const filtered = expiryOnly ? assets.filter((asset) => asset.expiresAt) : [...assets];
    return filtered.sort((left, right) => {
      if (sortBy === "title") return left.title.localeCompare(right.title, language);
      if (sortBy === "expiry") {
        return (left.expiresAt || "9999").localeCompare(right.expiresAt || "9999");
      }
      return right.updatedAt.localeCompare(left.updatedAt);
    });
  }, [assets, expiryOnly, language, sortBy]);

  const hasActiveFilters = expiryOnly || sortBy !== "updated";

  const handleCopy = async (assetId: string, fieldKey: string) => {
    const id = `${assetId}:${fieldKey}`;
    try {
      await onCopy(assetId, fieldKey);
      setCopiedKey(id);
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => {
        setCopiedKey((current) => (current === id ? "" : current));
      }, 1500);
    } catch {
      // Application error banner surfaces copy failures.
    }
  };

  return (
    <section className="asset-column" aria-label={t("资产列表")}>
      <header className="view-toolbar">
        <div className="view-toolbar__title">
          <h1>{title}</h1>
          <span className="view-toolbar__count" aria-live="polite">
            {t("{count} 项", { count: displayedAssets.length })}
          </span>
        </div>
        <div className="view-toolbar__actions" ref={toolsRef}>
          <div className="search-box">
            <Search size={14} aria-hidden="true" />
            <input
              id={searchInputId}
              name="asset-search"
              aria-label={t("搜索凭证")}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={t("名称、平台、IP、用户名…")}
            />
            {query ? (
              <button
                type="button"
                className="search-box__clear"
                aria-label={t("清除搜索")}
                onClick={() => onQueryChange("")}
              >
                <X size={13} />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </div>
          <div className="filter-anchor">
            <button
              type="button"
              className={`toolbar-icon-btn ${filtersOpen || hasActiveFilters ? "active" : ""}`}
              aria-label={t("筛选与排序")}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((value) => !value)}
            >
              <SlidersHorizontal size={15} />
              {hasActiveFilters && <span className="toolbar-dot" aria-hidden="true" />}
            </button>
            {filtersOpen && (
              <fieldset className="asset-filters">
                <legend className="sr-only">{t("筛选与排序选项")}</legend>
                <label>
                  <span>{t("排序")}</span>
                  <select
                    name="asset-sort"
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(event.target.value as "updated" | "title" | "expiry")
                    }
                  >
                    <option value="updated">{t("最近更新")}</option>
                    <option value="title">{t("名称")}</option>
                    <option value="expiry">{t("到期时间")}</option>
                  </select>
                </label>
                <label className="asset-filters__check">
                  <input
                    name="asset-expiry-filter"
                    type="checkbox"
                    checked={expiryOnly}
                    onChange={(event) => setExpiryOnly(event.target.checked)}
                  />
                  {t("只看设置了到期时间的资产")}
                </label>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="text-button asset-filters__reset"
                    onClick={() => {
                      setSortBy("updated");
                      setExpiryOnly(false);
                    }}
                  >
                    {t("重置")}
                  </button>
                )}
              </fieldset>
            )}
          </div>
          <button type="button" className="primary-button toolbar-create" onClick={onCreate}>
            <Plus size={15} />
            <span>{t("新建凭证")}</span>
          </button>
        </div>
      </header>

      {hasActiveFilters && (
        <div className="active-filters">
          {sortBy !== "updated" && (
            <button type="button" className="filter-chip" onClick={() => setSortBy("updated")}>
              <span>
                {t("排序")}：{t(SORT_LABELS[sortBy])}
              </span>
              <X size={12} />
            </button>
          )}
          {expiryOnly && (
            <button type="button" className="filter-chip" onClick={() => setExpiryOnly(false)}>
              <span>{t("仅显示有到期时间的资产")}</span>
              <X size={12} />
            </button>
          )}
        </div>
      )}

      <div className="asset-list" role="listbox" aria-label={title}>
        {displayedAssets.length > 0 && (
          <div className="asset-list__header" aria-hidden="true">
            <span>{t("资产")}</span>
            <span>{t("类型")}</span>
            <span>{t("核心字段")}</span>
            <span>{t("环境 / 标签")}</span>
            <span>{t("时间")}</span>
          </div>
        )}
        {displayedAssets.length === 0 ? (
          <div className="empty-list">
            <KeyRound size={24} className="empty-list__icon" />
            <h3>{query ? t("没有匹配项") : (emptyTitle ?? t("这里还没有凭证"))}</h3>
            <p>{query ? t("试试名称、平台或标签。") : t("添加第一条凭证，也可以稍后关联产品。")}</p>
            {!query && (
              <button type="button" className="secondary-button" onClick={onCreate}>
                <Plus size={15} />
                {t("新建凭证")}
              </button>
            )}
          </div>
        ) : (
          displayedAssets.map((asset) => {
            const identity = asset.deletedAt
              ? t("已移入回收站")
              : [asset.platform, asset.usernameHint].filter(Boolean).join(" · ") ||
                t(KIND_LABELS[asset.kind]);
            const expiry = expiryLabel(asset);
            return (
              <div
                role="option"
                tabIndex={0}
                aria-selected={selectedId === asset.id}
                key={asset.id}
                className={`asset-card ${selectedId === asset.id ? "asset-card--active" : ""}`}
                onClick={() => onSelect(asset.id)}
                onKeyDown={(event) => {
                  if (event.currentTarget !== event.target) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(asset.id);
                  }
                }}
              >
                <span className="asset-card__asset">
                  <PlatformLogo
                    platform={asset.platform}
                    title={asset.title}
                    kind={asset.kind}
                    coreFields={asset.coreFields}
                    className={`asset-card__sigil asset-card__sigil--${asset.kind}`}
                  />
                  <span className="asset-card__body">
                    <span className="asset-card__title">
                      <span className="truncate">{asset.title}</span>
                      {asset.favorite && (
                        <Star size={12} fill="currentColor" className="asset-card__star" />
                      )}
                    </span>
                    <small title={identity}>{identity}</small>
                  </span>
                </span>
                <span className="asset-card__type">{t(KIND_LABELS[asset.kind])}</span>
                <span className="asset-card__fields">
                  {(asset.coreFields || []).length === 0 ? (
                    <small className="muted-dash">—</small>
                  ) : (
                    asset.coreFields.map((field) => {
                      const isCopied = copiedKey === `${asset.id}:${field.key}`;
                      return (
                        <span key={field.key} className="asset-card__field">
                          <small>{t(field.label)}</small>
                          <span className="asset-card__field-value">
                            <strong
                              className={field.sensitive ? "is-masked" : ""}
                              title={field.sensitive ? t("已脱敏") : field.value}
                            >
                              {field.value}
                            </strong>
                            <button
                              type="button"
                              className={isCopied ? "is-copied" : ""}
                              aria-label={t("复制{label}", { label: t(field.label) })}
                              title={t("复制{label}", { label: t(field.label) })}
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopy(asset.id, field.key);
                              }}
                            >
                              {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                          </span>
                        </span>
                      );
                    })
                  )}
                </span>
                <span className="asset-card__classification">
                  <span className="asset-card__tags">
                    {asset.environment && <i className="env-tag">{asset.environment}</i>}
                    {asset.tags.map((tag) => (
                      <i key={tag}>{tag}</i>
                    ))}
                    {!asset.environment && asset.tags.length === 0 && (
                      <small className="muted-dash">—</small>
                    )}
                  </span>
                </span>
                <span className="asset-card__meta">
                  <small
                    className={`asset-card__expiry ${expiry.className}`}
                    title={asset.expiresAt ? formatDate(asset.expiresAt, language) : undefined}
                  >
                    <Clock3 size={12} />
                    {expiry.text}
                  </small>
                  <small className="asset-card__updated">
                    {formatDate(asset.updatedAt, language)}
                  </small>
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
