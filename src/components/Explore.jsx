import { useEffect, useMemo, useState } from "react";
import {
  Search,
  TrendingUp,
  Newspaper,
  Trophy,
  Film,
  Sparkles,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { API_URL, countHashtags, formatPostTime } from "../utils/posts";

const TABS = [
  { name: "For you", icon: Sparkles },
  { name: "Trending", icon: TrendingUp },
  { name: "News", icon: Newspaper },
  { name: "Sports", icon: Trophy },
  { name: "Entertainment", icon: Film },
];

const CATEGORY_RULES = {
  News: /\b(news|headline|india|world|politics|economy|government|election|breaking|current affairs)\b/i,

  Sports:
    /\b(sports?|cricket|football|soccer|basketball|tennis|ipl|match|team|player|tournament|olympics|badminton|kabaddi)\b/i,

  Entertainment:
    /\b(entertainment|movie|movies|film|films|music|song|songs|actor|actress|celebrity|series|cinema|concert|gaming|game|games|bollywood|hollywood)\b/i,
};

const EMPTY_RESULTS = {
  users: [],
  posts: [],
};

function Explore({ posts = [] }) {
  const [activeTab, setActiveTab] = useState("For you");

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get("q") || "";
  const search = urlSearch;

  const [backendResults, setBackendResults] = useState(EMPTY_RESULTS);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  // Fetch search results with debounce and cancellation
  useEffect(() => {
    const controller = new AbortController();

    if (!urlSearch.trim()) {
      const timeoutId = setTimeout(() => {
        setBackendResults(EMPTY_RESULTS);
        setSearchError("");
        setSearchLoading(false);
      }, 0);

      return () => {
        clearTimeout(timeoutId);
        controller.abort();
      };
    }

    const timeoutId = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      setBackendResults(EMPTY_RESULTS);

      try {
        const response = await fetch(
          `${API_URL}/search?q=${encodeURIComponent(urlSearch)}`,
          {
            signal: controller.signal,
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Search failed");
        }

        setBackendResults({
          users: Array.isArray(data.users) ? data.users : [],
          posts: Array.isArray(data.posts) ? data.posts : [],
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Explore search error:", error);
          setSearchError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [urlSearch]);

  // Reposts are copies of an original post, so the lists below only use
  // original posts. This avoids duplicates and double counting.
  const originalPosts = useMemo(
    () => posts.filter((post) => !post.isRepost),
    [posts],
  );

  // Calculate trending hashtags from actual posts
  const trendingHashtags = useMemo(
    () => countHashtags(originalPosts).slice(0, 10),
    [originalPosts],
  );

  // Sort posts by engagement for the Trending tab
  const trendingPosts = useMemo(() => {
    return [...originalPosts]
      .sort((a, b) => {
        const engagementA =
          (Number(a.likes) || 0) +
          (Number(a.reposts) || 0) +
          (Number(a.replies) || 0);

        const engagementB =
          (Number(b.likes) || 0) +
          (Number(b.reposts) || 0) +
          (Number(b.replies) || 0);

        return engagementB - engagementA;
      })
      .slice(0, 5);
  }, [originalPosts]);

  // Filter posts according to the selected category
  const categoryPosts = useMemo(() => {
    if (activeTab === "For you") {
      return originalPosts;
    }

    if (activeTab === "Trending") {
      return trendingPosts;
    }

    const rule = CATEGORY_RULES[activeTab];

    if (!rule) return [];

    return originalPosts.filter((post) => rule.test(post.text || ""));
  }, [activeTab, originalPosts, trendingPosts]);

  // Open a selected post
  const openPost = (postId) => {
    if (postId) {
      navigate(`/post/${postId}`);
    }
  };

  // Select a hashtag as the search query
  const searchHashtag = (hashtag) => {
    setSearchParams({ q: hashtag });
  };

  // Render a post preview
  const renderPost = (post) => (
    <article className="explore-post" key={post.targetId}>
      <div className="avatar">
        {post.avatar || post.name?.charAt(0).toUpperCase() || "U"}
      </div>

      <div className="explore-post-content">
        <div className="explore-post-user">
          <strong>{post.name || "Unknown User"}</strong>
          <span>
            {post.username || "@unknown"} ·{" "}
            {formatPostTime(post.createdAt || post.time) || "Recent"}
          </span>
        </div>

        <button
          type="button"
          className="explore-post-text"
          onClick={() => openPost(post.targetId)}
        >
          {post.text}
        </button>

        <div className="explore-post-meta">
          <span>{post.likes || 0} Likes</span>
          <span>{post.reposts || 0} Reposts</span>
          <span>{post.replies || 0} Replies</span>
        </div>
      </div>
    </article>
  );

  return (
    <div className="explore-page">
      {/* Search bar */}

      <div className="explore-search">
        <Search size={19} />

        <input
          type="text"
          placeholder="Search XClone"
          value={search}
          onChange={(e) => {
            const value = e.target.value;

            setSearchParams(value ? { q: value } : {});
          }}
        />

        {search && (
          <button
            type="button"
            className="explore-clear-search"
            onClick={() => setSearchParams({})}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      {/* Search results */}

      {search.trim() && (
        <section className="explore-search-results">
          <h3>Search results</h3>

          {searchLoading && <p className="explore-status">Searching...</p>}

          {searchError && <p className="explore-error">{searchError}</p>}

          {!searchLoading && !searchError && (
            <>
              {backendResults.posts.length > 0 && (
                <>
                  <h4>Posts</h4>

                  {backendResults.posts.map((post) => (
                    <button
                      type="button"
                      className="search-post"
                      key={post._id}
                      onClick={() => openPost(post._id)}
                    >
                      <strong>{post.author?.name || "Unknown User"}</strong>

                      <small>{post.author?.handle || ""}</small>

                      <p>{post.text}</p>
                    </button>
                  ))}
                </>
              )}

              {backendResults.users.length > 0 && (
                <>
                  <h4>People</h4>

                  {backendResults.users.map((user) => (
                    <div className="suggested-user" key={user._id}>
                      <div className="avatar">
                        {(user.name || user.username || "?")
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div className="suggested-user-info">
                        <strong>{user.name}</strong>
                        <small>{user.handle || `@${user.username}`}</small>
                        <small>{user.bio || "No bio available"}</small>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/user/${encodeURIComponent(
                              user.handle || `@${user.username}`,
                            )}`,
                          )
                        }
                      >
                        View
                      </button>
                    </div>
                  ))}
                </>
              )}

              {backendResults.posts.length === 0 &&
                backendResults.users.length === 0 && (
                  <p className="explore-status">
                    No matching posts or users found.
                  </p>
                )}
            </>
          )}
        </section>
      )}

      {/* Explore tabs */}

      <div className="explore-tabs">
        {TABS.map(({ name, icon: Icon }) => (
          <button
            type="button"
            key={name}
            className={activeTab === name ? "active" : ""}
            onClick={() => setActiveTab(name)}
          >
            <Icon size={16} />
            <span>{name}</span>
          </button>
        ))}
      </div>

      {/* Selected tab content */}

      <div className="explore-content">
        <div className="explore-heading">
          <h2>
            {activeTab === "For you" && "For you"}
            {activeTab === "Trending" && "Trending"}
            {activeTab === "News" && "News"}
            {activeTab === "Sports" && "Sports"}
            {activeTab === "Entertainment" && "Entertainment"}
          </h2>

          <p>
            {activeTab === "For you" &&
              "Discover conversations from across XClone."}

            {activeTab === "Trending" &&
              "Popular hashtags and highly engaging posts."}

            {activeTab === "News" &&
              "Posts about news, current affairs and events."}

            {activeTab === "Sports" && "Discover sports-related conversations."}

            {activeTab === "Entertainment" &&
              "Movies, music, gaming and entertainment conversations."}
          </p>
        </div>

        {/* Trending hashtags */}

        {activeTab === "Trending" && (
          <section className="trending-section">
            <h3>Trending hashtags</h3>

            {trendingHashtags.length > 0 ? (
              trendingHashtags.map((trend) => (
                <button
                  type="button"
                  className="explore-trend"
                  key={trend.name.toLowerCase()}
                  onClick={() => searchHashtag(trend.name)}
                >
                  <small>Trending on XClone</small>
                  <strong>{trend.name}</strong>
                  <small>
                    {trend.count} {trend.count === 1 ? "post" : "posts"}
                  </small>
                </button>
              ))
            ) : (
              <p className="explore-status">
                No hashtags are trending yet. Create posts with hashtags to
                start building trends.
              </p>
            )}
          </section>
        )}

        {/* Posts for selected category */}

        <section className="explore-posts-section">
          {activeTab !== "For you" && (
            <h3>
              {activeTab === "Trending"
                ? "Popular posts"
                : `${activeTab} posts`}
            </h3>
          )}

          {categoryPosts.length > 0 ? (
            categoryPosts.map(renderPost)
          ) : (
            <div className="explore-empty">
              <div className="explore-empty-icon">
                {activeTab === "News" && <Newspaper size={28} />}
                {activeTab === "Sports" && <Trophy size={28} />}
                {activeTab === "Entertainment" && <Film size={28} />}
                {activeTab === "Trending" && <TrendingUp size={28} />}
                {activeTab === "For you" && <Sparkles size={28} />}
              </div>

              <h3>No posts to show yet</h3>

              <p>
                {activeTab === "For you"
                  ? "Posts will appear here when people start sharing."
                  : `There are no ${activeTab.toLowerCase()} posts matching this category yet.`}
              </p>

              <button type="button" onClick={() => setActiveTab("For you")}>
                Explore all posts
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default Explore;
