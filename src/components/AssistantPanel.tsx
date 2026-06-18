import { useEffect, useRef, useState } from "react";
import type { AssistantMode, Page } from "../types";
import type { ActionResult } from "../App";
import {
  AI_MODEL,
  type ChatMessage,
  chatWithTools,
  getApiKey,
  hasApiKey,
  setApiKey,
} from "../ai/openrouter";
import {
  type AssistantAction,
  buildSystemPrompt,
  buildTools,
  buildWorkspaceContext,
  toAction,
} from "../ai/assistant";
import Icon, { type IconName } from "./Icon";

interface AppliedAction {
  detail: string;
  ok: boolean;
}

interface UiMessage {
  role: "user" | "assistant" | "error";
  text: string;
  actions?: AppliedAction[];
}

interface Props {
  open: boolean;
  mode: AssistantMode;
  onChangeMode: (m: AssistantMode) => void;
  activePage: Page | null;
  onClose: () => void;
  pages: Page[];
  files: string[] | null;
  folderConnected: boolean;
  folderName: string | null;
  onConnectFolder: () => void;
  executeAction: (action: AssistantAction) => Promise<ActionResult>;
}

const BASE_SUGGESTIONS = [
  "Підсумуй усі мої нотатки",
  "Створи сторінку «Ідеї» з кількома прикладами",
  "Додай чек-лист підготовки до відпустки",
];

const MODE_OPTIONS: { value: AssistantMode; icon: IconName; label: string }[] = [
  { value: "side", icon: "panel-right", label: "Збоку" },
  { value: "dock", icon: "panel-bottom", label: "Знизу" },
  { value: "center", icon: "maximize", label: "По центру" },
];

export default function AssistantPanel({
  open,
  mode,
  onChangeMode,
  activePage,
  onClose,
  pages,
  files,
  folderConnected,
  folderName,
  onConnectFolder,
  executeAction,
}: Props) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [keyInput, setKeyInput] = useState(() => getApiKey());
  const modelMessages = useRef<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const toggleSettings = () => {
    setKeyInput(getApiKey());
    setShowSettings((s) => !s);
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading]);

  const pushMessage = (m: UiMessage) => setMessages((prev) => [...prev, m]);

  const runConversation = async () => {
    for (let iter = 0; iter < 6; iter++) {
      const system = buildSystemPrompt(folderConnected);
      const context = buildWorkspaceContext(pages, files);
      const payload: ChatMessage[] = [
        { role: "system", content: `${system}\n\n${context}` },
        ...modelMessages.current,
      ];

      const reply = await chatWithTools(payload, buildTools(folderConnected));

      modelMessages.current.push({
        role: "assistant",
        content: reply.content,
        tool_calls: reply.toolCalls.length ? reply.toolCalls : undefined,
      });

      if (reply.toolCalls.length === 0) {
        pushMessage({
          role: "assistant",
          text: reply.content.trim() || "(порожня відповідь)",
        });
        return;
      }

      const applied: AppliedAction[] = [];
      for (const call of reply.toolCalls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          /* malformed args */
        }
        const action = toAction(call.function.name, args);
        const result: ActionResult = action
          ? await executeAction(action)
          : { ok: false, detail: `Невідома дія: ${call.function.name}` };

        applied.push({ detail: result.detail, ok: result.ok });
        modelMessages.current.push({
          role: "tool",
          tool_call_id: call.id,
          content:
            result.fileContent !== undefined
              ? `${result.detail}\n\n${result.fileContent.slice(0, 8000)}`
              : `${result.ok ? "OK" : "ERROR"}: ${result.detail}`,
        });
      }

      pushMessage({
        role: "assistant",
        text: reply.content.trim(),
        actions: applied,
      });
    }
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    if (!hasApiKey()) {
      setShowSettings(true);
      return;
    }
    setInput("");
    pushMessage({ role: "user", text: trimmed });
    modelMessages.current.push({ role: "user", content: trimmed });
    setLoading(true);
    try {
      await runConversation();
    } catch (e) {
      pushMessage({ role: "error", text: `Помилка: ${String(e)}` });
    } finally {
      setLoading(false);
    }
  };

  const saveKey = () => {
    setApiKey(keyInput);
    setShowSettings(false);
  };

  const suggestions = activePage
    ? [
        `Згенеруй код із нотатки «${
          activePage.title || "Без назви"
        }»`,
        ...BASE_SUGGESTIONS,
      ]
    : BASE_SUGGESTIONS;

  return (
    <>
    {open && mode === "center" && (
      <div className="assistant-scrim" onClick={onClose} aria-hidden="true" />
    )}
    <div
      className={
        "assistant-panel mode-" + mode + (open ? " open" : "")
      }
    >
      <header className="assistant-header">
        <div className="assistant-title">
          <span className="assistant-spark">
            <Icon name="sparkles" size={16} />
          </span>{" "}
          ШІ-асистент
        </div>
        <div className="assistant-header-actions">
          <div className="mode-switch" role="group" aria-label="Режим панелі">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={"mode-btn" + (mode === opt.value ? " active" : "")}
                title={opt.label}
                aria-pressed={mode === opt.value}
                onClick={() => onChangeMode(opt.value)}
              >
                <Icon name={opt.icon} size={15} />
              </button>
            ))}
          </div>
          <button
            className="icon-btn"
            title="Налаштування"
            onClick={toggleSettings}
          >
            <Icon name="settings" size={16} />
          </button>
          <button className="icon-btn" title="Закрити" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </div>
      </header>

      <div className="assistant-status">
        <span className="model-pill">{AI_MODEL}</span>
        {folderConnected ? (
          <span className="folder-pill" title={folderName ?? ""}>
            📁 {folderName} · {files?.length ?? 0} файлів
          </span>
        ) : (
          <button className="link-btn" onClick={onConnectFolder}>
            📁 Підключити папку
          </button>
        )}
      </div>

      {mode === "dock" && pages.length > 0 && (
        <div className="assistant-sources">
          <span className="sources-label">Джерела:</span>
          <div className="sources-chips">
            {pages.map((p) => (
              <span
                key={p.id}
                className={
                  "source-chip" +
                  (activePage?.id === p.id ? " active" : "")
                }
                title={p.title || "Без назви"}
              >
                {p.icon} {p.title || "Без назви"}
              </span>
            ))}
          </div>
        </div>
      )}

      {showSettings ? (
        <div className="assistant-settings">
          <label>OpenRouter API ключ</label>
          <input
            type="password"
            value={keyInput}
            placeholder="sk-or-v1-…"
            onChange={(e) => setKeyInput(e.target.value)}
          />
          <p className="settings-hint">
            Зберігається лише у твоєму браузері (localStorage).
          </p>
          <div className="settings-actions">
            <button className="primary-btn" onClick={saveKey}>
              Зберегти
            </button>
            <button className="ghost-btn" onClick={() => setShowSettings(false)}>
              Скасувати
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="assistant-messages" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="assistant-empty">
                <p>
                  Привіт! Я можу читати й редагувати твої нотатки та підключені
                  файли. Спробуй:
                </p>
                <div className="suggestions">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={"msg msg-" + m.role}>
                {m.text && <div className="msg-bubble">{m.text}</div>}
                {m.actions && m.actions.length > 0 && (
                  <div className="msg-actions">
                    {m.actions.map((a, j) => (
                      <span
                        key={j}
                        className={"action-chip" + (a.ok ? "" : " failed")}
                      >
                        <Icon name={a.ok ? "check" : "x"} size={13} />{" "}
                        {a.detail}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="msg msg-assistant">
                <div className="msg-bubble typing">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            )}
          </div>

          <div className="assistant-composer">
            <textarea
              value={input}
              placeholder="Напиши асистенту…"
              rows={1}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <button
              className="send-btn"
              disabled={loading || !input.trim()}
              onClick={() => send(input)}
            >
              <Icon name="send" size={16} />
            </button>
          </div>
        </>
      )}
    </div>
    </>
  );
}
