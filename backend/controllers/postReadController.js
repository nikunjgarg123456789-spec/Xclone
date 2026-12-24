// Read-only post handlers: lists, feed, bookmarks and the thread view.

import Post from "../models/Post.js";
import User from "../models/User.js";

import {
  resolveOriginal,
  serializePosts,
  withPostRelations,
} from "../utils/postSerializer.js";

import { isValidObjectId, validateUserId } from "../utils/validation.js";

// GET /api/posts - all root posts
export async function getAllPosts(req, res) {
  try {
    const posts = await withPostRelations(
      Post.find({ parentPostId: null })
        .sort({ createdAt: -1 })
        .limit(200)
    );

    return res.status(200).json(await serializePosts(posts));
  } catch (error) {
    console.error("Get posts error:", error);

    return res.status(500).json({
      message: "Could not fetch posts",
    });
  }
}


// GET /api/posts/feed?tab=foryou|following
export async function getFeed(req, res) {
  try {
    const tab = req.query.tab || "foryou";
    const userId = req.headers["x-user-id"];

    if (!["foryou", "following"].includes(tab)) {
      return res.status(400).json({
        message: "Invalid feed tab",
      });
    }

    // Following tab: posts from the accounts the user follows.
    if (tab === "following") {
      if (!validateUserId(userId, res)) return;

      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      const followingPosts = await withPostRelations(
        Post.find({
          author: { $in: user.following },
          parentPostId: null,
        })
          .sort({ createdAt: -1 })
          .limit(200)
      );

      return res.status(200).json({
        tab,
        posts: await serializePosts(followingPosts),
      });
    }

    // For you tab: latest posts from everyone.
    const forYouPosts = await withPostRelations(
      Post.find({ parentPostId: null })
        .sort({ createdAt: -1 })
        .limit(200)
    );

    return res.status(200).json({
      tab,
      posts: await serializePosts(forYouPosts),
    });
  } catch (error) {
    console.error("Feed error:", error);

    return res.status(500).json({
      message: "Could not fetch feed",
    });
  }
}


// GET /api/posts/bookmarks
export async function getBookmarks(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    if (!validateUserId(userId, res)) return;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const posts = await withPostRelations(
      Post.find({ bookmarks: userId }).sort({ createdAt: -1 })
    );

    return res.status(200).json(await serializePosts(posts));
  } catch (error) {
    console.error("Fetch bookmarks error:", error);

    return res.status(500).json({
      message: "Could not fetch bookmarks",
    });
  }
}


// POST /api/posts/:id/view
export async function recordView(req, res) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    // Views always belong to the original post.
    const target = await resolveOriginal(id);

    if (!target) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const post = await Post.findByIdAndUpdate(
      target._id,
      { $inc: { views: 1 } },
      { returnDocument: "after" }
    ).select("views");

    return res.status(200).json({
      message: "View recorded",
      targetId: String(target._id),
      views: post.views,
    });
  } catch (error) {
    console.error("Record view error:", error);

    return res.status(500).json({
      message: "Could not record view",
    });
  }
}


// GET /api/posts/user/:userId/replies
export async function getUserReplies(req, res) {
  try {
    const { userId } = req.params;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const replies = await withPostRelations(
      Post.find({
        author: userId,
        parentPostId: { $ne: null },
        isAIReply: { $ne: true },
      })
        .sort({ createdAt: -1 })
        .limit(100)
    );

    return res.status(200).json(await serializePosts(replies));
  } catch (error) {
    console.error("Fetch user replies error:", error);

    return res.status(500).json({
      message: "Could not fetch user replies",
    });
  }
}


// GET /api/posts/user/:userId/posts - posts and reposts
export async function getUserPosts(req, res) {
  try {
    const { userId } = req.params;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const userPosts = await withPostRelations(
      Post.find({ author: userId, parentPostId: null })
        .sort({ createdAt: -1 })
        .limit(100)
    );

    return res.status(200).json(await serializePosts(userPosts));
  } catch (error) {
    console.error("Fetch user posts error:", error);

    return res.status(500).json({
      message: "Could not fetch user posts",
    });
  }
}


// GET /api/posts/user/:userId/likes
export async function getUserLikes(req, res) {
  try {
    const { userId } = req.params;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const likedPosts = await withPostRelations(
      Post.find({ likes: userId, repostOf: null })
        .sort({ createdAt: -1 })
        .limit(100)
    );

    return res.status(200).json(await serializePosts(likedPosts));
  } catch (error) {
    console.error("Fetch liked posts error:", error);

    return res.status(500).json({
      message: "Could not fetch user likes",
    });
  }
}

// GET /api/posts/:id - one post with its nested replies
export async function getPostThread(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    // A repost opens the thread of the original post.
    const target = await resolveOriginal(req.params.id);

    if (!target) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const post = await withPostRelations(Post.findById(target._id));

    const replies = [];

    let currentLevel = [
      {
        id: post._id,
        depth: -1,
      },
    ];

    while (
      currentLevel.length > 0 &&
      replies.length < 500
    ) {
      const parentDepths = new Map(
        currentLevel.map((item) => [
          String(item.id),
          item.depth,
        ])
      );

      const children = await Post.find({
        parentPostId: {
          $in: currentLevel.map((item) => item.id),
        },
      })
        .populate("author", "name username handle")
        .sort({ createdAt: 1, _id: 1 })
        .limit(500 - replies.length);

      if (children.length === 0) break;

      const nextLevel = [];

      for (const child of children) {
        const depth =
          (parentDepths.get(String(child.parentPostId)) ?? -1) + 1;

        replies.push({
          doc: child,
          depth,
        });

        nextLevel.push({
          id: child._id,
          depth,
        });
      }

      currentLevel = nextLevel;
    }

    const [serializedPost] = await serializePosts([post]);

    // Add reply, repost and like data to every reply of the thread.
    const serializedReplies = await serializePosts(
      replies.map((reply) => reply.doc)
    );

    const detailedReplies = serializedReplies.map((reply, index) => ({
      ...reply,
      depth: replies[index].depth,
    }));

    // Order replies as a conversation: every reply is followed by its own
    // replies (depth first), instead of level by level.
    const childrenByParent = new Map();

    for (const reply of detailedReplies) {
      const key = String(reply.parentPostId);

      if (!childrenByParent.has(key)) {
        childrenByParent.set(key, []);
      }

      childrenByParent.get(key).push(reply);
    }

    const orderedReplies = [];

    const walkThread = (parentId) => {
      for (const child of childrenByParent.get(String(parentId)) || []) {
        orderedReplies.push(child);
        walkThread(child._id);
      }
    };

    walkThread(post._id);

    return res.status(200).json({
      post: serializedPost,
      replies: orderedReplies,
    });
  } catch (error) {
    console.error("Get post error:", error);

    return res.status(500).json({
      message: "Could not fetch post",
    });
  }
}
