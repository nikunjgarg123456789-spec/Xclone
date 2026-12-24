import { useEffect, useRef, useState } from "react";
import { Send, Orbit } from "lucide-react";
import MarkdownContent from "./MarkdownContent";
import { API_URL } from "../utils/posts";

function Grok() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, error]);

  const handleSend = async () => {
    const text = message.trim();

    if (!text || loading) return;

    // Prepare previous conversation for the backend
    const history = messages
      .filter((item) => item.sender === "user" || item.sender === "assistant")
      .slice(-10)
      .map((item) => ({
        role: item.sender,
        content: item.text,
      }));

    // Display the user's message immediately
    setMessages((previous) => [
      ...previous,
      {
        id: `${Date.now()}-user`,
        text,
        sender: "user",
      },
    ]);

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          history,
          mode: "auto",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not get AI response");
      }

      // Display the AI provider's response
      setMessages((previous) => [
        ...previous,
        {
          id: `${Date.now()}-assistant`,
          text: data.reply,
          sender: "assistant",
          provider: data.provider,
          model: data.model,
          taskType: data.taskType,
          fallbackUsed: data.fallbackUsed,
        },
      ]);
    } catch (error) {
      console.error("AI chat error:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grok-page">
      <div className="grok-header">
        <Orbit size={26} />
        <h2>Grok</h2>
      </div>

      <div className="grok-messages">
        {messages.length === 0 && (
          <div className="grok-welcome">
            <Orbit size={45} />
            <h2>Welcome to Grok</h2>
            <p>Ask anything and explore your curiosity.</p>
          </div>
        )}

        {messages.map((item) => (
          <div
            className={
              item.sender === "user"
                ? "grok-user-message"
                : "grok-assistant-message"
            }
            key={item.id}
          >
            {item.sender === "assistant" ? (
              <MarkdownContent>{item.text}</MarkdownContent>
            ) : (
              <p>{item.text}</p>
            )}

            {item.sender === "assistant" && (
              <small>
                {item.provider} · {item.model}
                {item.taskType ? ` · ${item.taskType}` : ""}
                {item.fallbackUsed ? " · fallback used" : ""}
              </small>
            )}
          </div>
        ))}

        {loading && <p className="grok-loading">Grok is thinking...</p>}

        {error && <p className="grok-error">{error}</p>}

        <div ref={endRef} />
      </div>

      <div className="grok-input-area">
        <input
          type="text"
          placeholder="Ask Grok anything..."
          value={message}
          maxLength={4000}
          disabled={loading}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              handleSend();
            }
          }}
        />

        <button onClick={handleSend} disabled={!message.trim() || loading}>
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

export default Grok;
