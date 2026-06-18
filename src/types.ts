export type BlockType =
  | "text"
  | "h1"
  | "h2"
  | "h3"
  | "todo"
  | "bullet"
  | "numbered"
  | "quote"
  | "callout"
  | "code"
  | "divider";

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  /** Used only by `todo` blocks. */
  checked?: boolean;
}

export interface Page {
  id: string;
  icon: string;
  title: string;
  blocks: Block[];
  createdAt: number;
  updatedAt: number;
}

export type NoteView = "grid" | "list" | "compact";
export type AssistantMode = "side" | "dock" | "center";

export interface AppState {
  pages: Page[];
  activePageId: string | null;
  theme: "light" | "dark";
  noteView: NoteView;
  assistantMode: AssistantMode;
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  text: "Текст",
  h1: "Заголовок 1",
  h2: "Заголовок 2",
  h3: "Заголовок 3",
  todo: "Чек-лист",
  bullet: "Маркований список",
  numbered: "Нумерований список",
  quote: "Цитата",
  callout: "Виноска",
  code: "Код",
  divider: "Роздільник",
};
