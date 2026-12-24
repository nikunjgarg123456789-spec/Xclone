import { useState, useEffect, useMemo, useRef } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Sidebar from "./components/Sidebar";
import Feed from "./components/Feed";
import RightSidebar from "./components/RightSidebar";
import Profile from "./components/Profile";
import UserProfile from "./components/UserProfile";
import Explore from "./components/Explore";
import Notifications from "./components/Notifications";
import Bookmarks from "./components/Bookmarks";
import Auth from "./components/Auth";
import Onboarding from "./components/Onboarding";
import PostDetail from "./components/PostDetail";
import Grok from "./components/Grok";

import {
  API_URL,
  formatPost,
  sameId,
  toBookmarkItem,
  uniqueByTarget,
} from "./utils/posts";

import "./App.css";
import "./styles/posts.css";

// Convert MongoDB posts into the format used by frontend components.
const formatPosts = (data) => data.map(formatPost);

function App() {
  const [currentUser, setCurrentUser] = useState(null);

  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem("xcloneUserId")),
  );

  const location = useLocation();
  const navigate = useNavigate();

  const [posts, setPosts] = useState([]);

  // Latest "For you" feed returned by the background check.
  const [latestFeed, setLatestFeed] = useState([]);

  const [bookmarks, setBookmarks] = useState([]);

  // Posts that exist on the server but are not shown yet ("Show N new posts").
  // Only posts newer than the newest visible post count, so posts that the
  // user deleted or un-reposted are never offered again.
  const pendingPosts = useMemo(() => {
    const knownIds = new Set(posts.map((post) => String(post.id)));

    const newestTime = posts.reduce(
      (newest, post) =>
        Math.max(newest, new Date(post.createdAt || 0).getTime() || 0),
      0,
    );

    return latestFeed.filter(
      (post) =>
        !knownIds.has(String(post.id)) &&
        (new Date(post.createdAt || 0).getTime() || 0) > newestTime,
    );
  }, [posts, latestFeed]);

  const showNewPosts = () => {
    setPosts((previousPosts) => {
      const knownIds = new Set(previousPosts.map((post) => String(post.id)));

      return [
        ...pendingPosts.filter((post) => !knownIds.has(String(post.id))),
        ...previousPosts,
      ];
    });

    setLatestFeed([]);
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("xcloneUserId");

    setCurrentUser(null);
    setBookmarks([]);

    navigate("/auth", { replace: true });
  };

  // Create a post
  const handleCreatePost = async (postText) => {
    if (!postText.trim()) return false;

    if (!currentUser) {
      alert("Please log in before creating a post.");
      return false;
    }

    try {
      const response = await fetch(`${API_URL}/posts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser._id,
        },
        body: JSON.stringify({
          text: postText.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create post");
      }

      // A tagged AI (@grok, @gemini, ...) answers inside the new thread.
      if (data.aiReplyError) {
        alert(data.aiReplyError);
      }

      const newPost = {
        ...formatPost(data.post),
        replies: data.aiReply ? 1 : 0,
      };

      setPosts((previousPosts) => [newPost, ...previousPosts]);

      return true;
    } catch (error) {
      console.error("Error creating post:", error);
      alert(error.message);
      return false;
    }
  };

  // Get the logged-in user: on first load, and again after leaving the login
  // or onboarding screens (the account has changed there).
  const previousPathRef = useRef(location.pathname);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    previousPathRef.current = location.pathname;

    const userId = localStorage.getItem("xcloneUserId");

    if (!userId) {
      return;
    }

    const cameFromAuthScreen = ["/auth", "/onboarding"].includes(previousPath);

    if (currentUser && sameId(currentUser._id, userId) && !cameFromAuthScreen) {
      return;
    }

    fetch(`${API_URL}/auth/me`, {
      headers: {
        "x-user-id": userId,
      },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not fetch user");
        }

        return response.json();
      })
      .then((data) => {
        setCurrentUser(data.user);
      })
      .catch((error) => {
        console.error("Authentication error:", error);

        localStorage.removeItem("xcloneUserId");
        setCurrentUser(null);
        setBookmarks([]);
      })
      .finally(() => {
        setAuthLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Fetch bookmarks once per logged-in user
  const currentUserId = currentUser?._id;

  useEffect(() => {
    if (!currentUserId) return;

    let isActive = true;

    const fetchBookmarks = async () => {
      try {
        const response = await fetch(`${API_URL}/posts/bookmarks`, {
          headers: {
            "x-user-id": currentUserId,
          },
        });

        if (!response.ok) {
          throw new Error("Could not fetch bookmarks");
        }

        const data = await response.json();

        // Bookmarks belong to the original post. Older data may contain a
        // bookmarked repost copy, which is shown as its original.
        const formattedBookmarks = uniqueByTarget(
          formatPosts(data).map(toBookmarkItem),
        );

        if (isActive) {
          setBookmarks(formattedBookmarks);
        }
      } catch (error) {
        console.error("Error fetching bookmarks:", error);
      }
    };

    fetchBookmarks();

    return () => {
      isActive = false;
    };
  }, [currentUserId]);

  // Reusable function to fetch fresh posts from MongoDB.
  const refreshPosts = async () => {
    const response = await fetch(`${API_URL}/posts`);

    if (!response.ok) {
      throw new Error("Could not refresh posts");
    }

    const data = await response.json();

    const formattedPosts = formatPosts(data);

    setPosts(formattedPosts);

    return formattedPosts;
  };

  // Initial posts loading
  useEffect(() => {
    let isActive = true;

    const loadInitialPosts = async () => {
      try {
        const response = await fetch(`${API_URL}/posts`);

        if (!response.ok) {
          throw new Error("Could not fetch posts");
        }

        const data = await response.json();

        if (isActive) {
          setPosts(formatPosts(data));
        }
      } catch (error) {
        console.error("Error fetching posts:", error);
      }
    };

    loadInitialPosts();

    return () => {
      isActive = false;
    };
  }, []);

  // Check for new posts every 30 seconds without disturbing the feed.
  useEffect(() => {
    let isActive = true;

    const checkForNewPosts = async () => {
      try {
        const response = await fetch(`${API_URL}/posts/feed?tab=foryou`);

        if (!response.ok) return;

        const data = await response.json();

        if (isActive) {
          setLatestFeed(formatPosts(data.posts || []));
        }
      } catch (error) {
        console.error("New post check failed:", error);
      }
    };

    const intervalId = setInterval(checkForNewPosts, 30000);

    return () => {
      isActive = false;
      clearInterval(intervalId);
    };
  }, []);

  // Authentication screens
  if (location.pathname === "/auth") {
    return <Auth />;
  }

  if (location.pathname === "/onboarding") {
    return <Onboarding />;
  }

  if (authLoading) {
    return <div className="loading-screen">Loading...</div>;
  }

  // Visitors without an account are sent to the login screen.
  if (!currentUser && !localStorage.getItem("xcloneUserId")) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="app">
      <Sidebar
        handleCreatePost={handleCreatePost}
        currentUser={currentUser}
        handleLogout={handleLogout}
      />

      <Routes>
        <Route
          path="/"
          element={
            <Feed
              posts={posts}
              setPosts={setPosts}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              currentUser={currentUser}
              handleCreatePost={handleCreatePost}
              onRefresh={refreshPosts}
              newPostCount={pendingPosts.length}
              onShowNewPosts={showNewPosts}
            />
          }
        />

        <Route
          path="/profile"
          element={
            <Profile
              setPosts={setPosts}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              currentUser={currentUser}
              setCurrentUser={setCurrentUser}
            />
          }
        />

        <Route
          path="/user/:handle"
          element={
            <UserProfile
              currentUser={currentUser}
              setCurrentUser={setCurrentUser}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              setPosts={setPosts}
            />
          }
        />

        <Route path="/explore" element={<Explore posts={posts} />} />

        <Route
          path="/notifications"
          element={<Notifications currentUser={currentUser} />}
        />

        <Route path="/grok" element={<Grok />} />

        <Route
          path="/bookmarks"
          element={
            <Bookmarks
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              currentUser={currentUser}
              setPosts={setPosts}
            />
          }
        />

        <Route
          path="/post/:id"
          element={
            <PostDetail
              setPosts={setPosts}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              currentUser={currentUser}
            />
          }
        />
      </Routes>

      <RightSidebar posts={posts} />
    </div>
  );
}

export default App;
