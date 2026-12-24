
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  MessageCircle,
  Send,
  ArrowLeft,
  UserRound,
} from 'lucide-react';

import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { connectSocket } from '../lib/socket.js';
import { getInitials, formatRelativeTime } from '../lib/format.js';

function getId(value) {
  return String(value?._id || value || '');
}

export function MessagesPage() {
  const { id: selectedId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);

  const messagesEndRef = useRef(null);

  const selectedConversation = conversations.find(
    (conversation) => getId(conversation._id) === selectedId
  );

  const otherParticipant = selectedConversation?.participants?.find(
    (participant) => getId(participant) !== getId(user?._id)
  );

  // Load all conversations belonging to the logged-in user.
  const loadConversations = useCallback(async () => {
    try {
      const data = await apiRequest('/conversations');
      setConversations(data.conversations || []);
    } catch (err) {
      setError(err.message || 'Could not load conversations.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load messages for the selected conversation.
  const loadMessages = useCallback(async () => {
    if (!selectedId) {
      setMessages([]);
      return;
    }

    setMessagesLoading(true);
    setError('');

    try {
      const data = await apiRequest(
        `/conversations/${selectedId}/messages`
      );

      setMessages(data.messages || []);
    } catch (err) {
      setMessages([]);
      setError(err.message || 'Could not load messages.');
    } finally {
      setMessagesLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Connect to Socket.IO and join the selected conversation.
  useEffect(() => {
    if (!selectedId) {
      setSocketConnected(false);
      return undefined;
    }

    const socket = connectSocket();

    if (!socket) {
      setSocketConnected(false);
      return undefined;
    }

    let active = true;

    const joinConversation = () => {
      socket.emit('join_conversation', selectedId, (result) => {
        if (!active) return;

        if (!result?.ok) {
          setSocketConnected(false);
          setError(
            result?.message || 'Could not join this conversation.'
          );
        } else {
          setSocketConnected(true);
          setError('');
        }
      });
    };

    // Receive messages sent by other participants.
    const handleNewMessage = (message) => {
      if (getId(message.conversation) !== selectedId) return;

      setMessages((previous) => {
        const alreadyExists = previous.some(
          (item) => getId(item._id) === getId(message._id)
        );

        if (alreadyExists) return previous;

        return [...previous, message];
      });

      loadConversations();
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleConnectError = (err) => {
      setSocketConnected(false);

      if (active) {
        setError(err.message || 'Socket connection failed.');
      }
    };

    socket.on('connect', joinConversation);
    socket.on('new_message', handleNewMessage);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    // If the socket is already connected, join immediately.
    if (socket.connected) {
      joinConversation();
    }

    return () => {
      active = false;

      socket.off('connect', joinConversation);
      socket.off('new_message', handleNewMessage);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);

      setSocketConnected(false);
    };
  }, [selectedId, loadConversations]);

  // Automatically scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages]);

  // Send a message through the REST API.
  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = messageText.trim();

    if (!text || !selectedId || sending) return;

    setSending(true);
    setError('');

    try {
      const data = await apiRequest(
        `/conversations/${selectedId}/messages`,
        {
          method: 'POST',
          body: { text },
        }
      );

      const sentMessage = data.message;

      // Avoid duplicates because Socket.IO may also deliver this message.
      setMessages((previous) => {
        const alreadyExists = previous.some(
          (item) => getId(item._id) === getId(sentMessage._id)
        );

        if (alreadyExists) return previous;

        return [...previous, sentMessage];
      });

      setMessageText('');

      await loadConversations();
    } catch (err) {
      setError(err.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const handleSelectConversation = (conversationId) => {
    navigate(`/messages/${conversationId}`);
  };

  const handleBack = () => {
    navigate('/messages');
  };

  if (loading) {
    return (
      <div className="bb-card h-96 animate-pulse bg-white/70" />
    );
  }

  return (
    <div className="pb-10">
      <div className="mb-5">
        <h1 className="font-display text-3xl font-bold text-ink">
          Messages
        </h1>

        <p className="mt-1 text-sm text-ink-muted">
          Connect and communicate with the Book Bridge community.
        </p>
      </div>

      <div className="grid min-h-[600px] overflow-hidden rounded-2xl border border-cream-border bg-white shadow-soft md:grid-cols-[300px_1fr]">

        {/* Conversation List */}
        <aside
          className={`border-r border-cream-border ${
            selectedId ? 'hidden md:block' : 'block'
          }`}
        >
          <div className="border-b border-cream-border p-4">
            <h2 className="font-bold text-ink">
              Your Conversations
            </h2>

            <p className="mt-1 text-xs text-ink-muted">
              {conversations.length} conversations
            </p>
          </div>

          <div className="max-h-[650px] overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-6 text-center">
                <MessageCircle className="mx-auto h-9 w-9 text-forest/40" />

                <p className="mt-3 text-sm font-semibold text-ink">
                  No conversations yet
                </p>

                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Visit a book's detail page and select Message Owner to start
                  a conversation.
                </p>
              </div>
            ) : (
              conversations.map((conversation) => {
                const participant = conversation.participants?.find(
                  (item) => getId(item) !== getId(user?._id)
                );

                const lastMessage = conversation.lastMessage;

                const active =
                  getId(conversation._id) === selectedId;

                return (
                  <button
                    key={conversation._id}
                    type="button"
                    onClick={() =>
                      handleSelectConversation(conversation._id)
                    }
                    className={`flex w-full items-center gap-3 border-b border-cream-border/60 p-4 text-left transition hover:bg-cream/60 ${
                      active ? 'bg-forest-50' : 'bg-white'
                    }`}
                  >
                    {participant?.avatarUrl ? (
                      <img
                        src={participant.avatarUrl}
                        alt={participant.name}
                        className="h-11 w-11 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">
                        {getInitials(participant?.name)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-ink">
                          {participant?.name || 'Book Bridge User'}
                        </p>

                        <span className="shrink-0 text-[10px] text-ink-subtle">
                          {lastMessage?.createdAt
                            ? formatRelativeTime(lastMessage.createdAt)
                            : ''}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs text-ink-muted">
                        {lastMessage?.text || 'Start a conversation'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Chat Area */}
        <section
          className={`flex min-w-0 flex-col ${
            selectedId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-forest-50">
                <MessageCircle className="h-8 w-8 text-forest" />
              </div>

              <h2 className="mt-4 font-display text-xl font-bold text-ink">
                Your Messages
              </h2>

              <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">
                Select a conversation to view your messages, or visit a book
                detail page to message its owner.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center gap-3 border-b border-cream-border p-4">
                <button
                  type="button"
                  onClick={handleBack}
                  className="rounded-lg p-2 text-ink-muted hover:bg-cream md:hidden"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                {otherParticipant?.avatarUrl ? (
                  <img
                    src={otherParticipant.avatarUrl}
                    alt={otherParticipant.name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-forest text-white">
                    <UserRound className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">
                    {otherParticipant?.name || 'Conversation'}
                  </p>

                  <p className="text-xs text-ink-muted">
                    {otherParticipant?.location || 'Book Bridge member'}
                  </p>
                </div>

                <span className="text-[10px] text-ink-subtle">
                  {socketConnected ? 'Connected' : 'Connecting...'}
                </span>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto bg-cream/30 p-4 sm:p-6">
                {messagesLoading ? (
                  <div className="py-10 text-center text-sm text-ink-muted">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center">
                    <MessageCircle className="mx-auto h-9 w-9 text-forest/40" />

                    <p className="mt-3 text-sm font-semibold text-ink">
                      No messages yet
                    </p>

                    <p className="mt-1 text-xs text-ink-muted">
                      Send the first message to start chatting.
                    </p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const ownMessage =
                      getId(message.sender) === getId(user?._id);

                    return (
                      <div
                        key={message._id}
                        className={`flex ${
                          ownMessage ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[70%] ${
                            ownMessage
                              ? 'rounded-br-sm bg-forest text-white'
                              : 'rounded-bl-sm border border-cream-border bg-white text-ink'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                            {message.text}
                          </p>

                          <p
                            className={`mt-1 text-right text-[10px] ${
                              ownMessage
                                ? 'text-white/70'
                                : 'text-ink-subtle'
                            }`}
                          >
                            {formatRelativeTime(message.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Error */}
              {error && (
                <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              {/* Message Input */}
              <form
                onSubmit={handleSendMessage}
                className="flex items-end gap-2 border-t border-cream-border bg-white p-3 sm:p-4"
              >
                <textarea
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={1}
                  maxLength={5000}
                  placeholder="Write a message..."
                  className="bb-input min-h-11 max-h-32 flex-1 resize-y"
                />

                <button
                  type="submit"
                  disabled={!messageText.trim() || sending}
                  className="bb-btn-primary h-11 shrink-0 px-4 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />

                  <span className="hidden sm:inline">
                    {sending ? 'Sending...' : 'Send'}
                  </span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
