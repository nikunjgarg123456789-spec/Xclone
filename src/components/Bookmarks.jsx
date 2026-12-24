import Post from "./Post";

function Bookmarks({ bookmarks = [], setBookmarks, currentUser, setPosts }) {
  // Posts are listed with the newest bookmark first.
  return (
    <div className="bookmarks-page">
      <h2>Bookmarks</h2>
      <p className="bookmarks-subtitle">Your saved posts</p>

      {!currentUser ? (
        <div className="empty-bookmarks">
          <h3>Log in to see your bookmarks</h3>
          <p>Your saved posts will appear here after you log in.</p>
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="empty-bookmarks">
          <h3>Save posts for later</h3>
          <p>Bookmark posts to easily find them again.</p>
        </div>
      ) : (
        bookmarks.map((post) => (
          <Post
            key={post.targetId}
            post={post}
            currentUser={currentUser}
            bookmarks={bookmarks}
            setBookmarks={setBookmarks}
            setPosts={setPosts}
          />
        ))
      )}
    </div>
  );
}

export default Bookmarks;
