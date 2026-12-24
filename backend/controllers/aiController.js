import {
  generateAIResponse,
  generateAutoAIResponse,
} from "../services/aiProviderService.js";

// POST /api/ai/chat
export async function chat(req, res) {
  try {
    const {
      message,
      history = [],
      provider = "groq",
      mode = "direct",
    } = req.body || {};

    // Validate message
    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4000
    ) {
      return res.status(400).json({
        message: "Enter a valid message (maximum 4000 characters).",
      });
    }

    // Validate mode
    if (!["direct", "auto"].includes(mode)) {
      return res.status(400).json({
        message: "Unsupported AI mode.",
      });
    }

    // Validate provider only in direct mode
    if (
      mode === "direct" &&
      !["groq", "gemini", "openrouter"].includes(provider)
    ) {
      return res.status(400).json({
        message: "Unsupported AI provider.",
      });
    }

    // Validate conversation history
    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (item) =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string",
          )
          .slice(-10)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, 2000),
          }))
      : [];

    const messages = [
      ...safeHistory,
      {
        role: "user",
        content: message.trim(),
      },
    ];

    let result;

    // Automatic provider selection
    if (mode === "auto") {
      result = await generateAutoAIResponse({
        messages,
      });
    } else {
      // Direct provider selection
      result = await generateAIResponse({
        provider,
        messages,
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error("AI API error:", error.message);

    if (error.status === 400) {
      return res.status(400).json({
        message: error.message,
      });
    }

    if (error.status === 429) {
      return res.status(429).json({
        message:
          error.message || "Rate limit reached. Please try again later.",
      });
    }

    if (error.status === 503 || error.status === 504) {
      return res.status(503).json({
        message: error.message,
      });
    }

    if (error.status === 401 || error.status === 403) {
      return res.status(502).json({
        message: "Provider authentication failed.",
      });
    }

    if (error.status === 404) {
      return res.status(502).json({
        message: "The selected model is unavailable.",
      });
    }

    return res.status(502).json({
      message: "AI could not generate a response.",
    });
  }
}
