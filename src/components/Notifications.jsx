import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Heart,
  UserPlus,
  MessageCircle,
  Repeat2,
  Sparkles,
} from "lucide-react";

import { API_URL, formatPostTime, getInitials } from "../utils/posts";

const TABS = ["All", "Likes", "Follows", "Replies", "Reposts", "AI"];

const TYPE_MAP = {
  Likes: ["like"],
  Follows: ["follow"],
  Replies: ["reply"],
  Reposts: ["repost"],
  AI: ["ai_reply"],
};

const MESSAGES = {
  like: "liked your post",
  follow: "followed you",
  reply: "replied to your post",
  repost: "reposted your post",
  ai_reply: "replied to you in a thread",
};

function getIcon(type) {
  if (type === "like") return <Heart size={20} color="#f91880" />;
  if (type === "follow") return <UserPlus size={20} color="#1d9bf0" />;
  if (type === "repost") return <Repeat2 size={20} color="#00ba7c" />;
  if (type === "ai_reply") return <Sparkles size={20} color="#7856ff" />;

  return <MessageCircle size={20} color="#1d9bf0" />;
}

function Notifications({ currentUser }) {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("All");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentUserId = currentUser?._id;

  useEffect(() => {
    if (!currentUserId) return;

    const controller = new AbortController();

    const fetchNotifications = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_URL}/notifications`, {
          headers: {
            "x-user-id": currentUserId,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Could not fetch notifications");
        }

        const data = await response.json();

        setNotifications(Array.isArray(data) ? data : data.notifications || []);
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;

        console.error("Notification error:", fetchError);
        setError(fetchError.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchNotifications();

    return () => controller.abort();
  }, [currentUserId]);

  const filteredNotifications =
    activeTab === "All"
      ? notifications
      : notifications.filter((notification) =>
          TYPE_MAP[activeTab].includes(notification.type),
        );

  // Open the thread connected to a notification, or the sender's profile.
  const openNotification = (notification) => {
    const postId = notification.post?._id;

    if (postId) {
      navigate(`/post/${postId}`);
    } else if (notification.sender?.handle) {
      navigate(`/user/${encodeURIComponent(notification.sender.handle)}`);
    }
  };

  return (
    <div className="notifications-page">
      <h2>Notifications</h2>

      <div className="notification-tabs">
        {TABS.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {!currentUser && (
        <p className="no-notifications">Log in to see your notifications.</p>
      )}

      {currentUser && loading && (
        <p className="no-notifications">Loading notifications...</p>
      )}

      {currentUser && !loading && error && (
        <p className="error-message no-notifications">{error}</p>
      )}

      {currentUser &&
        !loading &&
        !error &&
        filteredNotifications.map((notification) => {
          const sender = notification.sender || {};

          return (
            <div
              className="notification-item"
              key={notification._id}
              role="button"
              tabIndex={0}
              onClick={() => openNotification(notification)}
              onKeyDown={(event) => {
                if (event.key === "Enter") openNotification(notification);
              }}
            >
              <div className="notification-icon">
                {getIcon(notification.type)}
              </div>

              <div className="notification-content">
                <div className="avatar">{getInitials(sender.name)}</div>

                <p>
                  <strong>{sender.name || "Unknown User"}</strong>{" "}
                  <span>
                    {MESSAGES[notification.type] || "interacted with you"}
                  </span>
                  <small> · {formatPostTime(notification.createdAt)}</small>
                </p>

                <small>{sender.handle || ""}</small>

                {notification.post?.text && (
                  <p className="notification-post-text">
                    {notification.post.text}
                  </p>
                )}
              </div>
            </div>
          );
        })}

      {currentUser &&
        !loading &&
        !error &&
        filteredNotifications.length === 0 && (
          <p className="no-notifications">No notifications yet.</p>
        )}
    </div>
  );
}

export default Notifications;
