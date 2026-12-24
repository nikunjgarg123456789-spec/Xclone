import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function MarkdownContent({ children }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {String(children || "")}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownContent;
