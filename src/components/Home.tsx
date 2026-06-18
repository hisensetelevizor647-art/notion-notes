import { useMemo, useState } from "react";
import type { NoteView, Page } from "../types";
import Icon, { type IconName } from "./Icon";

interface Props {
  pages: Page[];
  view: NoteView;
  onChangeView: (v: NoteView) => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onOpenAssistant: () => void;
}

const VIEW_OPTIONS: { value: NoteView; icon: IconName; label: string }[] = [
  { value: "grid", icon: "grid", label: "Сітка" },
  { value: "list", icon: "list", label: "Список" },
  { value: "compact", icon: "rows", label: "Компактно" },
];

function previewText(page: Page): string {
  const block = page.blocks.find(
    (b) => b.type !== "divider" && b.content.trim().length > 0
  );
  return block ? block.content.slice(0, 160) : "Порожня нотатка";
}

function todoProgress(page: Page): { done: number; total: number } {
  const todos = page.blocks.filter((b) => b.type === "todo");
  return { done: todos.filter((b) => b.checked).length, total: todos.length };
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "short",
  });
}

export default function Home({
  pages,
  view,
  onChangeView,
  onOpen,
  onCreate,
  onDelete,
  onOpenAssistant,
}: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...pages].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter((p) => {
      if (p.title.toLowerCase().includes(q)) return true;
      return p.blocks.some((b) => b.content.toLowerCase().includes(q));
    });
  }, [pages, query]);

  return (
    <div className="home">
      <div className="home-header">
        <div className="home-title-row">
          <h1 className="home-title">Усі нотатки</h1>
          <span className="home-count">{pages.length}</span>
        </div>
        <div className="home-actions">
          <button className="primary-btn" onClick={onCreate}>
            <Icon name="plus" size={15} /> Створити нотатку
          </button>
          <button className="ai-btn" onClick={onOpenAssistant}>
            <Icon name="sparkles" size={15} /> ШІ
          </button>
        </div>
      </div>

      <div className="home-toolbar">
        <div className="home-search">
          <span className="search-icon">
            <Icon name="search" size={15} />
          </span>
          <input
            placeholder="Пошук нотаток…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="view-switch" role="tablist" aria-label="Режим показу">
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={"view-btn" + (view === opt.value ? " active" : "")}
              title={opt.label}
              aria-pressed={view === opt.value}
              onClick={() => onChangeView(opt.value)}
            >
              <span className="view-btn-icon">
                <Icon name={opt.icon} size={15} />
              </span>
              <span className="view-btn-label">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="home-empty">
          {query ? (
            <p>Нічого не знайдено за запитом «{query}».</p>
          ) : (
            <>
              <p>Поки що немає нотаток.</p>
              <button className="primary-btn" onClick={onCreate}>
                <Icon name="plus" size={15} /> Створити першу нотатку
              </button>
            </>
          )}
        </div>
      ) : (
        <div className={"notes-grid notes-" + view}>
          {filtered.map((page) => {
            const { done, total } = todoProgress(page);
            return (
              <button
                key={page.id}
                className="note-card"
                onClick={() => onOpen(page.id)}
              >
                <span className="note-card-icon">{page.icon}</span>
                <span className="note-card-body">
                  <span className="note-card-title">
                    {page.title || "Без назви"}
                  </span>
                  <span className="note-card-preview">{previewText(page)}</span>
                  <span className="note-card-meta">
                    <span>{page.blocks.length} блоків</span>
                    {total > 0 && (
                      <span className="meta-todo">
                        <Icon name="check" size={12} /> {done}/{total}
                      </span>
                    )}
                    <span>{formatDate(page.updatedAt)}</span>
                  </span>
                </span>
                <span
                  className="note-card-delete"
                  title="Видалити"
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        `Видалити «${page.title || "Без назви"}»?`
                      )
                    ) {
                      onDelete(page.id);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      onDelete(page.id);
                    }
                  }}
                >
                  <Icon name="trash" size={15} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
