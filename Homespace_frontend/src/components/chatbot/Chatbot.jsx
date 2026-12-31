import {createPortal} from 'react-dom';

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./Chatbot.css";

// Backend API URL
const BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8080"
).replace(/\/+$/, "").replace(/\/api$/, "");

const API = `${BASE_URL}/api`;

function Chatbot({inline=false,answer,welcome,t=key=>key}) {
  const [general,mode]=useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [chatMessages, setChatMessages] = useState([
    {
      sender: "bot",
      text: welcome || "Hi! 👋 Welcome to HomeSpace. How can I help you find your next property?"
    }
  ]);

  const handleChatSend = async (event) => {
    event.preventDefault();

    const text = chatInput.trim();

    if (!text || chatLoading) {
      return;
    }

    if(answer&&!general){
      setChatMessages(previous=>[...previous,{sender:"user",text},{sender:"bot",text:answer(text)}]);
      setChatInput("");
      return;
    }
    const previousMessages = chatMessages
      .slice(-10)
      .map((message) => ({
        role: message.sender === "bot" ? "assistant" : "user",
        content: message.text
      }));

    setChatMessages((previous) => [
      ...previous,
      { sender: "user", text }
    ]);

    setChatInput("");
    setChatLoading(true);

    try {
      const token = localStorage.getItem("token");

      console.log("Chatbot API URL:", `${API}/chat`);

      const response = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token
            ? { Authorization: `Bearer ${token}` }
            : {})
        },
        body: JSON.stringify({
          message: text,
          history: answer?[]:previousMessages
        })
      });

      if (!response.ok) {
        const errorText = await response.text();

        console.error(
          "Chatbot API error:",
          response.status,
          errorText
        );

        throw new Error(
          `Chat API returned HTTP ${response.status}`
        );
      }

      const data = await response.json();

      console.log("Chatbot response received");

      setChatMessages((previous) => [
        ...previous,
        {
          sender: "bot",
          text:
            data.reply ||
            "Sorry, I could not find an answer."
        }
      ]);

    } catch (error) {
      console.error("Chatbot connection error:", error);

      setChatMessages((previous) => [
        ...previous,
        {
          sender: "bot",
          text:
            "Sorry, I am unable to connect right now. Please try again."
        }
      ]);

    } finally {
      setChatLoading(false);
    }
  };

  return (
    <>
      {/* Floating chatbot button */}
      <button
        type="button"
        className={inline?"hs-chat-launch":"chatbot-robot-button"} aria-expanded={showChatbot}
        onClick={() =>
          setShowChatbot((previous) => !previous)
        }
        aria-label="Open HomeSpace chatbot"
      >
        {inline?t("Chat"):<img
          src="/images/chatbot-robot.gif"
          alt="HomeSpace chatbot assistant"
        />}
      </button>

      {/* Chatbot window */}
      {showChatbot && createPortal(
        <div className="chatbot-window">

          {/* Header */}
          <div className="chatbot-header">
            <div>
              <strong>HomeSpace Assistant</strong>
              {answer?<select aria-label={t("Chat mode")} disabled={chatLoading} value={general?"general":"local"} onChange={e=>{
                const next=e.target.value==="general";
                mode(next);setChatInput("");
                setChatMessages([{sender:"bot",text:next?t("General AI sends your question to the chat service. Company records stay private."):welcome}]);
              }}><option value="local">{t("Workspace lookup")}</option><option value="general">{t("General AI")}</option></select>:<small>Here to help you</small>}
            </div>

            <button
              type="button"
              onClick={() => setShowChatbot(false)}
              aria-label={t("Close chatbot")}
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div className="chatbot-body">
            <div className="chatbot-messages">

              {chatMessages.map((message, index) => (
                <div
                  key={index}
                  className={`chatbot-message ${
                    message.sender === "bot"
                      ? "bot"
                      : "user"
                  }`}
                >
                  {message.sender === "bot" && !answer ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                    >
                      {message.text}
                    </ReactMarkdown>
                  ) : (
                    message.text
                  )}
                </div>
              ))}

              {chatLoading && (
                <div className="chatbot-message bot">
                  Typing...
                </div>
              )}

            </div>
          </div>

          {/* Input */}
          <form
            className="chatbot-input-area"
            onSubmit={handleChatSend}
          >
            <input
              type="text"
              value={chatInput}
              onChange={(event) =>
                setChatInput(event.target.value)
              }
              placeholder={answer?t("Ask a question"):"Ask about properties..."}
              disabled={chatLoading}
            />

            <button
              type="submit"
              className="chatbot-send-button"
              disabled={
                chatLoading || !chatInput.trim()
              }
              aria-label="Send message"
            >
              ➤
            </button>
          </form>

        </div>,document.body
      )}
    </>
  );
}

export default Chatbot;
