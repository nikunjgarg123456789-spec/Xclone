import mongoose from "mongoose";

export function isValidObjectId(id) {
  return Boolean(id && mongoose.Types.ObjectId.isValid(id));
}

// Sends an error response and returns false when the user ID is not usable.
export function validateUserId(userId, res) {
  if (!userId) {
    res.status(401).json({
      message: "User ID is required",
    });
    return false;
  }

  if (!isValidObjectId(userId)) {
    res.status(400).json({
      message: "Invalid user ID",
    });
    return false;
  }

  return true;
}
