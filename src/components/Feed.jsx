import Post from "./Post";
import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Users, MessageCircle } from "lucide-react";

function Feed({
  posts = [],
  setPosts,
  bookmarks,
  setBookmarks,
  currentUser,
  handleCreatePost,
  onRefresh,
  newPostCount = 0,
  onShowNewPosts,
}) {
  const [postText, setPostText] = useState("");
  const [activeTab, setActiveTab] = useState("For You");
  const [refreshing, setRefreshing] = useState(false);

  const followingIds = new Set(
    (currentUser?.following || []).map((user) => String(user?._id || user)),
  );

  // The Following tab shows what the people you follow posted or reposted.
  const filteredPosts =
    activeTab === "For You"
      ? posts
      : posts.filter((post) => {
          const itemAuthorId = String(post.itemAuthorId || post.authorId || "");

          return (
            followingIds.has(itemAuthorId) &&
            itemAuthorId !== String(currentUser?._id)
          );
        });

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;

    setRefreshing(true);

    try {
      await onRefresh();
    } catch (error) {
      console.error("Feed refresh failed:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const submitPost = async () => {
    if (!postText.trim() || !currentUser) return;

    const success = await handleCreatePost(postText);

    if (success) {
      setPostText("");
    }
  };

  return (
    <div className="feed">
      <div className="feed-header">
        <div className="tabs">
          <button
            className={`tab ${activeTab === "For You" ? "active" : ""}`}
            onClick={() => setActiveTab("For You")}
          >
            For You
          </button>

          <button
            className={`tab ${activeTab === "Following" ? "active" : ""}`}
            onClick={() => setActiveTab("Following")}
          >
            Following
          </button>
        </div>

        <button
          type="button"
          className={`feed-refresh-button ${refreshing ? "refreshing" : ""}`}
          onClick={handleRefresh}
          disabled={refreshing}
          title="Refresh feed"
          aria-label="Refresh feed"
        >
          <RefreshCw size={19} />
        </button>
      </div>

      {newPostCount > 0 && onShowNewPosts && (
        <button
          type="button"
          className="new-posts-banner"
          onClick={onShowNewPosts}
        >
          Show {newPostCount} new {newPostCount === 1 ? "post" : "posts"}
        </button>
      )}

      <div className="composer">
        <div className="avatar">
          {currentUser?.name?.charAt(0).toUpperCase() || "U"}
        </div>

        <div className="composer-content">
          <textarea
            placeholder={
              currentUser
                ? "What's happening?"
                : "Log in to share your thoughts."
            }
            maxLength={280}
            value={postText}
            onChange={(event) => setPostText(event.target.value)}
            disabled={!currentUser}
          />

          <div className="composer-bottom">
            <span className="char-count">{postText.length}/280</span>

            <button
              type="button"
              className="post-button small"
              onClick={submitPost}
              disabled={!postText.trim() || !currentUser}
            >
              Post
            </button>
          </div>
        </div>
      </div>

      <div className="posts">
        {filteredPosts.length > 0 ? (
          filteredPosts.map((post) => (
            <Post
              key={post.id}
              post={post}
              currentUser={currentUser}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              setPosts={setPosts}
            />
          ))
        ) : activeTab === "Following" ? (
          <div className="feed-empty-state">
            <div className="feed-empty-icon">
              <Users size={30} />
            </div>

            <h2>Your Following feed is empty</h2>

            <p>
              Posts from people you follow will appear here. Explore XClone and
              follow some accounts to get started.
            </p>

            <Link to="/explore" className="feed-empty-button">
              Explore people
            </Link>
          </div>
        ) : (
          <div className="feed-empty-state">
            <div className="feed-empty-icon">
              <MessageCircle size={30} />
            </div>

            <h2>No posts yet</h2>

            <p>Be the first to share something with the XClone community.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Feed;
