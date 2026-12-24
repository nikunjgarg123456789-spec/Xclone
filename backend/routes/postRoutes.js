import express from "express";

import {
  getAllPosts,
  getBookmarks,
  getFeed,
  getPostThread,
  getUserLikes,
  getUserPosts,
  getUserReplies,
  recordView,
} from "../controllers/postReadController.js";

import {
  createPost,
  createReply,
  deletePost,
  updatePost,
} from "../controllers/postWriteController.js";

import {
  toggleBookmark,
  toggleLike,
  toggleRepost,
} from "../controllers/postInteractionController.js";

const router = express.Router();

// Reading. Fixed paths are registered before "/:id" so they are not
// mistaken for a post ID.
router.get("/", getAllPosts);
router.get("/feed", getFeed);
router.get("/bookmarks", getBookmarks);
router.get("/user/:userId/replies", getUserReplies);
router.get("/user/:userId/posts", getUserPosts);
router.get("/user/:userId/likes", getUserLikes);
router.get("/:id", getPostThread);

// Writing
router.post("/", createPost);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);
router.post("/:id/reply", createReply);

// Interactions
router.post("/:id/view", recordView);
router.post("/:id/like", toggleLike);
router.post("/:id/repost", toggleRepost);
router.post("/:id/bookmark", toggleBookmark);

export default router;
