// Builds the thread context for an AI mention and saves the AI reply.

import Post from "../models/Post.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import AIMessageMeta from "../models/AIMessageMeta.js";

import {
  generateAIResponse,
  generateAutoAIResponse,
} from "./aiProviderService.js";

// ==========================================
// FRIENDLY AI ERROR MESSAGE
// ==========================================

export function getAIErrorMessage(error, prefix) {
  if (error?.status === 429) {
    return `${prefix}, but the AI is rate limited right now. Please try again shortly.`;
  }

  if (error?.status === 503 || error?.status === 504) {
    return `${prefix}, but no AI provider is available at the moment.`;
  }

  return `${prefix}, but the AI reply could not be generated.`;
}


// ==========================================
// AI MODEL TAG DETECTION
// ==========================================

export function getModelTagRequest(text) {
  const regex = /@(gemini|groq|openrouter|grok)\b/i;
  const match = text.match(regex);

  if (!match) return null;

  return {
    provider: match[1].toLowerCase(),
    prompt: text.replace(regex, "").trim(),
  };
}


// ==========================================
// BUILD COMPLETE THREAD CONTEXT
// ==========================================

async function buildThreadMessages(parentPostId, prompt) {
  const currentParent = await Post.findById(parentPostId);

  if (!currentParent) {
    throw new Error("Thread post not found.");
  }

  let root = currentParent;

  for (let i = 0; root.parentPostId && i < 20; i++) {
    const parent = await Post.findById(root.parentPostId);

    if (!parent) break;

    root = parent;
  }

  const cutoff = currentParent.createdAt;

  const rootPost = await Post.findById(root._id)
    .populate("author", "name username handle");

  const historyPosts = [];

  if (
    String(root._id) !== String(currentParent._id) &&
    rootPost
  ) {
    historyPosts.push(rootPost);
  }

  let currentLevel = [root._id];

  const visited = new Set([
    String(root._id),
    String(currentParent._id),
  ]);

  while (
    currentLevel.length > 0 &&
    historyPosts.length < 100
  ) {
    const children = await Post.find({
      parentPostId: { $in: currentLevel },
      createdAt: { $lte: cutoff },
    })
      .populate("author", "name username handle")
      .sort({ createdAt: 1, _id: 1 })
      .limit(100 - historyPosts.length);

    const nextLevel = [];

    for (const child of children) {
      const childId = String(child._id);

      if (visited.has(childId)) continue;

      const childTime = new Date(child.createdAt).getTime();
      const parentTime = new Date(currentParent.createdAt).getTime();

      const isEarlier =
        childTime < parentTime ||
        (
          childTime === parentTime &&
          childId.localeCompare(String(currentParent._id)) < 0
        );

      if (!isEarlier) continue;

      visited.add(childId);

      historyPosts.push(child);
      nextLevel.push(child._id);
    }

    currentLevel = nextLevel;
  }

  historyPosts.sort((a, b) => {
    const timeDifference =
      new Date(a.createdAt) - new Date(b.createdAt);

    if (timeDifference !== 0) return timeDifference;

    return String(a._id).localeCompare(String(b._id));
  });

  const previousMessages = historyPosts.slice(-8).map((item) => ({
    role: item.isAIReply ? "assistant" : "user",
    content:
      `${item.author?.handle || "User"}: ${item.text}`.slice(0, 1500),
  }));

  return [
    ...previousMessages,
    {
      role: "user",
      content: prompt.slice(0, 1800),
    },
  ];
}


// ==========================================
// GENERATE AND SAVE AI THREAD REPLY
// ==========================================

export async function createAIThreadReply({
  modelRequest,
  parentPostId,
  authorId,
}) {
  // Fetch the parent post and thread history from MongoDB.
  const messages = await buildThreadMessages(
    parentPostId,
    modelRequest.prompt
  );

  let result;

  if (modelRequest.provider === "grok") {
    result = await generateAutoAIResponse({
      messages,
    });
  } else {
    result = await generateAIResponse({
      provider: modelRequest.provider,
      messages,
    });
  }

  const replyText = result.reply.trim().slice(0, 4000);

  if (!replyText) {
    throw new Error("AI returned an empty response.");
  }

  // The reply is written by the tagged AI account (@grok, @gemini, ...).
  // If the account is not seeded, it falls back to the requesting user.
  const aiAccount = await User.findOne({
    handle: `@${modelRequest.provider}`,
  }).select("_id");

  const aiReply = await Post.create({
    author: aiAccount?._id || authorId,
    text: replyText,
    parentPostId,

    isAIReply: true,
    aiProvider: result.providerId,
    aiModel: result.model,

    aiMode:
      modelRequest.provider === "grok"
        ? "auto"
        : "direct",

    aiTaskType: result.taskType || null,
    aiFallbackUsed: Boolean(result.fallbackUsed),
    aiFallbackReason: result.fallbackReason || null,
  });

  // Save model, token usage and latency for this reply.
  await AIMessageMeta.create({
    post: aiReply._id,
    provider: result.providerId,
    model: result.model,
    mode: modelRequest.provider === "grok" ? "auto" : "direct",
    taskType: result.taskType || null,
    tokens: result.tokens || 0,
    latency: result.latency || 0,
    fallbackUsed: Boolean(result.fallbackUsed),
  });

  // Tell the user that the AI answered.
  if (aiAccount && String(aiAccount._id) !== String(authorId)) {
    await Notification.create({
      recipient: authorId,
      sender: aiAccount._id,
      type: "ai_reply",
      post: aiReply._id,
    });
  }

  return Post.findById(aiReply._id)
    .populate("author", "name username handle");
}
