import { useMemo, useState } from "react";
import type { Page } from "../types";

interface Props {
  pages: Page[];
  activeId: string | null;
  isHome: boolean;
  theme: "light" | "dark";
  onGoHome: () => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onToggleTheme: () => void;
}

function previewText(page: Page): string {
  const block = page.blocks.find((b) => b.content.trim().length > 0);
  return block ? block.content.slice(0, 40) : "Порожня сторінка";
}

export default function Sidebar({
  pages,
  activeId,
  isHome,
  theme,
  onGoHome,
  onSelect,
  onCreate,
  onDelete,
  onToggleTheme,
}: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter((p) => {
      if (p.title.toLowerCase().includes(q)) return true;
      return p.blocks.some((b) => b.content.toLowerCase().includes(q));
    });
  }, [pages, query]);

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="workspace">
          <span className="ws-logo">🗒️</span>
          <span className="ws-name">Мої нотатки</span>
        </div>
        <button className="theme-btn" onClick={onToggleTheme} title="Тема">
          {theme === "light" ? "🌙" : "☀️"}
        </button>
      </div>

      <button
        className={"nav-item" + (isHome ? " active" : "")}
        onClick={onGoHome}
      >
        <span className="nav-item-icon">🏠</span> Головна
      </button>

      <div className="search-box">
        <span className="search-icon">🔍</span>
        <input
          placeholder="Пошук…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="pages-list">
        <div className="pages-label">Сторінки · {pages.length}</div>
        {filtered.length === 0 && (
          <div className="no-results">Нічого не знайдено</div>
        )}
        {filtered.map((page) => (
          <div
            key={page.id}
            className={"page-item" + (page.id === activeId ? " active" : "")}
            onClick={() => onSelect(page.id)}
          >
            <span className="page-item-icon">{page.icon}</span>
            <span className="page-item-text">
              <span className="page-item-title">
                {page.title || "Без назви"}
              </span>
              <span className="page-item-preview">{previewText(page)}</span>
            </span>
            <button
              className="page-delete"
              title="Видалити"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Видалити «${page.title || "Без назви"}»?`)) {
                  onDelete(page.id);
                }
              }}
            >
              🗑
            </button>
          </div>
        ))}
      </div>

      <button className="new-page-btn" onClick={onCreate}>
        + Нова сторінка
      </button>
    </aside>
  );
}
