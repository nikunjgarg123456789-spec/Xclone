// Handlers for post interactions: like, repost and bookmark.
// All of them act on the ORIGINAL post, even when a repost id is used.

import Post from "../models/Post.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";

import {
  getRepostInfo,
  resolveOriginal,
} from "../utils/postSerializer.js";

import { notifyOnce } from "../utils/notify.js";
import { isValidObjectId, validateUserId } from "../utils/validation.js";

// POST /api/posts/:id/like
export async function toggleLike(req, res) {
  try {
    const userId = req.headers["x-user-id"];
    const postId = req.params.id;
    const { action } = req.body || {};

    if (!isValidObjectId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    if (!["like", "unlike"].includes(action)) {
      return res.status(400).json({
        message: "Action must be like or unlike",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Likes always belong to the original post, never to a repost copy.
    const post = await resolveOriginal(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const alreadyLiked = post.likes.some(
      (id) => String(id) === String(userId)
    );

    const update =
      action === "like"
        ? { $addToSet: { likes: userId } }
        : { $pull: { likes: userId } };

    const updatedPost = await Post.findByIdAndUpdate(
      post._id,
      update,
      { returnDocument: "after" }
    ).select("likes");

    if (action === "like" && !alreadyLiked) {
      await notifyOnce({
        recipient: post.author,
        sender: userId,
        type: "like",
        post: post._id,
      });
    }

    // Remove the notification when the like is taken back.
    if (action === "unlike") {
      await Notification.deleteMany({
        sender: userId,
        type: "like",
        post: post._id,
      });
    }

    return res.status(200).json({
      message:
        action === "like"
          ? "Post liked successfully"
          : "Post unliked successfully",
      targetId: String(post._id),
      post: updatedPost,
    });
  } catch (error) {
    console.error("Like error:", error);

    return res.status(500).json({
      message: "Could not update like status",
    });
  }
}

// POST /api/posts/:id/repost (body.action = "unrepost" undoes a repost)
export async function toggleRepost(req, res) {
  try {
    const userId = req.headers["x-user-id"];
    const postId = req.params.id;

    if (!isValidObjectId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Reposting a repost reposts the original post.
    const originalPost = await resolveOriginal(postId);

    if (!originalPost) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    if (String(originalPost.author) === String(userId)) {
      return res.status(400).json({
        message: "You cannot repost your own post",
      });
    }

    const existingRepost = await Post.findOne({
      author: userId,
      repostOf: originalPost._id,
    });

    // Undo a repost.
    if (req.body?.action === "unrepost") {
      if (existingRepost) {
        await Promise.all([
          Post.deleteOne({ _id: existingRepost._id }),
          Notification.deleteMany({
            sender: userId,
            type: "repost",
            post: originalPost._id,
          }),
        ]);
      }

      const info = await getRepostInfo(originalPost._id);

      return res.status(200).json({
        message: "Repost removed successfully",
        ...info,
        originalPostId: String(originalPost._id),
        removedRepostId: existingRepost ? String(existingRepost._id) : null,
      });
    }

    if (existingRepost) {
      return res.status(409).json({
        message: "You have already reposted this post",
      });
    }

    const repost = await Post.create({
      author: userId,
      text: originalPost.text,
      repostOf: originalPost._id,
      parentPostId: null,
      hashtags: originalPost.hashtags || [],
      mentions: originalPost.mentions || [],
    });

    await notifyOnce({
      recipient: originalPost.author,
      sender: userId,
      type: "repost",
      post: originalPost._id,
    });

    const info = await getRepostInfo(originalPost._id);

    return res.status(201).json({
      message: "Post reposted successfully",
      ...info,
      originalPostId: String(originalPost._id),
      repost: {
        _id: repost._id,
        author: userId,
        text: repost.text,
        repostOf: originalPost._id,
        createdAt: repost.createdAt,
      },
    });
  } catch (error) {
    console.error("Repost error:", error);

    // The unique database index prevents simultaneous duplicate reposts.
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already reposted this post",
      });
    }

    return res.status(500).json({
      message: "Could not repost",
    });
  }
}


// POST /api/posts/:id/bookmark
export async function toggleBookmark(req, res) {
  try {
    const userId = req.headers["x-user-id"];
    const postId = req.params.id;
    const { action } = req.body || {};

    if (!isValidObjectId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    if (!["bookmark", "unbookmark"].includes(action)) {
      return res.status(400).json({
        message: "Action must be bookmark or unbookmark",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Bookmarks always belong to the original post, never to a repost copy.
    const target = await resolveOriginal(postId);

    if (!target) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const update =
      action === "bookmark"
        ? { $addToSet: { bookmarks: userId } }
        : { $pull: { bookmarks: userId } };

    // Clean up bookmarks that older versions stored on a repost copy.
    if (String(target._id) !== String(postId)) {
      await Post.updateOne(
        { _id: postId },
        { $pull: { bookmarks: userId } }
      );
    }

    await Post.updateOne({ _id: target._id }, update);

    return res.status(200).json({
      message:
        action === "bookmark"
          ? "Post bookmarked successfully"
          : "Bookmark removed successfully",
      targetId: String(target._id),
      bookmarked: action === "bookmark",
    });
  } catch (error) {
    console.error("Bookmark error:", error);

    return res.status(500).json({
      message: "Could not update bookmark",
    });
  }
}
