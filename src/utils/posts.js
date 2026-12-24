// Shared helpers for posts, so every screen shows and updates posts the
// same way.
//
// Important idea: a repost is only a pointer to an original post.
// - `id`        is the id of the item itself (unique in a list)
// - `targetId`  is the id of the ORIGINAL post. Likes, bookmarks, replies,
//               views and reposts always belong to the original post.

export const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;
export const AI_HANDLES = ["@grok", "@gemini", "@groq", "@openrouter"];

export const idOf = (value) => String(value?._id || value || "");

export const sameId = (a, b) => idOf(a) !== "" && idOf(a) === idOf(b);

export function getInitials(name = "") {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U"
  );
}

export function formatPostTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

// Converts a post returned by the API into the shape used by the UI.
export function formatPost(raw) {
  const isRepost = Boolean(raw.repostOf && typeof raw.repostOf === "object");

  // For a repost the visible content belongs to the original post.
  const source = isRepost ? raw.repostOf : raw;
  const author = source.author && typeof source.author === "object"
    ? source.author
    : {};

  const itemAuthor =
    raw.author && typeof raw.author === "object" ? raw.author : {};

  const likedBy = (source.likes || []).map(idOf);

  return {
    id: idOf(raw._id),
    targetId: idOf(source._id),

    isRepost,
    reposterId: isRepost ? idOf(itemAuthor._id || raw.author) : null,
    reposterName: isRepost ? itemAuthor.name || "Someone" : null,
    reposterHandle: isRepost ? itemAuthor.handle || "" : null,

    // Author of the feed item (the reposter for a repost). Used by the
    // Following tab.
    itemAuthorId: idOf(itemAuthor._id || raw.author),

    // Author of the content
    authorId: idOf(author._id || source.author),
    avatar: getInitials(author.name),
    name: author.name || "Unknown User",
    username: author.handle || "@unknown",

    time: raw.createdAt || null,
    createdAt: raw.createdAt || null,
    text: source.text || "",

    likes: likedBy.length,
    likedBy,
    reposts: Number(raw.repostCount) || 0,
    repostedBy: (raw.repostedBy || []).map(idOf),
    replies: Number(raw.replyCount) || 0,
    views: Number(source.views) || 0,

    isAIReply: Boolean(source.isAIReply),
    aiProvider: source.aiProvider || null,
    aiModel: source.aiModel || null,
    aiMode: source.aiMode || null,
    aiTaskType: source.aiTaskType || null,
    aiFallbackUsed: Boolean(source.aiFallbackUsed),
  };
}

// A bookmark is stored on the original post, so it is shown as one.
export function toBookmarkItem(post) {
  return {
    ...post,
    id: post.targetId,
    isRepost: false,
    reposterId: null,
    reposterName: null,
    reposterHandle: null,
  };
}

// Removes duplicate originals (for example an original and its repost
// both pointing to the same post) from a list of bookmarks.
export function uniqueByTarget(posts) {
  const seen = new Set();

  return posts.filter((post) => {
    if (seen.has(post.targetId)) return false;

    seen.add(post.targetId);
    return true;
  });
}

// Counts hashtags in a list of posts. Reposts are skipped so a hashtag is
// not counted again for every repost of the same post.
export function countHashtags(posts) {
  const map = new Map();

  posts
    .filter((post) => !post.isRepost)
    .forEach((post) => {
      const seenInPost = new Set();

      (post.text?.match(/#[a-zA-Z0-9_]+/g) || []).forEach((tag) => {
        const key = tag.toLowerCase();

        // A hashtag used twice in one post counts once.
        if (seenInPost.has(key)) return;

        seenInPost.add(key);

        if (!map.has(key)) {
          map.set(key, { name: tag, count: 0 });
        }

        map.get(key).count += 1;
      });
    });

  return [...map.values()].sort((a, b) => b.count - a.count);
}

// Sends an authenticated JSON request and returns the parsed response.
export async function apiRequest(path, { method = "GET", userId, body } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(userId ? { "x-user-id": userId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.message || "Request failed");
    error.status = response.status;
    throw error;
  }

  return data;
}
