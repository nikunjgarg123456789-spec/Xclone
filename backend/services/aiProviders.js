// Low-level provider calls (Groq, Gemini, OpenRouter) plus error
// normalization, retry and exponential backoff.

import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";

import {
  PROVIDER_NAMES,
  SYSTEM_PROMPT,
  createError,
  estimateTokens,
  getLastUserMessage,
  isMockMode,
  settings,
  sleep,
} from "./aiUtils.js";

const MOCK_MODELS = {
  groq: "mock-groq-model",
  gemini: "mock-gemini-model",
  openrouter: "mock-openrouter-model",
};

function getProviderConfig(provider) {
  const configs = {
    groq: {
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL,
    },
    gemini: {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
    },
    openrouter: {
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL,
    },
  };

  const config = configs[provider];

  if (!config) {
    throw createError("Unsupported AI provider.", 400);
  }

  const apiKey = config.apiKey?.trim();

  if (!apiKey || apiKey === "I_HAVE_THIS_KEY" || apiKey.startsWith("your_")) {
    const error = createError(
      `${PROVIDER_NAMES[provider]} API key is not configured.`,
      503,
    );
    error.notConfigured = true;
    throw error;
  }

  if (!config.model?.trim()) {
    const error = createError(
      `${PROVIDER_NAMES[provider]} model is not configured.`,
      503,
    );
    error.notConfigured = true;
    throw error;
  }

  return { apiKey, model: config.model.trim() };
}

// ---------------------------------------------------------
// ERROR NORMALIZATION
// ---------------------------------------------------------

function isTimeoutError(error) {
  return (
    ["AbortError", "TimeoutError", "APIConnectionTimeoutError"].includes(
      error?.name,
    ) || /timeout|timed out|aborted/i.test(error?.message || "")
  );
}

function readRetryAfter(error) {
  const headers = error?.headers;
  const value =
    typeof headers?.get === "function"
      ? headers.get("retry-after")
      : headers?.["retry-after"];

  const seconds = Number(value);

  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
}

// Convert provider SDK errors into errors understood by the routes.
export function normalizeProviderError(error) {
  if (error?.normalized || error?.notConfigured) {
    return error;
  }

  const status = Number(
    error?.status || error?.statusCode || error?.response?.status,
  );

  const timedOut = isTimeoutError(error);

  const normalized = createError(
    timedOut
      ? "The AI provider timed out."
      : error?.message || "The AI provider request failed.",
    Number.isInteger(status) && status >= 400 && status <= 599
      ? status
      : timedOut
        ? 504
        : 502,
  );

  normalized.normalized = true;
  normalized.cause = error;
  normalized.retryAfterMs = readRetryAfter(error);

  return normalized;
}

function isRetryable(error) {
  return (
    !error.notConfigured &&
    (error.status === 408 || error.status === 429 || error.status >= 500)
  );
}

// Exponential backoff with jitter. Returns null when waiting is not worth it.
function getRetryDelay(error, attempt) {
  const { retryBaseMs, maxRetryWaitMs } = settings();

  if (error.retryAfterMs) {
    return error.retryAfterMs <= maxRetryWaitMs ? error.retryAfterMs : null;
  }

  return retryBaseMs * 2 ** attempt + Math.floor(Math.random() * 250);
}

const withSystemPrompt = (messages) => [
  { role: "system", content: SYSTEM_PROMPT },
  ...messages,
];

// ---------------------------------------------------------
// PROVIDER CALLS
// ---------------------------------------------------------

async function callGroq(messages, timeoutMs) {
  const { apiKey, model } = getProviderConfig("groq");
  const { maxOutputTokens } = settings();

  const groq = new Groq({ apiKey, maxRetries: 0, timeout: timeoutMs });

  const completion = await groq.chat.completions.create({
    model,
    messages: withSystemPrompt(messages),
    max_completion_tokens: maxOutputTokens,
    temperature: 0.6,
  });

  const reply = completion.choices?.[0]?.message?.content;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Groq returned an empty response.");
  }

  return {
    reply: reply.trim(),
    model,
    tokens: completion.usage?.total_tokens ?? null,
  };
}

async function callGemini(messages, timeoutMs) {
  const { apiKey, model } = getProviderConfig("gemini");
  const { maxOutputTokens } = settings();

  const gemini = new GoogleGenAI({ apiKey });

  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  const response = await gemini.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      maxOutputTokens,
      temperature: 0.6,
      abortSignal: AbortSignal.timeout(timeoutMs),
    },
  });

  const reply = response.text;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Gemini returned an empty response.");
  }

  return {
    reply: reply.trim(),
    model,
    tokens: response.usageMetadata?.totalTokenCount ?? null,
  };
}

async function callOpenRouter(messages, timeoutMs) {
  const { apiKey, model } = getProviderConfig("openrouter");
  const { maxOutputTokens } = settings();

  const openrouter = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    maxRetries: 0,
    timeout: timeoutMs,
    defaultHeaders: {
      "X-OpenRouter-Title": "XClone",
    },
  });

  const completion = await openrouter.chat.completions.create({
    model,
    messages: withSystemPrompt(messages),
    max_tokens: maxOutputTokens,
    temperature: 0.6,
  });

  const reply = completion.choices?.[0]?.message?.content;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("OpenRouter returned an empty response.");
  }

  return {
    reply: reply.trim(),
    model,
    tokens: completion.usage?.total_tokens ?? null,
  };
}

// Simulated response, only when mock mode is explicitly enabled.
function generateMockResponse(provider, messages) {
  const lastMessage = getLastUserMessage(messages);

  console.log(`[AI Mock] Selected provider: ${provider}`);

  const reply =
    `[DEMO - ${PROVIDER_NAMES[provider]}] ` +
    `Received your request: ${lastMessage.content}. ` +
    "This is a simulated response for testing the XClone integration.";

  return {
    reply,
    model: MOCK_MODELS[provider],
    tokens: estimateTokens(reply),
  };
}

// One provider with retry + exponential backoff on 429 / 5xx / timeouts.
export async function callProviderWithRetry(provider, messages, deadline) {
  const { timeoutMs, maxRetries } = settings();
  const startedAt = Date.now();

  for (let attempt = 0; ; attempt++) {
    const remaining = deadline - Date.now();

    if (remaining < 1000) {
      throw createError(
        `${PROVIDER_NAMES[provider]} was skipped because the time limit was reached.`,
        504,
      );
    }

    try {
      let result;

      if (isMockMode()) {
        result = generateMockResponse(provider, messages);
      } else {
        const timeout = Math.min(timeoutMs, remaining);

        if (provider === "groq") {
          result = await callGroq(messages, timeout);
        } else if (provider === "gemini") {
          result = await callGemini(messages, timeout);
        } else {
          result = await callOpenRouter(messages, timeout);
        }
      }

      const promptText = messages.map((item) => item.content).join(" ");

      return {
        reply: result.reply,
        model: result.model,
        tokens:
          result.tokens ??
          estimateTokens(promptText) + estimateTokens(result.reply),
        latency: Date.now() - startedAt,
        retries: attempt,
      };
    } catch (rawError) {
      const error = normalizeProviderError(rawError);

      const delay =
        attempt < maxRetries && isRetryable(error)
          ? getRetryDelay(error, attempt)
          : null;

      if (delay === null || Date.now() + delay >= deadline) {
        throw error;
      }

      console.warn(
        `[AI] ${provider} failed (${error.status}). Retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`,
      );

      await sleep(delay);
    }
  }
}
