import express from "express";

import {
  getCurrentUser,
  login,
  signup,
} from "../controllers/authController.js";

const router = express.Router();

// POST /api/auth/signup
router.post("/signup", signup);

// POST /api/auth/login
router.post("/login", login);

// GET /api/auth/me
router.get("/me", getCurrentUser);

export default router;
