"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Copy,
  Gift,
  Handshake,
  Heart,
  MessageCircle,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useUnreadCounts } from "@/components/providers/unread-count-provider";
import { createClient } from "@/lib/supabase/client";
import "./notifications.css";

export type NotificationRecord = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  metadata: {
    early_access_code?: string;
    founding_rank?: number;
    reaction?: string;
  } | null;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
};

type NotificationsViewProps = {
  initialNotifications: NotificationRecord[];
  userId: string;
};

function formatNotificationTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return "";

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getNotificationIcon(type: string) {
  switch (type) {
    case "founding_50":
      return <Gift size={20} />;
    case "follow":
      return <UserPlus size={19} />;
    case "connection_request":
    case "connection_accepted":
      return <Handshake size={19} />;
    case "post_comment":
      return <MessageCircle size={19} />;
    case "post_reaction":
      return <Heart size={19} />;
    default:
      return <Bell size={19} />;
  }
}

function getActionLabel(type: string): string {
  switch (type) {
    case "founding_50":
      return "View on profile";
    case "follow":
    case "connection_accepted":
      return "View profile";
    case "connection_request":
      return "Review request";
    case "post_comment":
    case "post_reaction":
      return "View feed";
    default:
      return "Open";
  }
}

export function NotificationsView({
  initialNotifications,
  userId,
}: NotificationsViewProps) {
  const [notifications, setNotifications] =
    useState<NotificationRecord[]>(initialNotifications);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { setUnreadCounts } = useUnreadCounts();

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  async function handleMarkAsRead(notificationId: string) {
    const target = notifications.find((item) => item.id === notificationId);
    if (!target || target.read_at || busyId) return;

    setBusyId(notificationId);
    const nowIso = new Date().toISOString();

    const updated = notifications.map((item) =>
      item.id === notificationId ? { ...item, read_at: nowIso } : item,
    );

    setNotifications(updated);
    setUnreadCounts({
      notifications: updated.filter((item) => !item.read_at).length,
    });

    try {
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("id", notificationId)
        .eq("user_id", userId);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;

    setMarkingAll(true);
    const nowIso = new Date().toISOString();

    setNotifications((current) =>
      current.map((item) =>
        item.read_at ? item : { ...item, read_at: nowIso },
      ),
    );
    setUnreadCounts({ notifications: 0 });

    try {
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("user_id", userId)
        .is("read_at", null);
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleCopyCode(notificationId: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(notificationId);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="notif-page">
      <header className="notif-header">
        <div className="notif-header-copy">
          <span className="notif-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            STAY IN THE LOOP
          </span>
          <h1>Notifications</h1>
          <p>
            Rewards, Founding 50 codes, followers, connection requests, and feed
            activity appear here.
          </p>
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            className="btn btn-subtle"
            onClick={handleMarkAllRead}
            disabled={markingAll}
          >
            <CheckCheck size={14} aria-hidden="true" />
            Mark all read ({unreadCount})
          </button>
        ) : null}
      </header>

      {notifications.length === 0 ? (
        <section className="notif-empty-card">
          <div className="notif-empty-icon" aria-hidden="true">
            <Bell size={22} />
          </div>
          <h2>You&apos;re all caught up.</h2>
          <p>
            When you receive rewards, followers, connection requests, or post
            activity, they will show up right here.
          </p>
          <div className="notif-empty-actions">
            <Link href="/profile" className="btn btn-primary">
              View your profile
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <div className="notif-list">
          {notifications.map((item) => {
            const isUnread = !item.read_at;
            const isFounding = item.type === "founding_50";
            const code = item.metadata?.early_access_code;

            return (
              <article
                key={item.id}
                className={`notif-card ${isUnread ? "unread" : ""} ${isFounding ? "founding" : ""}`}
              >
                <div className="notif-icon" aria-hidden="true">
                  {getNotificationIcon(item.type)}
                </div>

                <div className="notif-body">
                  <div className="notif-top-row">
                    <div className="notif-badges">
                      {isFounding ? (
                        <span className="notif-type-pill">
                          <Sparkles size={10} aria-hidden="true" />
                          Founding 50
                        </span>
                      ) : null}
                      {isUnread ? (
                        <span className="notif-unread-pill">
                          <span className="live-dot" aria-hidden="true" />
                          New
                        </span>
                      ) : null}
                    </div>

                    <time className="notif-time" dateTime={item.created_at}>
                      {formatNotificationTime(item.created_at)}
                    </time>
                  </div>

                  <h2>{item.title}</h2>
                  <p>{item.body}</p>

                  {code ? (
                    <div className="notif-code-strip">
                      <div className="notif-code-label">
                        <span>Your early-access token code</span>
                        <code>{code}</code>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleCopyCode(item.id, code)}
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check size={13} aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy size={13} aria-hidden="true" />
                            Copy code
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}

                  <div className="notif-actions">
                    {item.action_url ? (
                      <Link
                        href={item.action_url}
                        className="btn btn-subtle"
                        onClick={() => {
                          if (isUnread) {
                            void handleMarkAsRead(item.id);
                          }
                        }}
                      >
                        {getActionLabel(item.type)}
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    ) : null}

                    {isUnread ? (
                      <button
                        type="button"
                        className="btn btn-subtle"
                        onClick={() => handleMarkAsRead(item.id)}
                        disabled={busyId === item.id}
                      >
                        <Check size={13} aria-hidden="true" />
                        Mark as read
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}