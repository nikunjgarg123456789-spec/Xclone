import User from "../models/User.js";
import Post from "../models/Post.js";

const escapeRegex = (text) => {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// GET /api/search?q=
export async function search(req, res) {
  try {
    const query = req.query.q;

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        message: "Search query is required",
      });
    }

    const searchTerm = escapeRegex(query.trim());

    const users = await User.find({
      $or: [
        { name: { $regex: searchTerm, $options: "i" } },
        { username: { $regex: searchTerm, $options: "i" } },
        { handle: { $regex: searchTerm, $options: "i" } },
      ],
    })
      .select("name username handle bio followers following createdAt")
      .limit(20);

    // Reposts are copies of another post, so only originals are searched.
    const posts = await Post.find({
      text: { $regex: searchTerm, $options: "i" },
      parentPostId: null,
      repostOf: null,
    })
      .populate("author", "name username handle")
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      query: searchTerm,
      users,
      posts,
    });
  } catch (error) {
    console.error("Search error:", error);

    res.status(500).json({
      message: "Search failed",
    });
  }
}
