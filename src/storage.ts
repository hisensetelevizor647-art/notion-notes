import type { AppState, Block, Page } from "./types";

const STORAGE_KEY = "notion-notes:v1";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function emptyBlock(): Block {
  return { id: uid(), type: "text", content: "" };
}

export function createPage(partial?: Partial<Page>): Page {
  const now = Date.now();
  return {
    id: uid(),
    icon: "📄",
    title: "",
    blocks: [emptyBlock()],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

function seedState(): AppState {
  const welcome = createPage({
    icon: "👋",
    title: "Ласкаво просимо до Нотаток",
    blocks: [
      { id: uid(), type: "callout", content: "Це твій робочий простір у стилі Notion. Усе зберігається локально у браузері." },
      { id: uid(), type: "h2", content: "Швидкий старт" },
      { id: uid(), type: "bullet", content: "Натисни Enter, щоб створити новий блок" },
      { id: uid(), type: "bullet", content: "Введи / на початку рядка, щоб змінити тип блоку" },
      { id: uid(), type: "bullet", content: "Перетягуй блоки за ручку ⋮⋮ щоб змінити порядок" },
      { id: uid(), type: "h2", content: "Спробуй чек-лист" },
      { id: uid(), type: "todo", content: "Створити першу сторінку", checked: true },
      { id: uid(), type: "todo", content: "Додати кілька блоків", checked: false },
      { id: uid(), type: "todo", content: "Перемкнути темну тему 🌙", checked: false },
      { id: uid(), type: "quote", content: "Найкращий спосіб почати — це почати." },
    ],
  });
  return {
    pages: [welcome],
    activePageId: welcome.id,
    theme: "light",
    noteView: "grid",
    assistantMode: "side",
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed.pages || parsed.pages.length === 0) return seedState();
    return {
      ...parsed,
      noteView: parsed.noteView ?? "grid",
      assistantMode: parsed.assistantMode ?? "side",
    };
  } catch {
    return seedState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota / serialization errors */
  }
}
