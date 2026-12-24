import mongoose from "mongoose";
import Notification from "../models/Notification.js";

// GET /api/notifications
export async function getNotifications(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    if (!userId) {
      return res.status(401).json({
        message: "User ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const notifications = await Notification.find({
      recipient: userId,
    })
      .populate("sender", "name username handle")
      .populate("post", "text parentPostId isAIReply repostOf")
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      notifications,
    });
  } catch (error) {
    console.error("Notifications error:", error);

    res.status(500).json({
      message: "Could not fetch notifications",
    });
  }
}
