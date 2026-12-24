import mongoose from "mongoose";

import Post from "../models/Post.js";

const AUTHOR_FIELDS = "name username handle";

const idOf = (value) => String(value?._id || value);

// Loads the author and, for reposts, the original post with its author.
export function withPostRelations(query) {
  return query
    .populate("author", AUTHOR_FIELDS)
    .populate({
      path: "repostOf",
      populate: { path: "author", select: AUTHOR_FIELDS },
    });
}

// A repost only points to the original post. Likes, bookmarks, replies and
// views always belong to the original, so every action resolves to it.
export async function resolveOriginal(postId) {
  const post = await Post.findById(postId);

  if (post?.repostOf) {
    return Post.findById(post.repostOf);
  }

  return post;
}

// Number of reposts and the users who reposted the given original post.
export async function getRepostInfo(originalId) {
  const reposts = await Post.find({ repostOf: originalId })
    .select("author")
    .lean();

  return {
    repostCount: reposts.length,
    repostedBy: reposts.map((item) => String(item.author)),
  };
}

// Counts every reply in a thread (replies to replies included), so the
// number in the feed matches the number shown in the thread view.
async function countThreadReplies(targetIds) {
  const counts = new Map(targetIds.map((id) => [String(id), 0]));

  let frontier = targetIds.map((id) => ({
    id: String(id),
    root: String(id),
  }));

  for (let level = 0; level < 12 && frontier.length > 0; level++) {
    const rootOf = new Map(frontier.map((item) => [item.id, item.root]));

    const children = await Post.find({
      parentPostId: {
        $in: [...rootOf.keys()].map((id) => new mongoose.Types.ObjectId(id)),
      },
    })
      .select("_id parentPostId")
      .lean();

    frontier = [];

    for (const child of children) {
      const root = rootOf.get(String(child.parentPostId));

      counts.set(root, (counts.get(root) || 0) + 1);
      frontier.push({ id: String(child._id), root });
    }
  }

  return counts;
}

// Public data for a list of populated posts.
// - adds replyCount, repostCount and repostedBy (always for the ORIGINAL post)
// - removes the private list of bookmarking users
export async function serializePosts(posts) {
  const items = posts.filter(Boolean);

  if (items.length === 0) return [];

  const targetIds = [
    ...new Set(items.map((post) => idOf(post.repostOf || post._id))),
  ].map((id) => new mongoose.Types.ObjectId(id));

  const [replyCounts, repostGroups] = await Promise.all([
    countThreadReplies(targetIds),
    Post.aggregate([
      { $match: { repostOf: { $in: targetIds } } },
      {
        $group: {
          _id: "$repostOf",
          count: { $sum: 1 },
          users: { $push: "$author" },
        },
      },
    ]),
  ]);

  const repostGroupMap = new Map(
    repostGroups.map((group) => [String(group._id), group])
  );

  return items.map((post) => {
    const plain = post.toObject();
    const targetId = idOf(post.repostOf || post._id);
    const repostGroup = repostGroupMap.get(targetId);

    delete plain.bookmarks;

    if (plain.repostOf && typeof plain.repostOf === "object") {
      delete plain.repostOf.bookmarks;
    }

    return {
      ...plain,
      replyCount: replyCounts.get(targetId) || 0,
      repostCount: repostGroup?.count || 0,
      repostedBy: (repostGroup?.users || []).map(String),
    };
  });
}
