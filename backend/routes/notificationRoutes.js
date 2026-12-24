import express from "express";

import { getNotifications } from "../controllers/notificationController.js";

const router = express.Router();

// GET /api/notifications
router.get("/", getNotifications);

export default router;
