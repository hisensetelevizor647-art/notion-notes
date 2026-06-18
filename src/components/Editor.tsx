import { useState } from "react";
import type { Block as BlockModel, Page } from "../types";
import { emptyBlock, uid } from "../storage";
import Block from "./Block";

interface Props {
  page: Page;
  onUpdate: (updater: (page: Page) => Page) => void;
}

export default function Editor({ page, onUpdate }: Props) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);

  const setBlocks = (blocks: BlockModel[]) =>
    onUpdate((p) => ({ ...p, blocks, updatedAt: Date.now() }));

  const updateBlock = (id: string, patch: Partial<BlockModel>) =>
    onUpdate((p) => ({
      ...p,
      blocks: p.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      updatedAt: Date.now(),
    }));

  const handleEnter = (id: string, _before: string, after: string) => {
    const idx = page.blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const current = page.blocks[idx];
    const newBlock: BlockModel = {
      id: uid(),
      // Continuing a list keeps the same type; otherwise plain text.
      type: ["bullet", "numbered", "todo"].includes(current.type)
        ? current.type
        : "text",
      content: after,
      checked: current.type === "todo" ? false : undefined,
    };
    const next = [...page.blocks];
    next[idx] = { ...current, content: _before };
    next.splice(idx + 1, 0, newBlock);
    setBlocks(next);
    setFocusId(newBlock.id);
  };

  const handleBackspaceEmpty = (id: string) => {
    const idx = page.blocks.findIndex((b) => b.id === id);
    if (idx <= 0) return; // keep at least the first block
    const prev = page.blocks[idx - 1];
    const cur = page.blocks[idx];
    const merged = prev.content + cur.content;
    const next = [...page.blocks];
    next[idx - 1] = { ...prev, content: merged };
    next.splice(idx, 1);
    setBlocks(next);
    setFocusId(prev.id);
  };

  const handleDelete = (id: string) => {
    if (page.blocks.length === 1) {
      setBlocks([emptyBlock()]);
      return;
    }
    const idx = page.blocks.findIndex((b) => b.id === id);
    const next = page.blocks.filter((b) => b.id !== id);
    setBlocks(next);
    const focus = next[Math.max(0, idx - 1)];
    if (focus) setFocusId(focus.id);
  };

  const handleArrow = (id: string, dir: "up" | "down") => {
    const idx = page.blocks.findIndex((b) => b.id === id);
    const target = dir === "up" ? page.blocks[idx - 1] : page.blocks[idx + 1];
    if (target) setFocusId(target.id);
  };

  const handleDrop = (targetId: string) => {
    const from = dragId;
    setDropId(null);
    setDragId(null);
    if (!from || from === targetId) return;
    const fromIdx = page.blocks.findIndex((b) => b.id === from);
    const toIdx = page.blocks.findIndex((b) => b.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...page.blocks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setBlocks(next);
  };

  const listNumbers: number[] = [];
  let counter = 0;
  for (const block of page.blocks) {
    if (block.type === "numbered") {
      counter += 1;
      listNumbers.push(counter);
    } else {
      counter = 0;
      listNumbers.push(0);
    }
  }

  return (
    <div className="editor">
      <div className="page-head">
        <button
          className="page-emoji"
          title="Змінити іконку"
          onClick={() => {
            const icon = window.prompt("Введи емодзі для сторінки:", page.icon);
            if (icon) onUpdate((p) => ({ ...p, icon }));
          }}
        >
          {page.icon}
        </button>
        <input
          className="page-title"
          placeholder="Без назви"
          value={page.title}
          onChange={(e) => onUpdate((p) => ({ ...p, title: e.target.value }))}
        />
      </div>

      <div className="blocks">
        {page.blocks.map((block, i) => {
          return (
            <Block
              key={block.id}
              block={block}
              index={i}
              listNumber={listNumbers[i]}
              autoFocus={focusId === block.id}
              onChangeContent={(content) => updateBlock(block.id, { content })}
              onChangeType={(type) =>
                updateBlock(block.id, {
                  type,
                  checked: type === "todo" ? false : undefined,
                })
              }
              onToggleCheck={() =>
                updateBlock(block.id, { checked: !block.checked })
              }
              onEnter={(before, after) => handleEnter(block.id, before, after)}
              onBackspaceEmpty={() => handleBackspaceEmpty(block.id)}
              onArrow={(dir) => handleArrow(block.id, dir)}
              onDelete={() => handleDelete(block.id)}
              onDragStart={() => setDragId(block.id)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropId !== block.id) setDropId(block.id);
              }}
              onDrop={() => handleDrop(block.id)}
              dragging={dragId === block.id}
              dropTarget={dropId === block.id}
            />
          );
        })}
      </div>

      <button
        className="add-block"
        onClick={() => {
          const nb = emptyBlock();
          setBlocks([...page.blocks, nb]);
          setFocusId(nb.id);
        }}
      >
        + Додати блок
      </button>
    </div>
  );
}
