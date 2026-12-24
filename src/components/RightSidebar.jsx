import { useState } from "react";
import { Search, TrendingUp, Newspaper } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { countHashtags } from "../utils/posts";

function formatNewsDate(value) {
  if (!value) return "Recent";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recent";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function RightSidebar({ posts = [] }) {
  const [searchText, setSearchText] = useState("");
  const navigate = useNavigate();

  const handleSearch = (event) => {
    event.preventDefault();

    if (!searchText.trim()) return;

    navigate(`/explore?q=${encodeURIComponent(searchText.trim())}`);
  };

  // Reposts are copies of an original, so only originals are used here.
  const originalPosts = posts.filter((post) => !post.isRepost);

  const trends = countHashtags(originalPosts).slice(0, 5);

  const now = new Date();

  const todaysPosts = originalPosts.filter((post) => {
    const date = new Date(post.createdAt || post.time);

    return (
      !Number.isNaN(date.getTime()) &&
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  });

  const sortedTodayPosts = [...todaysPosts].sort(
    (a, b) => new Date(b.createdAt || b.time) - new Date(a.createdAt || a.time),
  );

  const todayPosts = (
    sortedTodayPosts.length > 0
      ? sortedTodayPosts
      : [...originalPosts].sort(
          (a, b) =>
            new Date(b.createdAt || b.time) - new Date(a.createdAt || a.time),
        )
  ).slice(0, 3);

  return (
    <aside className="right-sidebar">
      {/* Search */}
      <form className="search-form" onSubmit={handleSearch}>
        <Search size={19} />

        <input
          type="text"
          className="search-box"
          placeholder="Search XClone"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />

        <button type="submit" disabled={!searchText.trim()}>
          Search
        </button>
      </form>

      {/* Trending hashtags */}
      <section className="sidebar-card">
        <h2>
          <TrendingUp size={19} />
          What's happening
        </h2>

        {trends.length > 0 ? (
          trends.map((trend) => (
            <button
              type="button"
              className="trend-item"
              key={trend.name.toLowerCase()}
              onClick={() =>
                navigate(`/explore?q=${encodeURIComponent(trend.name)}`)
              }
            >
              <small>Trending on XClone</small>
              <strong>{trend.name}</strong>

              <small>
                {trend.count} {trend.count === 1 ? "post" : "posts"}
              </small>
            </button>
          ))
        ) : (
          <p className="sidebar-empty">
            No trending hashtags yet. Start a conversation!
          </p>
        )}

        <button
          type="button"
          className="sidebar-show-more"
          onClick={() => navigate("/explore")}
        >
          Show more
        </button>
      </section>

      {/* Today's News */}
      <section className="sidebar-card today-news-card">
        <h2>
          <Newspaper size={19} />
          Today's News
        </h2>

        <p className="today-news-description">
          Latest updates from the XClone community
        </p>

        {todayPosts.length > 0 ? (
          todayPosts.map((post) => (
            <button
              type="button"
              className="news-item"
              key={post.targetId}
              onClick={() => navigate(`/post/${post.targetId}`)}
            >
              <div className="news-item-meta">
                <span>{post.username || "@unknown"}</span>
                <span>{formatNewsDate(post.createdAt || post.time)}</span>
              </div>

              <strong>
                {(post.text || "").slice(0, 105)}
                {post.text?.length > 105 ? "..." : ""}
              </strong>

              <small>
                {post.likes || 0} likes · {post.replies || 0} replies
              </small>
            </button>
          ))
        ) : (
          <p className="sidebar-empty">No news posts available yet.</p>
        )}

        <button
          type="button"
          className="sidebar-show-more"
          onClick={() => navigate("/explore")}
        >
          Explore more
        </button>
      </section>
    </aside>
  );
}

export default RightSidebar;
