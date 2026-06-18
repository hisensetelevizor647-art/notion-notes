export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolSchema {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface AssistantReply {
  content: string;
  toolCalls: ToolCall[];
}

const KEY_STORAGE = "notion-notes:openrouter-key";
export const AI_MODEL = "poolside/laguna-xs.2:free";

export function getApiKey(): string {
  const fromStorage = localStorage.getItem(KEY_STORAGE);
  if (fromStorage && fromStorage.trim()) return fromStorage.trim();
  const fromEnv = import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined;
  return fromEnv?.trim() ?? "";
}

export function setApiKey(key: string): void {
  if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
  else localStorage.removeItem(KEY_STORAGE);
}

export function hasApiKey(): boolean {
  return getApiKey().length > 0;
}

/** Single chat completion with tool calling enabled. */
export async function chatWithTools(
  messages: ChatMessage[],
  tools: ToolSchema[],
  signal?: AbortSignal
): Promise<AssistantReply> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("Не задано ключ OpenRouter API.");

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Notion Notes Assistant",
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages,
      tools,
      tool_choice: "auto",
    }),
    signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 300)}`);
  }

  const json = await res.json();
  const message = json.choices?.[0]?.message ?? {};
  return {
    content:
      typeof message.content === "string" ? stripReasoning(message.content) : "",
    toolCalls: Array.isArray(message.tool_calls) ? message.tool_calls : [],
  };
}

/** Some reasoning models leak <think> blocks into the content field. */
function stripReasoning(content: string): string {
  let c = content;
  const close = c.lastIndexOf("</think>");
  if (close !== -1) c = c.slice(close + "</think>".length);
  return c.replace(/<\/?think>/gi, "").trim();
}
