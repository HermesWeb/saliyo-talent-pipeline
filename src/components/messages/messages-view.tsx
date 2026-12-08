"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import { useUnreadCounts } from "@/components/providers/unread-count-provider";
import { getInitials, isProfileVerified } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import "./messages.css";

export type ChatPeer = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  is_verified?: boolean | null;
  verified_until?: string | null;
  is_founding_member?: boolean | null;
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
};

export type ConversationThread = {
  id: string;
  peer: ChatPeer;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  createdAt: string;
};

type MessagesViewProps = {
  currentUserId: string;
  initialThreads: ConversationThread[];
  acceptedConnections: ChatPeer[];
  initialActiveConversationId: string | null;
  initialMessages: ChatMessage[];
};

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Now";
  if (diffMin < 60) return `${diffMin}m`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function MessagesView({
  currentUserId,
  initialThreads,
  acceptedConnections,
  initialActiveConversationId,
  initialMessages,
}: MessagesViewProps) {
  const { refreshUnreadCounts } = useUnreadCounts();
  const [threads, setThreads] = useState<ConversationThread[]>(initialThreads);
  const [activeId, setActiveId] = useState<string | null>(
    initialActiveConversationId,
  );
  const [mobileChatOpen, setMobileChatOpen] = useState(
    Boolean(initialActiveConversationId),
  );
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [startingPeerId, setStartingPeerId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeIdRef = useRef<string | null>(activeId);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  const markRead = useCallback(
    async (conversationId: string) => {
      try {
        const supabase = createClient();
        await supabase.rpc("mark_conversation_read", {
          target_conversation_id: conversationId,
        });
        await refreshUnreadCounts();
      } catch {
        // Non-fatal read sync error
      }
    },
    [refreshUnreadCounts],
  );

  // Clear unread state if the initially opened thread had unread messages
  useEffect(() => {
    if (!initialActiveConversationId) return;
    const initialThread = initialThreads.find(
      (item) => item.id === initialActiveConversationId,
    );
    if (!initialThread || initialThread.unreadCount === 0) return;

    void markRead(initialActiveConversationId);
  }, [initialActiveConversationId, initialThreads, markRead]);

  // Realtime message updates across all of the user's conversations
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`direct-messages-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          if (!incoming?.id || !incoming?.conversation_id) return;

          const isCurrent = activeIdRef.current === incoming.conversation_id;

          if (isCurrent) {
            setMessages((current) =>
              current.some((item) => item.id === incoming.id)
                ? current
                : [...current, incoming],
            );

            if (incoming.sender_id !== currentUserId) {
              void markRead(incoming.conversation_id);
            }
          }

          setThreads((current) => {
            const exists = current.some(
              (thread) => thread.id === incoming.conversation_id,
            );
            if (!exists) return current;

            const updated = current.map((thread) => {
              if (thread.id !== incoming.conversation_id) return thread;
              const incrementUnread =
                !isCurrent && incoming.sender_id !== currentUserId ? 1 : 0;
              return {
                ...thread,
                lastMessage: incoming,
                unreadCount: isCurrent
                  ? 0
                  : thread.unreadCount + incrementUnread,
              };
            });

            return [...updated].sort((a, b) => {
              const aTime = new Date(
                a.lastMessage?.created_at ?? a.createdAt,
              ).getTime();
              const bTime = new Date(
                b.lastMessage?.created_at ?? b.createdAt,
              ).getTime();
              return bTime - aTime;
            });
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (!deletedId) return;
          setMessages((current) =>
            current.filter((item) => item.id !== deletedId),
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId, markRead]);

  const activeThread = useMemo(
    () => threads.find((item) => item.id === activeId) ?? null,
    [activeId, threads],
  );

  const threadPeerIds = useMemo(
    () => new Set(threads.map((item) => item.peer.id)),
    [threads],
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((thread) =>
      `${thread.peer.display_name} ${thread.peer.username ?? ""} ${thread.lastMessage?.content ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [searchQuery, threads]);

  const availableConnections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return acceptedConnections.filter((peer) => {
      if (threadPeerIds.has(peer.id)) return false;
      if (!q) return true;
      return `${peer.display_name} ${peer.username ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [acceptedConnections, searchQuery, threadPeerIds]);

  async function loadThreadMessages(conversationId: string) {
    setIsLoadingMessages(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .select(
          "id, conversation_id, sender_id, content, created_at, edited_at",
        )
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setMessages((data ?? []) as ChatMessage[]);
    } catch {
      setErrorMessage("Could not load messages for this conversation.");
    } finally {
      setIsLoadingMessages(false);
    }
  }

  async function handleSelectThread(conversationId: string) {
    setActiveId(conversationId);
    setMobileChatOpen(true);
    setErrorMessage(null);

    setThreads((current) =>
      current.map((thread) =>
        thread.id === conversationId ? { ...thread, unreadCount: 0 } : thread,
      ),
    );

    await loadThreadMessages(conversationId);
    await markRead(conversationId);
  }

  async function handleStartConversation(peer: ChatPeer) {
    if (startingPeerId) return;
    setStartingPeerId(peer.id);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc(
        "get_or_create_direct_conversation",
        { other_user_id: peer.id },
      );

      if (error || typeof data !== "string") {
        setErrorMessage(
          error?.message ?? "Could not start this conversation right now.",
        );
        return;
      }

      const conversationId = data;
      const nowIso = new Date().toISOString();

      setThreads((current) => {
        if (current.some((item) => item.id === conversationId)) {
          return current;
        }
        return [
          {
            id: conversationId,
            peer,
            lastMessage: null,
            unreadCount: 0,
            createdAt: nowIso,
          },
          ...current,
        ];
      });

      setActiveId(conversationId);
      setMobileChatOpen(true);
      await loadThreadMessages(conversationId);
      await markRead(conversationId);
    } catch {
      setErrorMessage("Could not start this conversation right now.");
    } finally {
      setStartingPeerId(null);
    }
  }

  async function handleSendMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!activeId || isSending) return;

    const content = draft.trim();
    if (!content) return;

    setIsSending(true);
    setErrorMessage(null);
    setDraft("");

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeId,
          sender_id: currentUserId,
          content,
        })
        .select(
          "id, conversation_id, sender_id, content, created_at, edited_at",
        )
        .single();

      if (error || !data) {
        setDraft(content);
        setErrorMessage(error?.message ?? "Could not send your message.");
        return;
      }

      const sent = data as ChatMessage;
      setMessages((current) =>
        current.some((item) => item.id === sent.id)
          ? current
          : [...current, sent],
      );

      setThreads((current) => {
        const updated = current.map((thread) =>
          thread.id === activeId
            ? { ...thread, lastMessage: sent, unreadCount: 0 }
            : thread,
        );
        return [...updated].sort((a, b) => {
          const aTime = new Date(
            a.lastMessage?.created_at ?? a.createdAt,
          ).getTime();
          const bTime = new Date(
            b.lastMessage?.created_at ?? b.createdAt,
          ).getTime();
          return bTime - aTime;
        });
      });

      void markRead(activeId);
    } catch {
      setDraft(content);
      setErrorMessage("Could not send your message right now.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleDeleteMessage(messageId: string) {
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("messages")
        .delete()
        .eq("id", messageId)
        .eq("sender_id", currentUserId);

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setMessages((current) =>
        current.filter((item) => item.id !== messageId),
      );
    } catch {
      setErrorMessage("Could not delete that message.");
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSendMessage();
    }
  }

  return (
    <div className="messages-page">
      <header className="messages-header">
        <div>
          <span className="messages-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            PRIVATE CONVERSATIONS
          </span>
          <h1>Messages</h1>
          <p>
            Direct conversations with your accepted connections across the
            Talent Pipeline.
          </p>
        </div>

        <Link href="/connections" className="btn btn-primary">
          Explore connections
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </header>

      {errorMessage ? (
        <div className="messages-alert" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <section
        className={`messages-shell ${mobileChatOpen ? "mobile-chat-open" : ""}`}
        aria-label="Direct messages inbox"
      >
        <div className="messages-list-pane">
          <div className="messages-search-bar">
            <label className="messages-search-box">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search conversations..."
                aria-label="Search conversations"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
          </div>

          <div className="messages-list-scroll">
            {filteredThreads.length > 0 ? (
              <>
                <span className="messages-list-label">Conversations</span>
                {filteredThreads.map((thread) => {
                  const isActive = thread.id === activeId;
                  const verified = isProfileVerified(thread.peer);
                  const preview = thread.lastMessage
                    ? thread.lastMessage.sender_id === currentUserId
                      ? `You: ${thread.lastMessage.content}`
                      : thread.lastMessage.content
                    : "Say hello to kick off the conversation";

                  return (
                    <button
                      key={thread.id}
                      type="button"
                      className={`messages-thread-btn ${isActive ? "active" : ""} ${thread.unreadCount > 0 ? "unread" : ""}`}
                      onClick={() => void handleSelectThread(thread.id)}
                    >
                      <span className="avatar violet messages-thread-avatar">
                        {thread.peer.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thread.peer.avatar_url}
                            alt={thread.peer.display_name}
                            className="avatar-img"
                          />
                        ) : (
                          getInitials(thread.peer.display_name)
                        )}
                      </span>

                      <span className="messages-thread-body">
                        <span className="messages-thread-top">
                          <span className="messages-thread-name">
                            <strong>{thread.peer.display_name}</strong>
                            {verified ? <VerifiedBadge size={13} /> : null}
                          </span>
                          <span className="messages-thread-time">
                            {formatShortTime(
                              thread.lastMessage?.created_at ??
                                thread.createdAt,
                            )}
                          </span>
                        </span>

                        <span className="messages-thread-preview-row">
                          <span className="messages-thread-preview">
                            {preview}
                          </span>
                          {thread.unreadCount > 0 ? (
                            <span className="messages-unread-pill">
                              {thread.unreadCount > 99
                                ? "99+"
                                : thread.unreadCount}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </>
            ) : null}

            {availableConnections.length > 0 ? (
              <>
                <span className="messages-list-label">Start a chat</span>
                {availableConnections.map((peer) => {
                  const verified = isProfileVerified(peer);
                  const busy = startingPeerId === peer.id;

                  return (
                    <button
                      key={peer.id}
                      type="button"
                      className="messages-thread-btn"
                      onClick={() => void handleStartConversation(peer)}
                      disabled={Boolean(startingPeerId)}
                    >
                      <span className="avatar violet messages-thread-avatar">
                        {peer.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={peer.avatar_url}
                            alt={peer.display_name}
                            className="avatar-img"
                          />
                        ) : (
                          getInitials(peer.display_name)
                        )}
                      </span>

                      <span className="messages-thread-body">
                        <span className="messages-thread-top">
                          <span className="messages-thread-name">
                            <strong>{peer.display_name}</strong>
                            {verified ? <VerifiedBadge size={13} /> : null}
                          </span>
                          {busy ? (
                            <Loader2
                              size={12}
                              className="messages-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                        </span>
                        <span className="messages-thread-preview">
                          {peer.username
                            ? `@${peer.username} · Connected`
                            : "Connected · Tap to message"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </>
            ) : null}

            {filteredThreads.length === 0 &&
            availableConnections.length === 0 ? (
              <div className="messages-list-empty">
                <Users size={20} aria-hidden="true" />
                <span>
                  {acceptedConnections.length === 0
                    ? "Connect with builders and creatives first to start messaging."
                    : "No conversations match that search."}
                </span>
                {acceptedConnections.length === 0 ? (
                  <Link href="/connections" className="btn btn-subtle">
                    Go to Connections
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="messages-chat-pane">
          {activeThread ? (
            <>
              <header className="messages-chat-header">
                <div className="messages-chat-header-left">
                  <button
                    type="button"
                    className="messages-mobile-back"
                    onClick={() => setMobileChatOpen(false)}
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>

                  <span className="avatar violet messages-thread-avatar">
                    {activeThread.peer.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeThread.peer.avatar_url}
                        alt={activeThread.peer.display_name}
                        className="avatar-img"
                      />
                    ) : (
                      getInitials(activeThread.peer.display_name)
                    )}
                  </span>

                  <div className="messages-peer-meta">
                    <div className="messages-peer-name">
                      <strong>{activeThread.peer.display_name}</strong>
                      {isProfileVerified(activeThread.peer) ? (
                        <VerifiedBadge size={14} />
                      ) : null}
                    </div>
                    <span>
                      {activeThread.peer.username
                        ? `@${activeThread.peer.username}`
                        : "Connected member"}
                    </span>
                  </div>
                </div>

                <Link
                  href={`/profile/${activeThread.peer.username ?? activeThread.peer.id}`}
                  className="btn btn-subtle"
                >
                  Profile
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </header>

              <div className="messages-stream">
                {isLoadingMessages ? (
                  <div className="messages-stream-empty">
                    <Loader2
                      size={20}
                      className="messages-spin"
                      aria-hidden="true"
                    />
                    <span>Loading messages...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="messages-stream-empty">
                    <MessageCircle size={22} aria-hidden="true" />
                    <h3>
                      Start chatting with {activeThread.peer.display_name}
                    </h3>
                    <p>
                      Send a quick intro, pitch a collaboration, or share what
                      you are working on.
                    </p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const isMine = message.sender_id === currentUserId;
                    return (
                      <div
                        key={message.id}
                        className={`messages-bubble-row ${isMine ? "mine" : ""}`}
                      >
                        <div className="messages-bubble">{message.content}</div>
                        <div className="messages-bubble-meta">
                          <span>{formatShortTime(message.created_at)}</span>
                          {isMine ? (
                            <button
                              type="button"
                              className="messages-delete-btn"
                              onClick={() =>
                                void handleDeleteMessage(message.id)
                              }
                              aria-label="Delete message"
                              title="Delete message"
                            >
                              <Trash2 size={11} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={(event) => void handleSendMessage(event)}
                className="messages-composer"
              >
                <textarea
                  className="messages-composer-input"
                  rows={1}
                  placeholder={`Message ${activeThread.peer.display_name}...`}
                  aria-label="Write a message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  disabled={isSending}
                />
                <button
                  type="submit"
                  className="btn btn-primary messages-send-btn"
                  disabled={isSending || !draft.trim()}
                >
                  {isSending ? (
                    <Loader2
                      size={15}
                      className="messages-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Send size={15} aria-hidden="true" />
                  )}
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="messages-stream">
              <div className="messages-stream-empty">
                <MessageCircle size={24} aria-hidden="true" />
                <h3>Your inbox is ready</h3>
                <p>
                  Select a conversation on the left or tap an accepted
                  connection to start messaging in real time.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}