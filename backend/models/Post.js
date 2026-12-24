import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
  type: String,
  required: true,
  trim: true,
  validate: {
    validator: function (value) {
      const maximumLength = this.isAIReply ? 4000 : 280;
      return value.length <= maximumLength;
    },
    message: "Post text exceeds the allowed character limit.",
  },
},

    parentPostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },

    repostOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },

    likes: {
      type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      }],
     default: [],
    },

    bookmarks: {
      type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      }],
     default: [],
    },

    views: {
      type: Number,
      default: 0,
      min: 0,
    },

    hashtags: [String],

mentions: [String],

// AI-generated reply information
isAIReply: {
  type: Boolean,
  default: false,
},

aiProvider: {
  type: String,
  enum: ["gemini", "groq", "openrouter"],
  default: null,
},

aiModel: {
  type: String,
  default: null,
},
aiMode: {
  type: String,
  enum: ["direct", "auto"],
  default: null,
},

aiTaskType: {
  type: String,
  enum: ["coding", "reasoning", "creative", "factual"],
  default: null,
},

aiFallbackUsed: {
  type: Boolean,
  default: false,
},

aiFallbackReason: {
  type: String,
  enum: [
    "preferred_provider_failed",
    "preferred_provider_not_configured",
    "simulated_provider_failure",
    "previous_provider_failed",
    null,
  ],
  default: null,
},

  },
  {
    timestamps: true,
  }
);

postSchema.index(
  { author: 1, repostOf: 1 },
  {
    unique: true,
    partialFilterExpression: {
      repostOf: { $type: "objectId" },
    },
  }
);

// Indexes must be declared before the model is compiled.
postSchema.index({ parentPostId: 1, createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ hashtags: 1 });
postSchema.index({ likes: 1 });
postSchema.index({ bookmarks: 1 });

const Post = mongoose.model("Post", postSchema);

export default Post;