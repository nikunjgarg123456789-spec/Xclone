import express from "express";

import { getTrends } from "../controllers/trendController.js";

const router = express.Router();

// GET /api/trends
router.get("/", getTrends);

export default router;
