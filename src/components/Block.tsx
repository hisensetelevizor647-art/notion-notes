import { useEffect, useRef, useState } from "react";
import type { Block as BlockModel, BlockType } from "../types";
import SlashMenu from "./SlashMenu";
import Icon from "./Icon";

interface Props {
  block: BlockModel;
  index: number;
  listNumber: number;
  autoFocus: boolean;
  onChangeContent: (content: string) => void;
  onChangeType: (type: BlockType) => void;
  onToggleCheck: () => void;
  onEnter: (textBefore: string, textAfter: string) => void;
  onBackspaceEmpty: () => void;
  onArrow: (dir: "up" | "down") => void;
  onDelete: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  dragging: boolean;
  dropTarget: boolean;
}

function caretOffset(el: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return 0;
  const range = sel.getRangeAt(0).cloneRange();
  range.selectNodeContents(el);
  range.setEnd(sel.focusNode!, sel.focusOffset);
  return range.toString().length;
}

function placeCaretAtEnd(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

export default function Block(props: Props) {
  const {
    block,
    listNumber,
    autoFocus,
    onChangeContent,
    onChangeType,
    onToggleCheck,
    onEnter,
    onBackspaceEmpty,
    onArrow,
    onDelete,
    onDragStart,
    onDragOver,
    onDrop,
    dragging,
    dropTarget,
  } = props;

  const ref = useRef<HTMLDivElement>(null);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");

  useEffect(() => {
    if (ref.current && ref.current.textContent !== block.content) {
      ref.current.textContent = block.content;
    }
  }, [block.content, block.type]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      placeCaretAtEnd(ref.current);
    }
  }, [autoFocus]);

  if (block.type === "divider") {
    return (
      <div
        className={"block-row" + (dropTarget ? " drop-target" : "")}
        draggable
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        <span className="drag-handle" title="Перетягни">
          <Icon name="grip" size={16} />
        </span>
        <hr className="divider" onClick={onDelete} />
      </div>
    );
  }

  const handleInput = () => {
    const text = ref.current?.textContent ?? "";
    if (text.startsWith("/")) {
      setSlashOpen(true);
      setSlashQuery(text.slice(1));
    } else if (slashOpen) {
      setSlashOpen(false);
    }
    onChangeContent(text);
  };

  const applySlash = (type: BlockType) => {
    setSlashOpen(false);
    setSlashQuery("");
    if (ref.current) ref.current.textContent = "";
    onChangeContent("");
    onChangeType(type);
    requestAnimationFrame(() => {
      if (ref.current) {
        ref.current.focus();
        placeCaretAtEnd(ref.current);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slashOpen) {
      if (["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(e.key)) {
        return; // handled by SlashMenu
      }
    }
    const el = ref.current;
    if (!el) return;
    const text = el.textContent ?? "";
    const offset = caretOffset(el);

    if (e.key === "Enter" && !e.shiftKey && !slashOpen) {
      e.preventDefault();
      const before = text.slice(0, offset);
      const after = text.slice(offset);
      el.textContent = before;
      onEnter(before, after);
    } else if (e.key === "Backspace" && offset === 0 && !slashOpen) {
      if (block.type !== "text") {
        e.preventDefault();
        onChangeType("text");
      } else {
        e.preventDefault();
        onBackspaceEmpty();
      }
    } else if (e.key === "ArrowUp" && offset === 0 && !slashOpen) {
      e.preventDefault();
      onArrow("up");
    } else if (e.key === "ArrowDown" && offset === text.length && !slashOpen) {
      e.preventDefault();
      onArrow("down");
    }
  };

  const editable = (
    <div
      ref={ref}
      className={"editable " + block.type}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={
        block.type === "text" ? "Введи текст або / для команд…" : "Введи текст…"
      }
      onInput={handleInput}
      onKeyDown={handleKeyDown}
    />
  );

  return (
    <div
      className={
        "block-row" +
        (dragging ? " dragging" : "") +
        (dropTarget ? " drop-target" : "")
      }
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <span className="drag-handle" title="Перетягни">
        <Icon name="grip" size={16} />
      </span>

      <div className={"block-body type-" + block.type}>
        {block.type === "todo" && (
          <input
            type="checkbox"
            className="todo-check"
            checked={!!block.checked}
            onChange={onToggleCheck}
          />
        )}
        {block.type === "bullet" && <span className="list-marker">•</span>}
        {block.type === "numbered" && (
          <span className="list-marker num">{listNumber}.</span>
        )}
        {block.type === "callout" && (
          <span className="callout-icon">
            <Icon name="lightbulb" size={18} />
          </span>
        )}

        <div className="editable-wrap">
          {editable}
          {slashOpen && (
            <SlashMenu
              query={slashQuery}
              onSelect={applySlash}
              onClose={() => setSlashOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
