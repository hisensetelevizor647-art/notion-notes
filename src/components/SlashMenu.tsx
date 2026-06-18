import { useEffect, useMemo, useRef, useState } from "react";
import type { BlockType } from "../types";

interface MenuItem {
  type: BlockType;
  label: string;
  hint: string;
  icon: string;
}

const ITEMS: MenuItem[] = [
  { type: "text", label: "Текст", hint: "Звичайний абзац", icon: "¶" },
  { type: "h1", label: "Заголовок 1", hint: "Великий заголовок", icon: "H₁" },
  { type: "h2", label: "Заголовок 2", hint: "Середній заголовок", icon: "H₂" },
  { type: "h3", label: "Заголовок 3", hint: "Малий заголовок", icon: "H₃" },
  { type: "todo", label: "Чек-лист", hint: "Список із чекбоксами", icon: "☑" },
  { type: "bullet", label: "Маркований список", hint: "Простий список", icon: "•" },
  { type: "numbered", label: "Нумерований список", hint: "Список по порядку", icon: "1." },
  { type: "quote", label: "Цитата", hint: "Виділена цитата", icon: "❝" },
  { type: "callout", label: "Виноска", hint: "Блок з акцентом", icon: "💡" },
  { type: "code", label: "Код", hint: "Моноширинний блок", icon: "</>" },
  { type: "divider", label: "Роздільник", hint: "Горизонтальна лінія", icon: "—" },
];

interface Props {
  query: string;
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

export default function SlashMenu({ query, onSelect, onClose }: Props) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.type.includes(q)
    );
  }, [query]);

  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  // Clamp the highlighted index to the currently filtered list.
  const activeIdx = Math.min(active, Math.max(0, filtered.length - 1));

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive(Math.min(activeIdx + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(Math.max(activeIdx - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filtered[activeIdx]) onSelect(filtered[activeIdx].type);
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [filtered, activeIdx, onSelect, onClose]);

  if (filtered.length === 0) {
    return (
      <div className="slash-menu" ref={ref}>
        <div className="slash-empty">Нічого не знайдено</div>
      </div>
    );
  }

  return (
    <div className="slash-menu" ref={ref}>
      {filtered.map((item, i) => (
        <button
          key={item.type}
          className={"slash-item" + (i === activeIdx ? " active" : "")}
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            onSelect(item.type);
          }}
        >
          <span className="slash-icon">{item.icon}</span>
          <span className="slash-text">
            <span className="slash-label">{item.label}</span>
            <span className="slash-hint">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
