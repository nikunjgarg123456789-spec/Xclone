import { useState } from "react";

import {
  apiRequest,
  idOf,
  sameId,
  toBookmarkItem,
} from "../utils/posts";

// All actions of a post (like, repost, bookmark, reply, edit, delete).
//
// Every action is sent for `post.targetId`, the ORIGINAL post, so a repost
// and its original always show the same likes, bookmarks and counts.
// `setPosts` and `setBookmarks` receive updater functions and are applied to
// every item that points to the same original post.
function usePostActions({
  post,
  currentUser,
  bookmarks = [],
  setBookmarks = () => {},
  setPosts = () => {},
  insertReposts = true,
}) {
  const [liking, setLiking] = useState(false);
  const [reposting, setReposting] = useState(false);
  const [bookmarking, setBookmarking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const userId = currentUser?._id;
  const targetId = post.targetId;

  const liked =
    Boolean(userId) && (post.likedBy || []).some((id) => sameId(id, userId));

  const reposted =
    Boolean(userId) &&
    (post.repostedBy || []).some((id) => sameId(id, userId));

  const bookmarked = bookmarks.some((item) =>
    sameId(item.targetId, targetId),
  );

  const isOwnContent = Boolean(userId) && sameId(post.authorId, userId);

  // Applies new values to every copy of the original post.
  // `changes` is an object or a function (item) => object.
  const updateTarget = (changes) => {
    const apply = (list) =>
      list.map((item) =>
        sameId(item.targetId, targetId)
          ? {
              ...item,
              ...(typeof changes === "function" ? changes(item) : changes),
            }
          : item,
      );

    setPosts(apply);
    setBookmarks(apply);
  };

  const requireLogin = () => {
    if (userId) return true;

    alert("Please log in first.");
    return false;
  };

  const fail = (label, error) => {
    console.error(`${label} error:`, error);
    alert(error.message);
  };

  const handleLike = async () => {
    if (!requireLogin() || liking) return;

    setLiking(true);

    try {
      const data = await apiRequest(`/posts/${targetId}/like`, {
        method: "POST",
        userId,
        body: { action: liked ? "unlike" : "like" },
      });

      const likedBy = (data.post.likes || []).map(idOf);

      updateTarget({ likedBy, likes: likedBy.length });
    } catch (error) {
      fail("Like", error);
    } finally {
      setLiking(false);
    }
  };

  const handleRepost = async () => {
    if (!requireLogin() || reposting) return;

    if (isOwnContent) {
      alert("You cannot repost your own post.");
      return;
    }

    setReposting(true);

    try {
      const data = await apiRequest(`/posts/${targetId}/repost`, {
        method: "POST",
        userId,
        body: { action: reposted ? "unrepost" : "repost" },
      });

      const counts = {
        reposts: Number(data.repostCount) || 0,
        repostedBy: (data.repostedBy || []).map(idOf),
      };

      updateTarget(counts);

      if (reposted) {
        // Remove the repost item of this user from the list.
        setPosts((list) =>
          list.filter(
            (item) =>
              !(
                item.isRepost &&
                sameId(item.targetId, targetId) &&
                sameId(item.reposterId, userId)
              ),
          ),
        );
      } else if (insertReposts) {
        const createdAt = data.repost.createdAt;

        const repostItem = {
          ...post,
          ...counts,
          id: idOf(data.repost._id),
          isRepost: true,
          reposterId: userId,
          reposterName: currentUser.name,
          reposterHandle: currentUser.handle,
          itemAuthorId: userId,
          time: createdAt,
          createdAt,
        };

        setPosts((list) =>
          list.some((item) => sameId(item.id, repostItem.id))
            ? list
            : [repostItem, ...list],
        );
      }
    } catch (error) {
      fail("Repost", error);
    } finally {
      setReposting(false);
    }
  };

  const toggleBookmark = async () => {
    if (!requireLogin() || bookmarking) return;

    setBookmarking(true);

    try {
      await apiRequest(`/posts/${targetId}/bookmark`, {
        method: "POST",
        userId,
        body: { action: bookmarked ? "unbookmark" : "bookmark" },
      });

      if (bookmarked) {
        setBookmarks((list) =>
          list.filter((item) => !sameId(item.targetId, targetId)),
        );
      } else {
        setBookmarks((list) =>
          list.some((item) => sameId(item.targetId, targetId))
            ? list
            : [toBookmarkItem(post), ...list],
        );
      }
    } catch (error) {
      fail("Bookmark", error);
    } finally {
      setBookmarking(false);
    }
  };

  // Creates a reply to `parentId` (defaults to this post) and returns the
  // server response so the caller can show AI messages.
  const sendReply = async (text, parentId = targetId) => {
    if (!requireLogin()) return null;

    try {
      const data = await apiRequest(`/posts/${parentId}/reply`, {
        method: "POST",
        userId,
        body: { text: text.trim() },
      });

      updateTarget((item) => ({
        replies: (Number(item.replies) || 0) + (data.aiReply ? 2 : 1),
      }));

      if (data.aiReplyError) {
        alert(data.aiReplyError);
      }

      return data;
    } catch (error) {
      fail("Reply", error);
      return null;
    }
  };

  const handleDelete = async () => {
    if (!requireLogin() || deleting) return false;

    setDeleting(true);

    try {
      const data = await apiRequest(`/posts/${post.id}`, {
        method: "DELETE",
        userId,
      });

      const deleted = new Set((data.deletedPostIds || [post.id]).map(String));

      setPosts((list) =>
        list.filter(
          (item) =>
            !deleted.has(String(item.id)) &&
            !(item.isRepost && deleted.has(String(item.targetId))),
        ),
      );

      setBookmarks((list) =>
        list.filter((item) => !deleted.has(String(item.targetId))),
      );

      return true;
    } catch (error) {
      fail("Delete", error);
      return false;
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdate = async (text) => {
    if (!requireLogin() || !text.trim()) return false;

    try {
      const data = await apiRequest(`/posts/${post.id}`, {
        method: "PUT",
        userId,
        body: { text: text.trim() },
      });

      updateTarget({ text: data.post.text });

      return true;
    } catch (error) {
      fail("Update", error);
      return false;
    }
  };

  return {
    liked,
    reposted,
    bookmarked,
    isOwnContent,
    liking,
    reposting,
    bookmarking,
    deleting,
    handleLike,
    handleRepost,
    toggleBookmark,
    sendReply,
    handleDelete,
    handleUpdate,
  };
}

export default usePostActions;
