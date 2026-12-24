import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MessageCircle,
  Repeat2,
  Heart,
  Bookmark,
  Share,
  Trash2,
  Eye,
  BadgeCheck,
  Pencil,
} from "lucide-react";

import PostText from "./PostText";
import MarkdownContent from "./MarkdownContent";
import usePostActions from "../hooks/usePostActions";
import { AI_HANDLES, formatPostTime, getInitials, sameId } from "../utils/posts";

const PROVIDER_NAMES = {
  gemini: "Gemini",
  groq: "Groq",
  openrouter: "OpenRouter",
};

function Post({
  post,
  currentUser,
  bookmarks = [],
  setBookmarks = () => {},
  setPosts = () => {},
  insertReposts = true,
  onReplied,
}) {
  const navigate = useNavigate();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(post.text);
  const [copied, setCopied] = useState(false);

  const actions = usePostActions({
    post,
    currentUser,
    bookmarks,
    setBookmarks,
    setPosts,
    insertReposts,
  });

  const { liked, reposted, bookmarked, isOwnContent } = actions;

  const isAIAccount = AI_HANDLES.includes((post.username || "").toLowerCase());

  // Only the author of an original, human-written post can edit or delete it.
  // A repost is removed by pressing the repost button again.
  const canManage = isOwnContent && !post.isRepost && !post.isAIReply;

  const openThread = () => navigate(`/post/${post.targetId}`);

  const submitReply = async () => {
    if (!replyText.trim() || sendingReply) return;

    setSendingReply(true);

    const data = await actions.sendReply(replyText);

    setSendingReply(false);

    if (data) {
      setReplyText("");
      setReplyOpen(false);

      if (onReplied) onReplied(data);
    }
  };

  const [savingEdit, setSavingEdit] = useState(false);

  // Escape closes the delete dialog.
  useEffect(() => {
    if (!showDeleteConfirm) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape" && !actions.deleting) {
        setShowDeleteConfirm(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showDeleteConfirm, actions.deleting]);

  const cancelEdit = () => {
    setEditText(post.text);
    setIsEditing(false);
  };

  const saveEdit = async () => {
    if (savingEdit || !editText.trim() || editText.trim() === post.text) {
      return;
    }

    setSavingEdit(true);

    const saved = await actions.handleUpdate(editText);

    setSavingEdit(false);

    if (saved) {
      setIsEditing(false);
    }
  };

  const confirmDelete = async () => {
    if (await actions.handleDelete()) {
      setShowDeleteConfirm(false);
    }
  };

  const copyLink = async () => {
    const link = `${window.location.origin}/post/${post.targetId}`;

    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link:", link);
    }
  };

  return (
    <div className="post-wrapper">
      {post.isRepost && (
        <div className="repost-banner">
          <Repeat2 size={15} />
          <span>
            {sameId(post.reposterId, currentUser?._id)
              ? "You reposted"
              : `${post.reposterName} reposted`}
          </span>
        </div>
      )}

      <div className={`post ${post.isAIReply ? "ai-reply-post" : ""}`}>
        <div
          className={`avatar post-avatar ${isAIAccount ? "ai-avatar" : ""}`}
          onClick={() =>
            navigate(`/user/${encodeURIComponent(post.username)}`)
          }
        >
          {getInitials(post.name)}
        </div>

        <div className="post-content">
          <div className="post-user">
            <strong
              onClick={() =>
                navigate(`/user/${encodeURIComponent(post.username)}`)
              }
            >
              {post.name}
            </strong>

            {isAIAccount && (
              <BadgeCheck
                size={16}
                className="verified-badge"
                title="AI account"
              />
            )}

            <span>
              {post.username} · {formatPostTime(post.createdAt || post.time)}
            </span>
          </div>

          {post.isAIReply && (
            <div className="ai-reply-label">
              <strong>
                {post.aiMode === "auto"
                  ? "✦ Grok Auto-Routed"
                  : "✦ Direct AI Reply"}
              </strong>

              <span>
                {PROVIDER_NAMES[post.aiProvider] || post.aiProvider}
                {post.aiModel ? ` · ${post.aiModel}` : ""}
              </span>

              {post.aiTaskType && <span>Task: {post.aiTaskType}</span>}

              {post.aiFallbackUsed && <span>Fallback used</span>}
            </div>
          )}

          {isEditing ? (
            <div className="edit-box">
              <textarea
                value={editText}
                maxLength={280}
                autoFocus
                aria-label="Edit your post"
                onChange={(event) => setEditText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") cancelEdit();

                  if (
                    event.key === "Enter" &&
                    (event.ctrlKey || event.metaKey)
                  ) {
                    saveEdit();
                  }
                }}
              />

              <div className="edit-box-footer">
                <span
                  className={`edit-counter ${
                    editText.length >= 260 ? "near-limit" : ""
                  }`}
                >
                  {editText.length}/280
                </span>

                <div className="edit-box-actions">
                  <button
                    type="button"
                    className="edit-cancel-button"
                    onClick={cancelEdit}
                    disabled={savingEdit}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="edit-save-button"
                    onClick={saveEdit}
                    disabled={
                      !editText.trim() ||
                      editText.trim() === post.text ||
                      savingEdit
                    }
                  >
                    {savingEdit ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="post-text" onClick={openThread}>
              {post.isAIReply ? (
                <MarkdownContent>{post.text}</MarkdownContent>
              ) : (
                <p className="clickable-post-text">
                  <PostText text={post.text} />
                </p>
              )}
            </div>
          )}

          <div className="post-actions">
            <button
              className="action-btn reply-btn"
              onClick={() => setReplyOpen(!replyOpen)}
              title="Reply"
            >
              <MessageCircle size={18} />
              <span>{post.replies}</span>
            </button>

            <button
              className={`action-btn repost-btn ${reposted ? "reposted" : ""}`}
              onClick={actions.handleRepost}
              disabled={!currentUser || actions.reposting}
              title={reposted ? "Undo repost" : "Repost"}
            >
              <Repeat2 size={18} />
              <span>{post.reposts}</span>
            </button>

            <button
              className={`action-btn like-btn ${liked ? "liked" : ""}`}
              onClick={actions.handleLike}
              disabled={!currentUser || actions.liking}
              title={liked ? "Unlike" : "Like"}
            >
              <Heart size={18} fill={liked ? "currentColor" : "none"} />
              <span>{post.likes}</span>
            </button>

            <button
              className={`action-btn bookmark-btn ${
                bookmarked ? "bookmarked" : ""
              }`}
              onClick={actions.toggleBookmark}
              disabled={!currentUser || actions.bookmarking}
              title={bookmarked ? "Remove bookmark" : "Bookmark"}
            >
              <Bookmark
                size={18}
                fill={bookmarked ? "currentColor" : "none"}
              />
            </button>

            <button
              className="action-btn share-btn"
              onClick={copyLink}
              title="Copy link"
            >
              <Share size={18} />
              {copied && <span>Copied</span>}
            </button>

            {canManage && (
              <button
                className="action-btn edit-action-btn"
                onClick={() => {
                  setEditText(post.text);
                  setIsEditing(true);
                }}
                title="Edit post"
                aria-label="Edit post"
              >
                <Pencil size={16} />
                <span className="btn-label">Edit</span>
              </button>
            )}

            {canManage && (
              <button
                className="action-btn delete-action-btn"
                onClick={() => setShowDeleteConfirm(true)}
                title="Delete post"
                aria-label="Delete post"
              >
                <Trash2 size={17} />
              </button>
            )}

            <div className="action-btn post-view-count" title="Views">
              <Eye size={18} />
              <span>{post.views}</span>
            </div>
          </div>

          {replyOpen && (
            <div className="reply-box">
              <input
                type="text"
                placeholder="Post your reply"
                value={replyText}
                maxLength={280}
                onChange={(event) => setReplyText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") submitReply();
                }}
              />

              <button
                disabled={!replyText.trim() || !currentUser || sendingReply}
                onClick={submitReply}
              >
                {sendingReply ? "..." : "Reply"}
              </button>
            </div>
          )}
        </div>

        {showDeleteConfirm && (
          <div
            className="modal-overlay delete-overlay"
            onClick={() => !actions.deleting && setShowDeleteConfirm(false)}
          >
            <div
              className="delete-confirm-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="delete-modal-icon">
                <Trash2 size={25} />
              </div>

              <h2 id="delete-title">Delete post?</h2>

              <p>
                This will delete your post and its related replies and
                reposts. This action cannot be undone.
              </p>

              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="delete-cancel-button"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={actions.deleting}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="delete-confirm-button"
                  onClick={confirmDelete}
                  disabled={actions.deleting}
                >
                  {actions.deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Post;
