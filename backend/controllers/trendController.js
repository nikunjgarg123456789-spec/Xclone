import Post from "../models/Post.js";

// GET /api/trends - trending hashtags
export async function getTrends(req, res) {
  try {
    const trends = await Post.aggregate([
      {
        $match: {
          parentPostId: null,
          repostOf: null,
        },
      },
      {
        $project: {
          tags: {
            $map: {
              input: "$hashtags",
              as: "tag",
              in: { key: { $toLower: "$$tag" }, display: "$$tag" },
            },
          },
        },
      },
      {
        $unwind: "$tags",
      },
      {
        // A hashtag used twice in one post counts once.
        $group: {
          _id: { post: "$_id", key: "$tags.key" },
          display: { $first: "$tags.display" },
        },
      },
      {
        $group: {
          _id: "$_id.key",
          display: { $first: "$display" },
          postCount: { $sum: 1 },
        },
      },
      {
        $sort: {
          postCount: -1,
          _id: 1,
        },
      },
      {
        $limit: 10,
      },
      {
        $project: {
          _id: 0,
          hashtag: "$display",
          postCount: 1,
        },
      },
    ]);

    res.status(200).json({
      trends,
    });
  } catch (error) {
    console.error("Trends error:", error);

    res.status(500).json({
      message: "Could not fetch trends",
    });
  }
}
