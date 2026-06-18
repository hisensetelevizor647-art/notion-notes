import type { BlockType, Page } from "../types";
import type { ToolSchema } from "./openrouter";

export interface BlockInput {
  type: BlockType;
  content: string;
  checked?: boolean;
}

export type AssistantAction =
  | { type: "create_page"; title: string; icon?: string; blocks?: BlockInput[] }
  | { type: "update_page_title"; pageId: string; title: string }
  | { type: "set_page_icon"; pageId: string; icon: string }
  | { type: "append_blocks"; pageId: string; blocks: BlockInput[] }
  | { type: "replace_blocks"; pageId: string; blocks: BlockInput[] }
  | { type: "delete_page"; pageId: string }
  | { type: "read_file"; path: string }
  | { type: "write_file"; path: string; content: string }
  | {
      type: "create_code_note";
      title: string;
      language?: string;
      code: string;
    };

const BLOCK_TYPES =
  "text, h1, h2, h3, todo, bullet, numbered, quote, callout, code, divider";

const blocksParam = {
  type: "array",
  description: "Список блоків сторінки",
  items: {
    type: "object",
    properties: {
      type: { type: "string", description: `Тип блоку: ${BLOCK_TYPES}` },
      content: { type: "string", description: "Текст блоку" },
      checked: { type: "boolean", description: "Лише для todo: позначено чи ні" },
    },
    required: ["type", "content"],
  },
};

export function buildTools(folderConnected: boolean): ToolSchema[] {
  const tools: ToolSchema[] = [
    {
      type: "function",
      function: {
        name: "create_page",
        description: "Створити нову сторінку нотаток із заголовком і блоками.",
        parameters: {
          type: "object",
          properties: {
            title: { type: "string" },
            icon: { type: "string", description: "Емодзі-іконка, напр. 📝" },
            blocks: blocksParam,
          },
          required: ["title"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "update_page_title",
        description: "Перейменувати наявну сторінку.",
        parameters: {
          type: "object",
          properties: {
            pageId: { type: "string" },
            title: { type: "string" },
          },
          required: ["pageId", "title"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "set_page_icon",
        description: "Змінити емодзі-іконку сторінки.",
        parameters: {
          type: "object",
          properties: {
            pageId: { type: "string" },
            icon: { type: "string" },
          },
          required: ["pageId", "icon"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "append_blocks",
        description: "Додати блоки в кінець наявної сторінки.",
        parameters: {
          type: "object",
          properties: { pageId: { type: "string" }, blocks: blocksParam },
          required: ["pageId", "blocks"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "replace_blocks",
        description: "Повністю замінити вміст сторінки новими блоками.",
        parameters: {
          type: "object",
          properties: { pageId: { type: "string" }, blocks: blocksParam },
          required: ["pageId", "blocks"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "delete_page",
        description: "Видалити сторінку за її id.",
        parameters: {
          type: "object",
          properties: { pageId: { type: "string" } },
          required: ["pageId"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "create_code_note",
        description:
          "Згенерувати код із нотатки (списку, плану тощо) і зберегти його як нову нотатку з блоком коду.",
        parameters: {
          type: "object",
          properties: {
            title: { type: "string", description: "Заголовок нотатки" },
            language: {
              type: "string",
              description: "Мова програмування, напр. python, js, bash",
            },
            code: { type: "string", description: "Повний згенерований код" },
          },
          required: ["title", "code"],
        },
      },
    },
  ];

  if (folderConnected) {
    tools.push(
      {
        type: "function",
        function: {
          name: "read_file",
          description:
            "Прочитати вміст файлу з підключеної папки (відносний шлях).",
          parameters: {
            type: "object",
            properties: { path: { type: "string" } },
            required: ["path"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "write_file",
          description:
            "Створити або перезаписати файл у підключеній папці повним новим вмістом.",
          parameters: {
            type: "object",
            properties: {
              path: { type: "string" },
              content: { type: "string" },
            },
            required: ["path", "content"],
          },
        },
      }
    );
  }

  return tools;
}

export function buildSystemPrompt(folderConnected: boolean): string {
  return `Ти — вбудований ШІ-асистент у застосунку для нотаток у стилі Notion. Відповідай українською (або мовою користувача), стисло й дружньо.

Ти можеш читати й редагувати нотатки користувача${
    folderConnected ? ", а також справжні файли в підключеній папці" : ""
  } через надані інструменти (функції).

Правила:
- Щоб щось змінити — викликай відповідну функцію. Використовуй "pageId" САМЕ зі списку сторінок у контексті, не вигадуй id.
- Допустимі типи блоків: ${BLOCK_TYPES}. Блок "divider" має порожній content.
- Якщо просять «зробити код із нотатки» (список кроків, завдань тощо) — виклич create_code_note: перетвори пункти на робочий код потрібною мовою.
- Щоб створити нотатку з тексту, який надав користувач, використовуй create_page з відповідними блоками.
${
  folderConnected
    ? '- Щоб відредагувати наявний файл, спершу виклич read_file, потім write_file з повним новим вмістом.\n'
    : ""
}- Після виконання дій коротко підсумуй у тексті, що зроблено. Якщо запит суто інформаційний — просто відповідай текстом без виклику функцій.`;
}

export function buildWorkspaceContext(
  pages: Page[],
  files: string[] | null
): string {
  const pagesText = pages
    .map((p) => {
      const blocks = p.blocks
        .map((b) => {
          const check =
            b.type === "todo" ? (b.checked ? "[x] " : "[ ] ") : "";
          return `    - (${b.type}) ${check}${b.content}`;
        })
        .join("\n");
      return `• id=${p.id} | ${p.icon} ${p.title || "Без назви"}\n${blocks}`;
    })
    .join("\n");

  let ctx = `ПОТОЧНІ СТОРІНКИ:\n${pagesText || "(немає)"}`;
  if (files) {
    ctx += `\n\nПІДКЛЮЧЕНА ПАПКА (${files.length} файлів):\n${files
      .map((f) => `    ${f}`)
      .join("\n")}`;
  }
  return ctx;
}

/** Maps an OpenRouter tool call (name + JSON args) to a typed action. */
export function toAction(
  name: string,
  args: Record<string, unknown>
): AssistantAction | null {
  switch (name) {
    case "create_page":
    case "update_page_title":
    case "set_page_icon":
    case "append_blocks":
    case "replace_blocks":
    case "delete_page":
    case "read_file":
    case "write_file":
    case "create_code_note":
      return { type: name, ...args } as AssistantAction;
    default:
      return null;
  }
}
