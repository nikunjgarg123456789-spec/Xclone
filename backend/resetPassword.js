import dotenv from "dotenv";
import mongoose from "mongoose";
import crypto from "crypto";
import User from "./models/User.js";

dotenv.config();

const resetPassword = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing.");
    }

    const newPassword = process.env.NEW_DEMO_PASSWORD;

    if (!newPassword || newPassword.length < 8) {
      throw new Error(
        "NEW_DEMO_PASSWORD must be at least 8 characters."
      );
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");

    const salt = crypto.randomBytes(16).toString("hex");

    const hashedPassword = await new Promise((resolve, reject) => {
      crypto.scrypt(newPassword, salt, 64, (error, key) => {
        if (error) return reject(error);
        resolve(key.toString("hex"));
      });
    });

    const user = await User.findOneAndUpdate(
      { username: "nikunj" },
      { $set: { password: `${salt}:${hashedPassword}` } },
      { returnDocument: "after" }
    );

    if (!user) {
      throw new Error("User nikunj was not found.");
    }

    console.log("Password reset successfully!");
  } catch (error) {
    console.error("Password reset failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

resetPassword();