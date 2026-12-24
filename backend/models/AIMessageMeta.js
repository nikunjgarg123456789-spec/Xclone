
import mongoose from "mongoose";

const aiMessageMetaSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },

    provider: {
      type: String,
      enum: ["gemini", "groq", "openrouter"],
      required: true,
    },

    // Exact model name that produced the reply
    model: {
      type: String,
      required: true,
    },

    mode: {
      type: String,
      enum: ["direct", "auto"],
      default: "direct",
    },

    taskType: {
      type: String,
      enum: ["coding", "reasoning", "creative", "factual"],
      default: null,
    },

    tokens: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Response time in milliseconds
    latency: {
      type: Number,
      default: 0,
      min: 0,
    },

    fallbackUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const AIMessageMeta = mongoose.model(
  "AIMessageMeta",
  aiMessageMetaSchema
);

export default AIMessageMeta;
