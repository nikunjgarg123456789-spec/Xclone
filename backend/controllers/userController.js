import User from "../models/User.js";
import Notification from "../models/Notification.js";
import mongoose from "mongoose";

const ALLOWED_INTERESTS = [
  "Technology",
  "Programming",
  "AI",
  "Sports",
  "Music",
  "Gaming",
  "Education",
  "Business",
];

// PUT /api/users/onboarding
export async function completeOnboarding(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    const {
      bio = "",
      interests = [],
      following = [],
    } = req.body || {};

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

    // Validate bio
    if (typeof bio !== "string" || bio.length > 160) {
      return res.status(400).json({
        message: "Bio must be a string with maximum 160 characters",
      });
    }

    // Validate interests
    if (
      !Array.isArray(interests) ||
      !interests.every((item) => ALLOWED_INTERESTS.includes(item))
    ) {
      return res.status(400).json({
        message: "Invalid interests",
      });
    }

    // Validate following usernames
    if (
      !Array.isArray(following) ||
      !following.every(
        (username) => typeof username === "string" && username.trim(),
      )
    ) {
      return res.status(400).json({
        message: "Invalid following list",
      });
    }

    const currentUser = await User.findById(userId);

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Find selected users by username
    const usernames = [
      ...new Set(
        following.map((username) =>
          username.trim().replace(/^@/, "").toLowerCase(),
        ),
      ),
    ];

    const targetUsers = await User.find({
      username: { $in: usernames },
      _id: { $ne: userId },
    });

    const targetIds = targetUsers.map((user) => user._id);

    // Save profile information and interests
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          bio: bio.trim(),
          interests: [...new Set(interests)],
          onboarded: true,
        },
        $addToSet: {
          following: { $each: targetIds },
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select("-password");

    // Update followers of selected users
    for (const targetUser of targetUsers) {
      const alreadyFollowing = currentUser.following.some(
        (id) => String(id) === String(targetUser._id),
      );

      await User.findByIdAndUpdate(targetUser._id, {
        $addToSet: {
          followers: userId,
        },
      });

      // Create notification only for new follows
      if (!alreadyFollowing) {
        await Notification.create({
          recipient: targetUser._id,
          sender: userId,
          type: "follow",
        });
      }
    }

    res.status(200).json({
      message: "Onboarding completed successfully",
      user: updatedUser,
    });

  } catch (error) {
    console.error("Onboarding error:", error);

    res.status(400).json({
      message: "Could not complete onboarding",
    });
  }
}


// GET /api/users/suggested - accounts to follow during onboarding
export async function getSuggestedUsers(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    const filter = {};

    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      filter._id = { $ne: userId };
    }

    const users = await User.find(filter)
      .select("name username handle bio followers")
      .lean();

    const suggestions = users
      .map((user) => ({
        _id: user._id,
        name: user.name,
        username: user.username,
        handle: user.handle,
        bio: user.bio,
        followerCount: user.followers?.length || 0,
      }))
      .sort((a, b) => b.followerCount - a.followerCount)
      .slice(0, 8);

    res.status(200).json({ users: suggestions });
  } catch (error) {
    console.error("Suggested users error:", error);

    res.status(500).json({
      message: "Could not fetch suggested users",
    });
  }
}

// GET /api/users/:handle
export async function getUserByHandle(req, res) {
  try {
    const rawHandle = req.params.handle.trim().toLowerCase();
    const handle = rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`;

    const user = await User.findOne({ handle }).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      user,
    });
  } catch (error) {
    console.error("Get profile error:", error);

    res.status(500).json({
      message: "Could not fetch user profile",
    });
  }
}


// PUT /api/users/profile
export async function updateProfile(req, res) {
  try {
    const userId = req.headers["x-user-id"];

    const { name, bio } = req.body || {};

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

    const updates = {};

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 50
      ) {
        return res.status(400).json({
          message: "Name must contain 1-50 characters",
        });
      }

      updates.name = name.trim();
    }

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 160) {
        return res.status(400).json({
          message: "Bio cannot exceed 160 characters",
        });
      }

      updates.bio = bio.trim();
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updates,
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Profile update error:", error);

    res.status(400).json({
      message: "Could not update profile",
    });
  }
}


// POST /api/users/:id/follow
export async function followUser(req, res) {
  try {
    const currentUserId = req.headers["x-user-id"];
    const targetUserId = req.params.id;

    if (!currentUserId) {
      return res.status(401).json({
        message: "User ID is required",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(currentUserId) ||
      !mongoose.Types.ObjectId.isValid(targetUserId)
    ) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const { action } = req.body || {};

    if (!["follow", "unfollow"].includes(action)) {
      return res.status(400).json({
        message: "Action must be follow or unfollow",
      });
    }

    if (currentUserId === targetUserId) {
      return res.status(400).json({
        message: "You cannot follow yourself",
      });
    }

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);

    if (!currentUser || !targetUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const alreadyFollowing = currentUser.following.some(
      (id) => String(id) === String(targetUserId)
    );

    if (action === "follow") {
      await User.findByIdAndUpdate(currentUserId, {
        $addToSet: { following: targetUserId },
      });

      await User.findByIdAndUpdate(targetUserId, {
        $addToSet: { followers: currentUserId },
      });

      // Create notification for a new follow
      if (!alreadyFollowing) {
        await Notification.create({
          recipient: targetUserId,
          sender: currentUserId,
          type: "follow",
        });
      }
    } else {
      await User.findByIdAndUpdate(currentUserId, {
        $pull: { following: targetUserId },
      });

      await User.findByIdAndUpdate(targetUserId, {
        $pull: { followers: currentUserId },
      });

      // Remove the follow notification when the user unfollows.
      await Notification.deleteMany({
        recipient: targetUserId,
        sender: currentUserId,
        type: "follow",
      });
    }

    res.status(200).json({
      message:
        action === "follow"
          ? "User followed successfully"
          : "User unfollowed successfully",
    });
  } catch (error) {
    console.error("Follow error:", error);

    res.status(500).json({
      message: "Could not update follow status",
    });
  }
}
