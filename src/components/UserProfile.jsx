import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BadgeCheck, CalendarDays } from "lucide-react";

import Post from "./Post";
import {
  AI_HANDLES,
  API_URL,
  apiRequest,
  formatPost,
  getInitials,
  sameId,
} from "../utils/posts";

const TABS = ["Posts", "Replies", "Likes"];

function UserProfile({
  currentUser,
  setCurrentUser,
  bookmarks = [],
  setBookmarks = () => {},
  setPosts = () => {},
}) {
  const { handle } = useParams();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followLoading, setFollowLoading] = useState(false);

  const [activeTab, setActiveTab] = useState("Posts");
  const [tabPosts, setTabPosts] = useState([]);
  const [tabLoading, setTabLoading] = useState(true);
  const [tabError, setTabError] = useState("");

  const currentUserId = currentUser?._id;

  // Load the profile. It only depends on the handle, so following someone
  // does not reload the whole page.
  useEffect(() => {
    let active = true;

    apiRequest(`/users/${encodeURIComponent(handle)}`)
      .then((data) => {
        if (active) {
          setUser(data.user || data);
          setError("");
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handle]);

  const profileId = user?._id;

  // Load the selected tab from MongoDB.
  useEffect(() => {
    if (!profileId) return;

    const controller = new AbortController();
    const endpoint = activeTab.toLowerCase();

    fetch(`${API_URL}/posts/user/${profileId}/${endpoint}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || `Could not load ${endpoint}`);
        }

        setTabPosts(data.map(formatPost));
        setTabError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          setTabError(loadError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setTabLoading(false);
      });

    return () => controller.abort();
  }, [profileId, activeTab]);

  const changeTab = (tab) => {
    if (tab === activeTab) return;

    setTabPosts([]);
    setTabError("");
    setTabLoading(true);
    setActiveTab(tab);
  };

  const isFollowing = Boolean(
    user?.followers?.some((id) => sameId(id, currentUserId)),
  );

  const isOwnProfile = sameId(currentUserId, user?._id);

  const handleFollow = async () => {
    if (!currentUser) {
      alert("Please log in to follow users.");
      return;
    }

    if (isOwnProfile || followLoading) return;

    const action = isFollowing ? "unfollow" : "follow";

    setFollowLoading(true);

    try {
      await apiRequest(`/users/${user._id}/follow`, {
        method: "POST",
        userId: currentUser._id,
        body: { action },
      });

      // Update both people locally: no extra request is needed.
      setUser((previous) => ({
        ...previous,
        followers:
          action === "follow"
            ? [...(previous.followers || []), currentUser._id]
            : (previous.followers || []).filter(
                (id) => !sameId(id, currentUser._id),
              ),
      }));

      setCurrentUser((previous) => {
        if (!previous) return previous;

        const following = (previous.following || []).filter(
          (id) => !sameId(id, user._id),
        );

        return {
          ...previous,
          following:
            action === "follow" ? [...following, user._id] : following,
        };
      });
    } catch (followError) {
      alert(followError.message);
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return <p className="empty-replies">Loading profile...</p>;
  }

  if (error || !user) {
    return (
      <p className="empty-replies">{error || "User not found."}</p>
    );
  }

  const isAIAccount = AI_HANDLES.includes((user.handle || "").toLowerCase());

  return (
    <div className="user-profile profile-page">
      <div className="profile-cover"></div>

      <div className="profile-info">
        <div className="profile-top">
          <div className="profile-avatar avatar profile-avatar-initials">
            {getInitials(user.name)}
          </div>

          {!isOwnProfile && (
            <button
              className={`follow-button ${isFollowing ? "following" : ""}`}
              onClick={handleFollow}
              disabled={followLoading}
            >
              {followLoading
                ? "Please wait..."
                : isFollowing
                  ? "Unfollow"
                  : "Follow"}
            </button>
          )}
        </div>

        <h2 className="profile-display-name">
          {user.name}

          {isAIAccount && (
            <BadgeCheck
              size={21}
              className="verified-badge"
              aria-label="AI account"
            />
          )}
        </h2>

        <p className="username">{user.handle}</p>
        <p className="bio">{user.bio || "No bio available"}</p>

        <div className="profile-details">
          <span>
            <CalendarDays size={16} />
            Joined{" "}
            {user.createdAt
              ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "Recently"}
          </span>
        </div>

        <div className="follow-info">
          <span>
            <b>{user.following?.length || 0}</b> Following
          </span>

          <span>
            <b>{user.followers?.length || 0}</b> Followers
          </span>
        </div>

        <div className="profile-tabs">
          {TABS.map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => changeTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="profile-tab-content">
          {tabLoading ? (
            <div className="empty-posts">
              <p>Loading {activeTab.toLowerCase()}...</p>
            </div>
          ) : tabError ? (
            <div className="empty-posts">
              <h3>Couldn't load {activeTab.toLowerCase()}</h3>
              <p>{tabError}</p>
            </div>
          ) : tabPosts.length > 0 ? (
            tabPosts.map((post) => (
              <Post
                key={post.id}
                post={post}
                currentUser={currentUser}
                bookmarks={bookmarks}
                setBookmarks={setBookmarks}
                setPosts={(updater) => {
                  setTabPosts(updater);
                  setPosts(updater);
                }}
              />
            ))
          ) : (
            <div className="empty-posts">
              <h3>Nothing to show yet</h3>
              <p>
                {activeTab === "Posts"
                  ? `${user.name} hasn't posted yet.`
                  : activeTab === "Replies"
                    ? `${user.name} hasn't replied yet.`
                    : `${user.name} hasn't liked any posts yet.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default UserProfile;
