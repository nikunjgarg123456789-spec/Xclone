// Handlers that create, edit or delete posts and replies.

import mongoose from "mongoose";

import Post from "../models/Post.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import AIMessageMeta from "../models/AIMessageMeta.js";

import {
  createAIThreadReply,
  getAIErrorMessage,
  getModelTagRequest,
} from "../services/aiThreadService.js";

import { resolveOriginal } from "../utils/postSerializer.js";
import { notifyOnce } from "../utils/notify.js";
import { isValidObjectId, validateUserId } from "../utils/validation.js";

// POST /api/posts
export async function createPost(req, res) {
  try {
    const userId = req.headers["x-user-id"];
    const { text } = req.body || {};

    if (!validateUserId(userId, res)) return;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 280
    ) {
      return res.status(400).json({
        message: "Enter valid post text (maximum 280 characters)",
      });
    }

    const modelRequest = getModelTagRequest(text.trim());

    if (modelRequest && !modelRequest.prompt) {
      return res.status(400).json({
        message: "Please write a question after the model tag.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const hashtags = text.match(/#[a-zA-Z0-9_]+/g) || [];
    const mentions = text.match(/@[a-zA-Z0-9_]+/g) || [];

    const newPost = await Post.create({
      author: userId,
      text: text.trim(),
      hashtags,
      mentions,
    });

    const populatedPost = await Post.findById(newPost._id)
      .populate("author", "name username handle");

    let aiReply = null;
    let aiReplyError = null;

    if (modelRequest) {
      try {
        aiReply = await createAIThreadReply({
          modelRequest,
          parentPostId: newPost._id,
          authorId: userId,
        });
      } catch (aiError) {
        console.error("AI post reply error:", aiError.message);

        aiReplyError = getAIErrorMessage(aiError, "Post created");
      }
    }

    return res.status(201).json({
      message: "Post created successfully",
      post: populatedPost,
      aiReply,
      aiReplyError,
    });
  } catch (error) {
    console.error("Create post error:", error);

    return res.status(500).json({
      message: "Could not create post",
    });
  }
}


// DELETE /api/posts/:id - deletes the post and everything attached to it
export async function deletePost(req, res) {
  try {
    const postId = req.params.id;
    const userId = req.headers["x-user-id"];

    if (!isValidObjectId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    if (String(post.author) !== String(userId)) {
      return res.status(403).json({
        message: "You are not authorized to delete this post",
      });
    }

    const deletedIds = new Set([String(post._id)]);

    let currentLevel = [post._id];

    while (currentLevel.length > 0) {
      const relatedPosts = await Post.find({
        $or: [
          { parentPostId: { $in: currentLevel } },
          { repostOf: { $in: currentLevel } },
        ],
      })
        .select("_id")
        .lean();

      const nextLevel = [];

      for (const relatedPost of relatedPosts) {
        const id = String(relatedPost._id);

        if (!deletedIds.has(id)) {
          deletedIds.add(id);
          nextLevel.push(relatedPost._id);
        }
      }

      currentLevel = nextLevel;
    }

    const ids = [...deletedIds].map(
      (id) => new mongoose.Types.ObjectId(id)
    );

    await Promise.all([
      Post.deleteMany({
        _id: { $in: ids },
      }),

      Notification.deleteMany({
        post: { $in: ids },
      }),

      AIMessageMeta.deleteMany({
        post: { $in: ids },
      }),
    ]);

    return res.status(200).json({
      message: "Post and related content deleted successfully",
      deletedCount: ids.length,
      deletedPostIds: ids.map(String),
    });
  } catch (error) {
    console.error("Delete post error:", error);

    return res.status(500).json({
      message: "Could not delete post and related content",
    });
  }
}

// PUT /api/posts/:id
export async function updatePost(req, res) {
  try {
    const postId = req.params.id;
    const userId = req.headers["x-user-id"];
    const { text } = req.body || {};

    if (!isValidObjectId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 280
    ) {
      return res.status(400).json({
        message: "Enter valid post text (maximum 280 characters)",
      });
    }

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    if (String(post.author) !== String(userId)) {
      return res.status(403).json({
        message: "You are not authorized to edit this post",
      });
    }

    if (post.repostOf) {
      return res.status(400).json({
        message: "A repost cannot be edited",
      });
    }

    if (post.isAIReply) {
      return res.status(400).json({
        message: "AI replies cannot be edited",
      });
    }

    post.text = text.trim();
    post.hashtags = text.match(/#[a-zA-Z0-9_]+/g) || [];
    post.mentions = text.match(/@[a-zA-Z0-9_]+/g) || [];

    const updatedPost = await post.save();

    return res.status(200).json({
      message: "Post updated successfully",
      post: updatedPost,
    });
  } catch (error) {
    console.error("Update post error:", error);

    return res.status(500).json({
      message: "Could not update post",
    });
  }
}


// POST /api/posts/:id/reply
export async function createReply(req, res) {
  try {
    const userId = req.headers["x-user-id"];
    const parentPostId = req.params.id;
    const { text } = req.body || {};

    if (!isValidObjectId(parentPostId)) {
      return res.status(400).json({
        message: "Invalid parent post ID",
      });
    }

    if (!validateUserId(userId, res)) return;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 280
    ) {
      return res.status(400).json({
        message: "Enter valid reply text (maximum 280 characters)",
      });
    }

    const modelRequest = getModelTagRequest(text.trim());

    if (modelRequest && !modelRequest.prompt) {
      return res.status(400).json({
        message: "Please write a question after the model tag.",
      });
    }

    const user = await User.findById(userId);

    // Replying to a repost replies to the original post.
    const parentPost = await resolveOriginal(parentPostId);

    if (!user || !parentPost) {
      return res.status(404).json({
        message: "User or parent post not found",
      });
    }

    const hashtags = text.match(/#[a-zA-Z0-9_]+/g) || [];
    const mentions = text.match(/@[a-zA-Z0-9_]+/g) || [];

    const reply = await Post.create({
      author: userId,
      text: text.trim(),
      parentPostId: parentPost._id,
      hashtags,
      mentions,
    });

    await notifyOnce({
      recipient: parentPost.author,
      sender: userId,
      type: "reply",
      post: parentPost._id,
    });

    const populatedReply = await Post.findById(reply._id)
      .populate("author", "name username handle");

    let aiReply = null;
    let aiReplyError = null;

    if (modelRequest) {
      try {
        aiReply = await createAIThreadReply({
          modelRequest,
          parentPostId: reply._id,
          authorId: userId,
        });
      } catch (aiError) {
        console.error("AI threaded reply error:", aiError.message);

        aiReplyError = getAIErrorMessage(aiError, "Reply created");
      }
    }

    return res.status(201).json({
      message: "Reply created successfully",
      reply: populatedReply,
      aiReply,
      aiReplyError,
    });
  } catch (error) {
    console.error("Reply error:", error);

    return res.status(500).json({
      message: "Could not create reply",
    });
  }
}
