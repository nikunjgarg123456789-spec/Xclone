import "dotenv/config";
import mongoose from "mongoose";

import User from "./models/User.js";
import Post from "./models/Post.js";
import AIMessageMeta from "./models/AIMessageMeta.js";

import { createPasswordRecord } from "./utils/password.js";

import { CODES, followData, usersData } from "./seedData/users.js";
import { postsData, repostsData } from "./seedData/posts.js";
import { repliesData } from "./seedData/replies.js";

// Seed script: fills MongoDB with accounts, posts, replies and AI answers
// so a new user lands on a populated feed.
// It can be run many times: existing records are skipped, never duplicated,
// and nothing created by real users is changed or deleted.

const demoPassword = process.env.DEMO_PASSWORD;

if (!demoPassword || demoPassword.length < 8) {
  console.error(
    "DEMO_PASSWORD must be set in backend/.env and be at least 8 characters long."
  );
  process.exit(1);
}

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000);

const matches = (text, regex) => text.match(regex) || [];

// Insert a post only if it does not exist yet. The original timestamps are
// kept, so the feed shows realistic "2h", "1d" ages.
async function upsertPost(filter, fields, ago) {
  const createdAt = minutesAgo(ago);

  return Post.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        ...fields,
        hashtags: matches(fields.text, /#[a-zA-Z0-9_]+/g),
        mentions: matches(fields.text, /@[a-zA-Z0-9_]+/g),
        createdAt,
        updatedAt: createdAt,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      setDefaultsOnInsert: true,
      timestamps: false,
    }
  );
}

const codeList = (value) => (value || "").split(/\s+/).filter(Boolean);

async function seedUsers() {
  const ids = {};
  let created = 0;

  for (const data of usersData) {
    let user = await User.findOne({ username: data.username });

    if (!user) {
      user = await User.create({
        ...data,
        password: await createPasswordRecord(demoPassword),
        onboarded: true,
      });

      created++;
    }

    ids[data.username] = user._id;
  }

  console.log(`Users ready (${created} created, ${usersData.length} total).`);

  return ids;
}

async function seedFollows(ids) {
  for (const [username, followingNames] of followData) {
    const followingIds = followingNames.map((name) => ids[name]);

    await User.updateOne(
      { _id: ids[username] },
      { $addToSet: { following: { $each: followingIds } } }
    );

    await User.updateMany(
      { _id: { $in: followingIds } },
      { $addToSet: { followers: ids[username] } }
    );
  }

  console.log("Follow network ready.");
}

async function seedPosts(ids) {
  const postIds = {};

  for (const data of postsData) {
    const author = ids[CODES[data.by]];

    const post = await upsertPost(
      { author, text: data.text, parentPostId: null, repostOf: null },
      { author, text: data.text, views: data.views },
      data.ago
    );

    postIds[data.key] = post._id;

    // Engagement is added without removing anything that exists already.
    await Post.updateOne(
      { _id: post._id },
      {
        $addToSet: {
          likes: { $each: codeList(data.likes).map((c) => ids[CODES[c]]) },
          bookmarks: { $each: codeList(data.saves).map((c) => ids[CODES[c]]) },
        },
      }
    );
  }

  console.log(`${postsData.length} posts ready.`);

  return postIds;
}

async function seedReposts(ids, postIds) {
  for (const data of repostsData) {
    const author = ids[CODES[data.by]];
    const original = await Post.findById(postIds[data.of]);

    await upsertPost(
      { author, repostOf: original._id },
      {
        author,
        text: original.text,
        repostOf: original._id,
        parentPostId: null,
      },
      data.ago
    );
  }

  console.log(`${repostsData.length} reposts ready.`);
}

async function seedReplies(ids, postIds) {
  // Replies can answer other replies, so their ids are tracked too.
  const targetIds = { ...postIds };

  for (const data of repliesData) {
    const author = ids[CODES[data.by]];
    const parentPostId = targetIds[data.to];

    if (!parentPostId) {
      throw new Error(`Reply ${data.key} points to unknown "${data.to}".`);
    }

    const fields = {
      author,
      text: data.text,
      parentPostId,
    };

    if (data.ai) {
      Object.assign(fields, {
        isAIReply: true,
        aiProvider: data.ai.provider,
        aiModel: data.ai.model,
        aiMode: data.ai.mode,
        aiTaskType: data.ai.taskType,
      });
    }

    const reply = await upsertPost(
      { author, text: data.text, parentPostId },
      fields,
      data.ago
    );

    targetIds[data.key] = reply._id;

    if (data.ai) {
      await AIMessageMeta.updateOne(
        { post: reply._id },
        {
          $setOnInsert: {
            post: reply._id,
            provider: data.ai.provider,
            model: data.ai.model,
            mode: data.ai.mode,
            taskType: data.ai.taskType,
            tokens: data.ai.tokens,
            latency: data.ai.latency,
          },
        },
        { upsert: true }
      );
    }
  }

  console.log(`${repliesData.length} replies ready.`);
}

async function printSummary() {
  const [
    users,
    aiAccounts,
    originals,
    replies,
    reposts,
    aiReplies,
    hashtags,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({
      username: { $in: ["grok", "gemini", "groq", "openrouter"] },
    }),
    Post.countDocuments({ parentPostId: null, repostOf: null }),
    Post.countDocuments({ parentPostId: { $ne: null } }),
    Post.countDocuments({ repostOf: { $ne: null } }),
    Post.countDocuments({ isAIReply: true }),
    Post.distinct("hashtags", { parentPostId: null, repostOf: null }),
  ]);

  console.log("\n========== SEED SUMMARY ==========");
  console.log(`Accounts:         ${users} (${aiAccounts} AI, ${users - aiAccounts} human)`);
  console.log(`Original posts:   ${originals}`);
  console.log(`Replies:          ${replies} (${aiReplies} by AI)`);
  console.log(`Reposts:          ${reposts}`);
  console.log(`Distinct hashtags: ${new Set(hashtags.map((t) => t.toLowerCase())).size}`);
  console.log("==================================");
}

async function seedDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing from the backend .env file.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected for seeding.");

  const ids = await seedUsers();
  await seedFollows(ids);

  const postIds = await seedPosts(ids);
  await seedReposts(ids, postIds);
  await seedReplies(ids, postIds);

  await printSummary();

  console.log("\nDatabase seeding completed successfully!");
}

seedDatabase()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  });
