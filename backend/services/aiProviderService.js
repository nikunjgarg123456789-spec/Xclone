// Public AI service used by the routes.
//  - generateAIResponse      -> @gemini / @groq / @openrouter (direct tagging)
//  - generateAutoAIResponse  -> @grok (intelligent auto-routing)
// Both fall back to another configured provider when one fails.

import { callProviderWithRetry } from "./aiProviders.js";
import {
  PROVIDER_NAMES,
  classifyConversation,
  createError,
  isMockMode,
  prepareMessages,
  settings,
  validateMessages,
} from "./aiUtils.js";

export { classifyTask, prepareMessages } from "./aiUtils.js";

// Provider order per task type (best provider first).
const ROUTING_ORDER = {
  coding: ["groq", "gemini", "openrouter"],
  reasoning: ["gemini", "openrouter", "groq"],
  creative: ["openrouter", "gemini", "groq"],
  factual: ["groq", "gemini", "openrouter"],
};

// Order used after a directly tagged provider fails.
const DEFAULT_FALLBACK_ORDER = ["groq", "gemini", "openrouter"];

// Failure used to test fallback in mock mode only.
function isSimulatedFailure(provider) {
  const failedProvider = (process.env.AI_MOCK_FAIL_PROVIDER || "")
    .trim()
    .toLowerCase();

  return isMockMode() && provider === failedProvider;
}

function getFallbackReason(firstFailure, mode) {
  if (firstFailure?.simulated) return "simulated_provider_failure";
  if (firstFailure?.notConfigured) return "preferred_provider_not_configured";

  return mode === "auto"
    ? "previous_provider_failed"
    : "preferred_provider_failed";
}

// Try providers in order until one succeeds.
async function runProviderChain({ providers, messages, mode, taskType }) {
  const deadline = Date.now() + settings().totalTimeoutMs;

  const failedProviders = [];
  const attemptedProviders = [];
  let firstFailure = null;
  let lastError = null;

  for (const provider of providers) {
    attemptedProviders.push(provider);

    console.log(
      mode === "auto"
        ? `[AI Router] Task: ${taskType} | Trying: ${provider}`
        : `[AI] Trying: ${provider}`,
    );

    try {
      if (isSimulatedFailure(provider)) {
        const error = createError("Simulated provider failure.", 503);
        error.simulated = true;
        throw error;
      }

      const result = await callProviderWithRetry(provider, messages, deadline);
      const fallbackUsed = failedProviders.length > 0;

      console.log(
        `[AI] Selected: ${provider} | Model: ${result.model} | ` +
          `Tokens: ${result.tokens} | Latency: ${result.latency}ms | ` +
          `Fallback: ${fallbackUsed}`,
      );

      return {
        reply: result.reply,
        provider: PROVIDER_NAMES[provider],
        providerId: provider,
        model: result.model,
        mode,
        taskType: mode === "auto" ? taskType : null,
        tokens: result.tokens,
        latency: result.latency,
        retries: result.retries,
        fallbackUsed,
        fallbackReason: fallbackUsed
          ? getFallbackReason(firstFailure, mode)
          : null,
        failedProviders,
        attemptedProviders,
      };
    } catch (error) {
      lastError = error;
      failedProviders.push(provider);

      if (!firstFailure) {
        firstFailure = error;
      }

      console.error(`[AI] ${provider} failed: ${error.message}`);
    }
  }

  // Report a rate-limit status when the last provider was rate limited.
  const rateLimited = lastError?.status === 429;

  const error = createError(
    rateLimited
      ? "AI providers are rate limited right now. Please try again shortly."
      : "All configured AI providers failed. Check the server logs and provider configuration.",
    rateLimited ? 429 : 503,
  );

  error.failedProviders = failedProviders;
  error.attemptedProviders = attemptedProviders;

  throw error;
}

// Direct provider selection (@gemini, @groq, @openrouter) with fallback.
export async function generateAIResponse({ provider, messages }) {
  validateMessages(messages);

  if (!PROVIDER_NAMES[provider]) {
    throw createError("Unsupported AI provider.", 400);
  }

  const prepared = prepareMessages(messages);

  const providers = [
    provider,
    ...DEFAULT_FALLBACK_ORDER.filter((item) => item !== provider),
  ];

  return runProviderChain({
    providers,
    messages: prepared,
    mode: "direct",
    taskType: null,
  });
}

// Automatic provider routing (@grok) with fallback.
export async function generateAutoAIResponse({ messages }) {
  validateMessages(messages);

  const prepared = prepareMessages(messages);
  const taskType = classifyConversation(prepared);

  return runProviderChain({
    providers: ROUTING_ORDER[taskType],
    messages: prepared,
    mode: "auto",
    taskType,
  });
}
