import { useEffect, useState } from "react";
import { CalendarDays, BadgeCheck } from "lucide-react";
import Post from "./Post";
import {
  AI_HANDLES,
  API_URL,
  formatPost,
  getInitials,
  sameId,
} from "../utils/posts";

const TAB_ENDPOINTS = {
  Posts: "posts",
  Replies: "replies",
  Likes: "likes",
};

function Profile({
  setPosts = () => {},
  bookmarks = [],
  setBookmarks = () => {},
  currentUser,
  setCurrentUser,
}) {
  const [activeTab, setActiveTab] = useState("Posts");
  const [tabPosts, setTabPosts] = useState([]);
  const [tabLoading, setTabLoading] = useState(true);
  const [tabError, setTabError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editForm, setEditForm] = useState({
    name: currentUser?.name || "",
    bio: currentUser?.bio || "",
  });

  const isAIAccount = AI_HANDLES.includes(
    (currentUser?.handle || "").toLowerCase(),
  );

  const currentUserId = currentUser?._id;

  // Every tab is loaded from MongoDB, so posts, reposts, replies and likes
  // always match the database.
  useEffect(() => {
    const endpoint = TAB_ENDPOINTS[activeTab];

    if (!currentUserId || !endpoint) {
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/posts/user/${currentUserId}/${endpoint}`, {
      headers: {
        "x-user-id": currentUserId,
      },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || `Could not load ${endpoint}`);
        }

        return data;
      })
      .then((data) => {
        setTabPosts(data.map(formatPost));
        setTabError("");
      })
      .catch((fetchError) => {
        if (fetchError.name !== "AbortError") {
          console.error(`Profile ${endpoint} error:`, fetchError);
          setTabError(fetchError.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setTabLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeTab, currentUserId, reloadKey]);

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;

    setTabPosts([]);
    setTabError("");
    setTabLoading(tab in TAB_ENDPOINTS);
    setActiveTab(tab);
  };

  const retryTab = () => {
    setTabError("");
    setTabLoading(true);
    setReloadKey((key) => key + 1);
  };

  // A change made on this page is applied to the profile list and to the
  // home feed, so both always agree.
  const updateBothLists = (updater) => {
    setTabPosts(updater);
    setPosts(updater);
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;

    if (!editForm.name.trim()) {
      setError("Display name cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/users/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser._id,
        },
        body: JSON.stringify({
          name: editForm.name.trim(),
          bio: editForm.bio.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Profile update failed");
      }

      setCurrentUser((previousUser) => ({ ...previousUser, ...data.user }));

      const renameAuthor = (list) =>
        list.map((post) => {
          let updated = post;

          if (sameId(post.authorId, currentUser._id)) {
            updated = {
              ...updated,
              name: data.user.name,
              avatar: getInitials(data.user.name),
            };
          }

          if (sameId(post.reposterId, currentUser._id)) {
            updated = { ...updated, reposterName: data.user.name };
          }

          return updated;
        });

      setPosts(renameAuthor);
      setTabPosts(renameAuthor);

      setIsEditing(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  if (!currentUser) {
    return <p>Please log in to view your profile.</p>;
  }


  return (
    <div className="profile-page">
      <div className="profile-cover"></div>

      <div className="profile-info">
        <div className="profile-top">
          <div className="profile-avatar avatar profile-avatar-initials">
            {getInitials(currentUser.name)}
          </div>

          <button
            className="edit-profile-btn"
            onClick={() => {
              setEditForm({
                name: currentUser.name || "",
                bio: currentUser.bio || "",
              });
              setError("");
              setIsEditing(true);
            }}
          >
            Edit profile
          </button>
        </div>

        <h2 className="profile-display-name">
          {currentUser.name}

          {isAIAccount && (
            <BadgeCheck
              size={21}
              className="verified-badge"
              aria-label="AI account"
            />
          )}
        </h2>

        <p className="username">{currentUser.handle}</p>

        <p className="bio">{currentUser.bio || "No bio available"}</p>

        <div className="profile-details">
          <span>
            <CalendarDays size={16} />
            Joined{" "}
            {currentUser.createdAt
              ? new Date(currentUser.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "Recently"}
          </span>
        </div>

        <div className="follow-info">
          <span>
            <b>{currentUser.following?.length || 0}</b> Following
          </span>

          <span>
            <b>{currentUser.followers?.length || 0}</b> Followers
          </span>
        </div>

        <div className="profile-tabs">
          {["Posts", "Replies", "Media", "Likes"].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => handleTabChange(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="profile-tab-content">
          {activeTab === "Media" ? (
            <div className="empty-posts">
              <h3>No media posts</h3>
              <p>XClone currently supports text-only posts.</p>
            </div>
          ) : tabLoading ? (
            <div className="empty-posts">
              <p>Loading {activeTab.toLowerCase()}...</p>
            </div>
          ) : tabError ? (
            <div className="empty-posts">
              <h3>Couldn't load {activeTab.toLowerCase()}</h3>
              <p>{tabError}</p>
              <button className="edit-profile-btn" onClick={retryTab}>
                Try again
              </button>
            </div>
          ) : tabPosts.length > 0 ? (
            tabPosts.map((post) => (
              <Post
                key={post.id}
                post={post}
                currentUser={currentUser}
                bookmarks={bookmarks}
                setBookmarks={setBookmarks}
                setPosts={updateBothLists}
              />
            ))
          ) : (
            <div className="empty-posts">
              <h3>
                {activeTab === "Posts"
                  ? "You haven't posted yet"
                  : activeTab === "Replies"
                    ? "You haven't replied yet"
                    : "You haven't liked any posts yet"}
              </h3>

              <p>
                {activeTab === "Posts"
                  ? "Your posts will appear here."
                  : activeTab === "Replies"
                    ? "Your replies to conversations will appear here."
                    : "Posts you like will appear here."}
              </p>
            </div>
          )}
        </div>

        {isEditing && (
          <div
            className="modal-overlay"
            onClick={() => !saving && setIsEditing(false)}
          >
            <div
              className="edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-profile-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="modal-header">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  disabled={saving}
                >
                  ✕
                </button>

                <h2 id="edit-profile-title">Edit profile</h2>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>

              {error && <p className="error-message">{error}</p>}

              <input
                type="text"
                placeholder="Name"
                maxLength={50}
                value={editForm.name}
                onChange={(event) =>
                  setEditForm({
                    ...editForm,
                    name: event.target.value,
                  })
                }
              />

              <textarea
                placeholder="Bio"
                value={editForm.bio}
                maxLength={160}
                onChange={(event) =>
                  setEditForm({
                    ...editForm,
                    bio: event.target.value,
                  })
                }
              />

              <div className="profile-bio-counter">
                {editForm.bio.length}/160
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Profile;
