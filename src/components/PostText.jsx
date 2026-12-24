import { useNavigate } from "react-router-dom";

const TOKEN_PATTERN = /(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g;

// Shows post text with clickable #hashtags and @mentions.
function PostText({ text = "" }) {
  const navigate = useNavigate();

  const openToken = (event, token) => {
    event.stopPropagation();

    if (token.startsWith("#")) {
      navigate(`/explore?q=${encodeURIComponent(token)}`);
    } else {
      navigate(`/user/${encodeURIComponent(token)}`);
    }
  };

  return String(text)
    .split(TOKEN_PATTERN)
    .map((part, index) =>
      index % 2 === 1 ? (
        <span
          key={index}
          className="post-link"
          role="link"
          tabIndex={0}
          onClick={(event) => openToken(event, part)}
          onKeyDown={(event) => {
            if (event.key === "Enter") openToken(event, part);
          }}
        >
          {part}
        </span>
      ) : (
        part
      ),
    );
}

export default PostText;
