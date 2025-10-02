"use client";

import React, { useState, useEffect, useRef } from "react";

const BASE_URL = "http://localhost:8000/api"; // Django API prefix

interface Conversation {
  id: number;
  name: string;
  type: "buyer" | "seller";
  avatar: string;
  last_message: string;
  last_time: string;
  unread?: number;
}

interface Message {
  id: number;
  sender?: {
    id: number;
    name: string;
    type?: "buyer" | "seller";
  };
  message: string;
  timestamp: string;
}

const AdminChat: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedReceiver, setSelectedReceiver] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Load admin user & token
  useEffect(() => {
    const storedToken = localStorage.getItem("accessToken");
    const storedUser = localStorage.getItem("user");
    if (storedToken && storedUser) {
      setToken(storedToken);
      const user = JSON.parse(storedUser);
      setCurrentUserId(Number(user.id));
    } else {
      console.warn("No auth token or user found.");
    }
  }, []);

  // Fetch conversations
  const fetchConversations = async () => {
    if (!token || !currentUserId) return;
    setLoadingConversations(true);
    try {
      const res = await fetch(`${BASE_URL}/chat/admin/conversations/`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data: Conversation[] = await res.json();
        setConversations(data);
      }
    } catch (err) {
      console.error("Error fetching conversations:", err);
    } finally {
      setLoadingConversations(false);
    }
  };

  useEffect(() => {
    if (token && currentUserId) {
      fetchConversations();
      const interval = setInterval(fetchConversations, 10000);
      return () => clearInterval(interval);
    }
  }, [token, currentUserId]);

  // Fetch chat history
  const fetchChatHistory = async () => {
    if (!selectedReceiver || !token) return;
    setLoadingMessages(true);
    try {
      const res = await fetch(`${BASE_URL}/chat/${selectedReceiver}/history/`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data: Message[] = await res.json();
        setMessages(data || []);
      }
    } catch (err) {
      console.error("Error fetching chat history:", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (selectedReceiver) {
      fetchChatHistory();
    }
    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
    };
  }, [selectedReceiver, token]);

  // SSE
  const startSSE = () => {
    if (!selectedReceiver || !token) return;

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const lastId = messages.length ? Math.max(...messages.map((m) => m.id || 0)) : 0;
    const sseUrl = `${BASE_URL}/chat/${selectedReceiver}/stream/?last_id=${lastId}`;

    eventSourceRef.current = new EventSource(sseUrl);

    eventSourceRef.current.onopen = () => console.log("SSE connected");
    eventSourceRef.current.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setMessages((prev) => (prev.some((msg) => msg.id === data.id) ? prev : [...prev, data]));
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    eventSourceRef.current.onerror = () => {
      console.warn("SSE connection error. Will retry in 3s");
      if (eventSourceRef.current?.readyState === EventSource.CLOSED) {
        setTimeout(startSSE, 3000);
      }
    };
  };

  useEffect(() => {
    if (selectedReceiver) {
      const timer = setTimeout(startSSE, 500);
      return () => clearTimeout(timer);
    }
  }, [selectedReceiver]);

  // Send message
  const sendMessage = async () => {
    if (!inputMessage.trim() || !selectedReceiver || !token) return;
    try {
      const res = await fetch(`${BASE_URL}/chat/send/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ receiver_id: selectedReceiver, message: inputMessage.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, data]);
        setInputMessage("");
        fetchConversations();
      }
    } catch (err) {
      console.error("Send error:", err);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Check if message is sent by admin
  const isAdminMessage = (msg: Message) => {
    if (!currentUserId || !msg.sender) return false;
    return msg.sender.id === currentUserId;
  };

  // Get selected user object
  const selectedUser = conversations.find((c) => c.id === selectedReceiver) || null;


  return (
    <div className="admin-chat-page">
      <header className="header">
        <h1>Admin Support Dashboard</h1>
        <p>Manage queries from buyers and sellers</p>
      </header>

      <main className="main-container">
        {/* Sidebar */}
        <section className="sidebar">
          <h2 className="sidebar-title">User Queries ({conversations.length})</h2>
          {loadingConversations ? (
            <div className="loading">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="no-conversations">No active queries yet. Wait for users to message.</div>
          ) : (
            conversations.map(conv => (
              <div
                key={conv.id}
                className={`conversation-item ${selectedReceiver === conv.id ? 'selected' : ''}`}
                onClick={() => setSelectedReceiver(conv.id)}
              >
                <img src={conv.avatar} alt={conv.name} className="user-avatar" />
                <div className="conv-info">
                  <div className="conv-name">{conv.name}</div>
                  <span className={`conv-type ${conv.type}`}>{conv.type.toUpperCase()}</span>
                  <div className="conv-last-msg" title={conv.last_message}>
                    {conv.last_message.length > 50 ? `${conv.last_message.substring(0, 50)}...` : conv.last_message}
                  </div>
                </div>
                <div className="conv-time">{new Date(conv.last_time).toLocaleString()}</div>
              </div>
            ))
          )}
        </section>

        {/* Chat Area */}
        <section className="chat-section">
          {selectedReceiver ? (
            <>
              <div className="chat-header">
                <h2>{selectedUser?.name} ({selectedUser?.type})</h2>
              </div>
              <div className="messages-container">
                {loadingMessages ? (
                  <div className="loading">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="no-messages">No messages yet. Respond to start.</div>
                ) : (
                  messages.map(msg => msg?.id && (
                    <div
                      key={msg.id}
                      className={`message-wrapper ${isAdminMessage(msg) ? 'admin-msg' : 'user-msg'}`}
                    >
                      <div
  className={`message ${
    isAdminMessage(msg) ? 'admin-message' : `user-message ${msg.sender?.type || ''}`
  }`}
>

                        <div className="message-text">{msg.message}</div>
                        <div className="message-time">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              <div className="input-section">
                <div className="input-wrapper">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={e => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type your response..."
                    className="message-input"
                  />
                  <button onClick={sendMessage} className="send-btn" disabled={!inputMessage.trim()}>
                    Send
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="no-selection">
              Select a user query to respond
            </div>
          )}
        </section>
      </main>

      <style jsx>{`
        .admin-chat-page {
          height: 100vh;
          display: flex;
          flex-direction: column;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: #333;
        }

        .header {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          padding: 20px;
          text-align: center;
          color: white;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        }

        .header h1 {
          margin: 0 0 5px 0;
          font-size: 1.8rem;
          font-weight: 600;
        }

        .header p {
          margin: 0;
          opacity: 0.9;
          font-size: 1rem;
        }

        .main-container {
          display: flex;
          flex: 1;
          overflow: hidden;
          background: #181818;
          color: #fff;
        }

        .sidebar {
          width: 300px;
          background: #232323;
          padding: 1rem;
          overflow-y: auto;
        }

        .sidebar-title {
          font-size: 20px;
          font-weight: 600;
          margin-bottom: 24px;
        }

        .loading, .no-conversations {
          color: #bbb;
          text-align: center;
          padding: 20px;
          font-style: italic;
        }

        .conversation-item {
          display: flex;
          align-items: center;
          background: transparent;
          border-radius: 12px;
          padding: 12px;
          margin-bottom: 8px;
          cursor: pointer;
          transition: background 0.2s ease;
        }

        .conversation-item:hover {
          background: #333;
        }

        .conversation-item.selected {
          background: #8A2BE2;
        }

        .user-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          margin-right: 12px;
          object-fit: cover;
          background: #444;
        }

        .conv-info {
          flex: 1;
        }

        .conv-name {
          font-weight: 600;
          font-size: 14px;
          margin-bottom: 2px;
        }

        .conv-type {
          font-size: 11px;
          padding: 2px 6px;
          border-radius: 4px;
          color: white;
          font-weight: 500;
          background: #555;
        }

        .conv-type.buyer {
          background: #4facfe;
        }

        .conv-type.seller {
          background: #43e97b;
        }

        .conv-last-msg {
          color: #bbb;
          font-size: 12px;
          margin-top: 4px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .conv-time {
          color: #bbb;
          font-size: 12px;
          text-align: right;
          min-width: 100px;
          font-size: 10px;
        }

        .chat-section {
          flex: 1;
          display: flex;
          flex-direction: column;
        }

        .chat-header {
          padding: 1rem;
          border-bottom: 1px solid #333;
          background: #232323;
        }

        .chat-header h2 {
          margin: 0;
          font-size: 20px;
          font-weight: 600;
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: 1rem;
          background: #181818;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .message-wrapper {
          display: flex;
          justify-content: flex-start;
        }

        .admin-msg {
          justify-content: flex-end !important;
        }

        .message {
          max-width: 70%;
          padding: 12px;
          border-radius: 16px;
          word-wrap: break-word;
          position: relative;
        }

        .admin-message {
          background: #8A2BE2;
          color: #fff;
        }

        .user-message {
          background: #333;
          color: #fff;
          border-left: 4px solid #555;
        }

        .user-message.buyer {
          border-left-color: #4facfe;
        }

        .user-message.seller {
          border-left-color: #43e97b;
        }

        .message-text {
          font-size: 14px;
          margin-bottom: 4px;
        }

        .message-time {
          font-size: 12px;
          color: #bbb;
          text-align: right;
        }

        .no-messages, .no-selection, .loading {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #bbb;
          font-style: italic;
        }

        .input-section {
          padding: 1rem;
          border-top: 1px solid #333;
          background: #232323;
        }

        .input-wrapper {
          display: flex;
          gap: 8px;
        }

        .message-input {
          flex: 1;
          background: #333;
          border: none;
          border-radius: 20px;
          padding: 0.75rem 1rem;
          color: #fff;
          outline: none;
          font-size: 14px;
        }

        .send-btn {
          background: #8A2BE2;
          color: #fff;
          border: none;
          font-size: 14px;
          font-weight: 600;
          border-radius: 6px;
          padding: 0.4rem 1.2rem;
          cursor: pointer;
          transition: opacity 0.2s;
          min-width: 60px;
        }

        .send-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .send-btn:hover:not(:disabled) {
          opacity: 0.9;
        }

        /* Scrollbar */
        .messages-container::-webkit-scrollbar,
        .sidebar::-webkit-scrollbar {
          width: 6px;
        }

        .messages-container::-webkit-scrollbar-track,
        .sidebar::-webkit-scrollbar-track {
          background: #232323;
        }

        .messages-container::-webkit-scrollbar-thumb,
        .sidebar::-webkit-scrollbar-thumb {
          background: #555;
          border-radius: 3px;
        }

        .messages-container::-webkit-scrollbar-thumb:hover,
        .sidebar::-webkit-scrollbar-thumb:hover {
          background: #777;
        }

        @media (max-width: 768px) {
          .main-container {
            flex-direction: column;
          }
          .sidebar {
            width: 100%;
            height: auto;
            max-height: 40vh;
          }
        }
      `}</style>
    </div>
  );
};

export default AdminChat;