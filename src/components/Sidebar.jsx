import { useEffect, useState } from "react";
import {
  House,
  Search,
  Bell,
  Bookmark,
  UserRound,
  Orbit,
  LogIn,
  LogOut,
  CircleHelp,
  Info,
  MoreHorizontal,
  X,
  Send,
} from "lucide-react";
import { NavLink } from "react-router-dom";

function Sidebar({ handleCreatePost, currentUser, handleLogout }) {
  const [showMore, setShowMore] = useState(false);
  const [morePanel, setMorePanel] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [postText, setPostText] = useState("");
  const [posting, setPosting] = useState(false);

  const getNavClass = ({ isActive }) =>
    `sidebar-link ${isActive ? "active" : ""}`;

  const getMobileNavClass = ({ isActive }) =>
    `mobile-nav-link ${isActive ? "active" : ""}`;

  const openComposer = () => {
    if (!currentUser) {
      alert("Please log in before creating a post.");
      return;
    }

    setPostText("");
    setShowComposer(true);
  };

  const submitPost = async (event) => {
    event.preventDefault();

    if (!postText.trim() || posting) return;

    setPosting(true);

    try {
      const success = await handleCreatePost(postText);

      if (success) {
        setPostText("");
        setShowComposer(false);
      }
    } finally {
      setPosting(false);
    }
  };

  const confirmLogout = () => {
    setShowLogoutConfirm(false);
    handleLogout();
  };

  // Escape closes whichever dialog is open.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;

      setShowLogoutConfirm(false);
      setMorePanel("");
      setShowMore(false);

      if (!posting) setShowComposer(false);
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [posting]);

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="sidebar">
        <NavLink to="/" className="sidebar-logo" aria-label="XClone Home">
          <h1 className="logo">𝕏</h1>
        </NavLink>

        <nav className="nav-menu" aria-label="Main navigation">
          <NavLink to="/" end className={getNavClass}>
            <div className="nav-item">
              <House size={23} />
              <span>Home</span>
            </div>
          </NavLink>

          <NavLink to="/explore" className={getNavClass}>
            <div className="nav-item">
              <Search size={23} />
              <span>Explore</span>
            </div>
          </NavLink>

          <NavLink to="/notifications" className={getNavClass}>
            <div className="nav-item">
              <Bell size={23} />
              <span>Notifications</span>
            </div>
          </NavLink>

          <NavLink to="/grok" className={getNavClass}>
            <div className="nav-item">
              <Orbit size={23} />
              <span>Grok</span>
            </div>
          </NavLink>

          <NavLink to="/bookmarks" className={getNavClass}>
            <div className="nav-item">
              <Bookmark size={23} />
              <span>Bookmarks</span>
            </div>
          </NavLink>

          <NavLink to="/profile" className={getNavClass}>
            <div className="nav-item">
              <UserRound size={23} />
              <span>Profile</span>
            </div>
          </NavLink>

          {currentUser ? (
            <button
              type="button"
              className="nav-item sidebar-logout"
              onClick={() => setShowLogoutConfirm(true)}
            >
              <LogOut size={23} />
              <span>Log out</span>
            </button>
          ) : (
            <NavLink to="/auth" className={getNavClass}>
              <div className="nav-item">
                <LogIn size={23} />
                <span>Login / Signup</span>
              </div>
            </NavLink>
          )}

          <div className="more-container">
            <button
              type="button"
              className={`nav-item more-trigger ${showMore ? "more-open" : ""}`}
              onClick={() => setShowMore((previous) => !previous)}
              aria-expanded={showMore}
            >
              <MoreHorizontal size={23} />
              <span>More</span>
            </button>

            {showMore && (
              <div className="more-dropdown">
                <NavLink
                  to="/profile"
                  className="more-option"
                  onClick={() => setShowMore(false)}
                >
                  <UserRound size={19} />
                  <span>Your Profile</span>
                </NavLink>

                <NavLink
                  to="/bookmarks"
                  className="more-option"
                  onClick={() => setShowMore(false)}
                >
                  <Bookmark size={19} />
                  <span>Saved Bookmarks</span>
                </NavLink>

                <button
                  type="button"
                  className="more-option"
                  onClick={() => {
                    setMorePanel("help");
                    setShowMore(false);
                  }}
                >
                  <CircleHelp size={19} />
                  <span>Help & Tips</span>
                </button>

                <button
                  type="button"
                  className="more-option"
                  onClick={() => {
                    setMorePanel("about");
                    setShowMore(false);
                  }}
                >
                  <Info size={19} />
                  <span>About XClone</span>
                </button>
              </div>
            )}
          </div>
        </nav>

        <button
          type="button"
          className="post-button sidebar-post-button"
          onClick={openComposer}
          disabled={!currentUser}
        >
          Post
        </button>

        <NavLink to="/profile" className="user-pill sidebar-link">
          <div className="avatar">
            {currentUser?.name?.charAt(0).toUpperCase() || "G"}
          </div>

          <div className="user-info">
            <strong>{currentUser?.name || "Guest"}</strong>
            <span>{currentUser?.handle || "Not logged in"}</span>
          </div>

          <MoreHorizontal size={20} />
        </NavLink>
      </aside>

      {/* HELP / ABOUT MODAL */}
      {morePanel && (
        <div className="modal-overlay" onClick={() => setMorePanel("")}>
          <div
            className="more-info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="more-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="more-modal-close"
              onClick={() => setMorePanel("")}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            {morePanel === "about" ? (
              <>
                <div className="more-modal-logo">𝕏</div>
                <h2 id="more-modal-title">About XClone</h2>
                <p>
                  XClone is a social media application built with React,
                  Node.js, Express and MongoDB.
                </p>
                <p>
                  Share your thoughts, connect with people and explore
                  AI-powered conversations.
                </p>
                <span className="more-version">Version 1.0.0</span>
              </>
            ) : (
              <>
                <h2 id="more-modal-title">Help & Tips</h2>

                <div className="help-tip">
                  <strong>Creating posts</strong>
                  <p>Share text posts with a maximum of 280 characters.</p>
                </div>

                <div className="help-tip">
                  <strong>Mentions and hashtags</strong>
                  <p>
                    Use @username to mention someone and #topic for hashtags.
                  </p>
                </div>

                <div className="help-tip">
                  <strong>AI Assistant</strong>
                  <p>
                    Visit Grok to chat with AI and explore automatic provider
                    routing.
                  </p>
                </div>

                <div className="help-tip">
                  <strong>Bookmarks</strong>
                  <p>Save posts to find them later.</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* POST COMPOSER MODAL */}
      {showComposer && (
        <div
          className="modal-overlay composer-overlay"
          onClick={() => !posting && setShowComposer(false)}
        >
          <form
            className="sidebar-composer-modal"
            onSubmit={submitPost}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="composer-modal-header">
              <button
                type="button"
                className="composer-close"
                onClick={() => setShowComposer(false)}
                disabled={posting}
                aria-label="Close composer"
              >
                <X size={21} />
              </button>
              <span>New post</span>
              <span />
            </div>

            <div className="composer-modal-body">
              <div className="composer-avatar">
                {currentUser?.name?.charAt(0).toUpperCase() || "U"}
              </div>

              <textarea
                className="sidebar-composer-input"
                placeholder="What's happening?"
                value={postText}
                onChange={(event) => setPostText(event.target.value)}
                maxLength={280}
                autoFocus
                required
              />
            </div>

            <div className="composer-modal-footer">
              <span className={postText.length >= 260 ? "counter-warning" : ""}>
                {postText.length}/280
              </span>

              <button
                type="submit"
                className="composer-submit-button"
                disabled={!postText.trim() || posting}
              >
                <Send size={16} />
                {posting ? "Posting..." : "Post"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LOGOUT CONFIRMATION */}
      {showLogoutConfirm && (
        <div
          className="modal-overlay logout-overlay"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className="logout-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            aria-describedby="logout-description"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="logout-icon">
              <LogOut size={25} />
            </div>

            <h2 id="logout-title">Log out of XClone?</h2>
            <p id="logout-description">
              You can log back in anytime. Your posts and saved data will remain
              in your account.
            </p>

            <div className="logout-modal-actions">
              <button
                type="button"
                className="logout-cancel-button"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="logout-confirm-button"
                onClick={confirmLogout}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink
          to="/"
          end
          className={getMobileNavClass}
          aria-label="Home"
          title="Home"
        >
          <House size={23} />
        </NavLink>

        <NavLink
          to="/explore"
          className={getMobileNavClass}
          aria-label="Explore"
          title="Explore"
        >
          <Search size={23} />
        </NavLink>

        <NavLink
          to="/notifications"
          className={getMobileNavClass}
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={23} />
        </NavLink>

        <NavLink
          to="/grok"
          className={getMobileNavClass}
          aria-label="Grok"
          title="Grok"
        >
          <Orbit size={23} />
        </NavLink>

        <NavLink
          to="/bookmarks"
          className={getMobileNavClass}
          aria-label="Bookmarks"
          title="Bookmarks"
        >
          <Bookmark size={23} />
        </NavLink>

        <NavLink
          to="/profile"
          className={getMobileNavClass}
          aria-label="Profile"
          title="Profile"
        >
          <UserRound size={23} />
        </NavLink>

        {currentUser ? (
          <button
            type="button"
            className="mobile-nav-link mobile-account-action"
            onClick={() => setShowLogoutConfirm(true)}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={23} />
          </button>
        ) : (
          <NavLink
            to="/auth"
            className={getMobileNavClass}
            aria-label="Login or Signup"
            title="Login or Signup"
          >
            <LogIn size={23} />
          </NavLink>
        )}
      </nav>
    </>
  );
}

export default Sidebar;
