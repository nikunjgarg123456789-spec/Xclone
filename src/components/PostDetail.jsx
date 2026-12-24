import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";

import Post from "./Post";
import { apiRequest, formatPost, sameId } from "../utils/posts";

// The thread is loaded from the API, so any post can be opened: from the
// feed, search, notifications, a profile or a shared link.
function PostThread({ id, currentUser, bookmarks, setBookmarks, setPosts }) {
  const navigate = useNavigate();
  const viewRecordedRef = useRef(null);

  // items[0] is the main post, the rest are its replies in conversation order.
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [aiReplyError, setAiReplyError] = useState("");

  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        // Count the view first so the loaded post already includes it.
        if (viewRecordedRef.current !== id) {
          viewRecordedRef.current = id;

          try {
            const view = await apiRequest(`/posts/${id}/view`, {
              method: "POST",
            });

            setPosts((list) =>
              list.map((item) =>
                sameId(item.targetId, view.targetId)
                  ? { ...item, views: view.views }
                  : item,
              ),
            );
          } catch (viewError) {
            console.error("View count error:", viewError);
          }
        }

        const data = await apiRequest(`/posts/${id}`);

        if (!active) return;

        setItems([
          formatPost(data.post),
          ...(data.replies || []).map((reply) => ({
            ...formatPost(reply),
            depth: Number(reply.depth) || 0,
          })),
        ]);

        setError("");
      } catch (loadError) {
        if (active) {
          console.error("Fetch thread error:", loadError);
          setError(loadError.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [id, reloadKey, setPosts]);

  // A change made in the thread is also applied to the home feed.
  const updateThread = (updater) => {
    setItems(updater);
    setPosts(updater);
  };

  const main = items[0];

  const submitReply = async () => {
    if (!main || !replyText.trim() || sending || !currentUser) return;

    setSending(true);
    setAiReplyError("");

    try {
      const data = await apiRequest(`/posts/${main.targetId}/reply`, {
        method: "POST",
        userId: currentUser._id,
        body: { text: replyText.trim() },
      });

      setReplyText("");
      setAiReplyError(data.aiReplyError || "");

      const added = data.aiReply ? 2 : 1;

      setPosts((list) =>
        list.map((item) =>
          sameId(item.targetId, main.targetId)
            ? { ...item, replies: (Number(item.replies) || 0) + added }
            : item,
        ),
      );

      reload();
    } catch (replyError) {
      console.error("Reply error:", replyError);
      alert(replyError.message);
    } finally {
      setSending(false);
    }
  };

  const header = (
    <div className="detail-header">
      <button onClick={() => navigate(-1)} aria-label="Back">
        <ArrowLeft size={20} />
      </button>
      <h2>Post</h2>
    </div>
  );

  if (loading) {
    return (
      <div className="post-detail">
        {header}
        <p className="empty-replies">Loading thread...</p>
      </div>
    );
  }

  if (error || !main) {
    return (
      <div className="post-detail">
        {header}
        <h3 className="empty-replies">
          {error ? error : "This post is no longer available."}
        </h3>
      </div>
    );
  }

  return (
    <div className="post-detail">
      {header}

      <div className="detail-main-post">
        <Post
          key={main.id}
          post={main}
          currentUser={currentUser}
          bookmarks={bookmarks}
          setBookmarks={setBookmarks}
          setPosts={updateThread}
          insertReposts={false}
          onReplied={reload}
        />
      </div>

      <div className="detail-reply-box">
        <MessageCircle size={20} />

        <input
          placeholder={
            currentUser ? "Post your reply" : "Log in to reply to this post"
          }
          value={replyText}
          maxLength={280}
          disabled={!currentUser}
          onChange={(event) => setReplyText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submitReply();
          }}
        />

        <button
          onClick={submitReply}
          disabled={!replyText.trim() || !currentUser || sending}
        >
          {sending ? "..." : "Reply"}
        </button>
      </div>

      {aiReplyError && <p className="grok-error">{aiReplyError}</p>}

      <div className="detail-replies">
        {items.slice(1).map((reply) => (
          <div
            className="thread-reply"
            key={reply.id}
            style={{ marginLeft: `${Math.min(reply.depth, 4) * 18}px` }}
          >
            <Post
              post={reply}
              currentUser={currentUser}
              bookmarks={bookmarks}
              setBookmarks={setBookmarks}
              setPosts={updateThread}
              insertReposts={false}
              onReplied={reload}
            />
          </div>
        ))}

        {items.length === 1 && (
          <p className="empty-replies">No replies yet.</p>
        )}
      </div>
    </div>
  );
}

// Remounts the thread when the URL changes, so state never leaks between posts.
function PostDetail({
  currentUser,
  bookmarks = [],
  setBookmarks = () => {},
  setPosts = () => {},
}) {
  const { id } = useParams();

  return (
    <PostThread
      key={id}
      id={id}
      currentUser={currentUser}
      bookmarks={bookmarks}
      setBookmarks={setBookmarks}
      setPosts={setPosts}
    />
  );
}

export default PostDetail;
