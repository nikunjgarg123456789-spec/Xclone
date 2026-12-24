import express from "express";

import {
  completeOnboarding,
  followUser,
  getSuggestedUsers,
  getUserByHandle,
  updateProfile,
} from "../controllers/userController.js";

const router = express.Router();

// PUT /api/users/onboarding
router.put("/onboarding", completeOnboarding);

// GET /api/users/suggested - accounts to follow during onboarding
router.get("/suggested", getSuggestedUsers);

// GET /api/users/:handle
router.get("/:handle", getUserByHandle);

// PUT /api/users/profile
router.put("/profile", updateProfile);

// POST /api/users/:id/follow
router.post("/:id/follow", followUser);

export default router;
