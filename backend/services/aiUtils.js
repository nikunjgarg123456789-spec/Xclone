// Shared helpers for the AI services: settings, errors, token optimization
// and task classification.

export const PROVIDER_NAMES = {
  groq: "Groq",
  gemini: "Gemini",
  openrouter: "OpenRouter",
};

// Instruction that keeps replies short and X-style (token optimization).
export const SYSTEM_PROMPT = [
  "You are an AI assistant replying inside an X-style social media thread.",
  "Be accurate and concise: answer in under 600 characters unless code is required, and keep any code short.",
  "Use plain text or light Markdown.",
  "Earlier thread messages are provided as context and are prefixed with the author's handle.",
  "Do not repeat the question, do not invent facts, and say so when you are unsure.",
].join(" ");

const MAX_MESSAGE_CHARS = 1500;

function envInt(name, fallback) {
  const value = Number.parseInt(process.env[name], 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

// Read at call time so values in .env are always respected.
export const settings = () => ({
  timeoutMs: envInt("AI_TIMEOUT_MS", 20000),
  totalTimeoutMs: envInt("AI_TOTAL_TIMEOUT_MS", 45000),
  maxRetries: envInt("AI_MAX_RETRIES", 1),
  retryBaseMs: envInt("AI_RETRY_BASE_MS", 600),
  maxRetryWaitMs: envInt("AI_MAX_RETRY_WAIT_MS", 5000),
  maxOutputTokens: envInt("AI_MAX_OUTPUT_TOKENS", 1024),
  historyWindow: envInt("AI_HISTORY_WINDOW", 8),
});

export function createError(message, status = 502) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function isMockMode() {
  return process.env.AI_MOCK_MODE?.trim().toLowerCase() === "true";
}

export const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const estimateTokens = (text) =>
  Math.ceil(String(text || "").length / 4);

export function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw createError("Valid messages are required.", 400);
  }

  for (const message of messages) {
    if (
      !message ||
      typeof message !== "object" ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string"
    ) {
      throw createError("Invalid message format.", 400);
    }
  }

  const hasUserMessage = messages.some(
    (message) =>
      message.role === "user" && message.content.trim().length > 0,
  );

  if (!hasUserMessage) {
    throw createError("No valid user message provided.", 400);
  }
}

export function getLastUserMessage(messages) {
  return [...messages]
    .reverse()
    .find(
      (message) =>
        message.role === "user" && message.content.trim().length > 0,
    );
}

/**
 * Token optimization.
 * - removes empty messages and extra blank lines
 * - limits the size of every message
 * - keeps only the most recent part of a deep thread (history window)
 * - merges consecutive messages from the same role
 * - makes sure the conversation starts with a user message
 */
export function prepareMessages(messages) {
  const { historyWindow } = settings();

  const cleaned = messages
    .map((message) => ({
      role: message.role,
      content: message.content
        .replace(/\r\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, MAX_MESSAGE_CHARS),
    }))
    .filter((message) => message.content.length > 0)
    .slice(-historyWindow);

  const merged = [];

  for (const message of cleaned) {
    const previous = merged[merged.length - 1];

    if (previous && previous.role === message.role) {
      previous.content = `${previous.content}\n${message.content}`;
    } else {
      merged.push({ ...message });
    }
  }

  while (merged.length > 1 && merged[0].role !== "user") {
    merged.shift();
  }

  return merged;
}

// ---------------------------------------------------------
// TASK CLASSIFICATION (used by @grok auto-routing)
// ---------------------------------------------------------

const CODING_PATTERN =
  /\bc\+\+|\bcpp\b|\barrays?\b|\b(code|coding|debug|debugging|bug|error|exception|stack ?trace|react|javascript|python|java|programming|mongodb|node\.?js|express|algorithm|function|regex|api|html|css|typescript|sql|git|compile)\b/i;

const REASONING_PATTERN =
  /\b(reason|reasoning|analy[sz]e|compare|evaluate|prove|proof|logic|trade.?off|step by step|why|explain|pros and cons|calculate|solve|math)\b/i;

const CREATIVE_PATTERN =
  /\b(story|poem|creative|brainstorm|script|dialogue|caption|lyrics|joke|slogan|write a)\b/i;

function matchTaskType(text) {
  if (CODING_PATTERN.test(text)) return "coding";
  if (REASONING_PATTERN.test(text)) return "reasoning";
  if (CREATIVE_PATTERN.test(text)) return "creative";
  return null;
}

export function classifyTask(prompt) {
  return matchTaskType(String(prompt || "")) || "factual";
}

// The latest question decides the route; the whole thread is a tie-breaker.
export function classifyConversation(messages) {
  const userMessages = messages.filter((item) => item.role === "user");
  const lastMessage = userMessages[userMessages.length - 1]?.content || "";

  return (
    matchTaskType(lastMessage) ||
    matchTaskType(userMessages.map((item) => item.content).join("\n")) ||
    "factual"
  );
}
