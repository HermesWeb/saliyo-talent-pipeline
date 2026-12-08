"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";

type UnreadCounts = {
  messages: number;
  notifications: number;
};

type UnreadCountContextValue = UnreadCounts & {
  setUnreadCounts: (counts: Partial<UnreadCounts>) => void;
  refreshUnreadCounts: () => Promise<void>;
};

const UnreadCountContext = createContext<UnreadCountContextValue | null>(null);

export function UnreadCountProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [counts, setCounts] = useState<UnreadCounts>({
    messages: 0,
    notifications: 0,
  });

  const fetchUnreadCounts = useCallback(async (targetUserId: string) => {
    try {
      const supabase = createClient();
      const [notifRes, msgRes] = await Promise.all([
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", targetUserId)
          .is("read_at", null),
        supabase.rpc("get_unread_message_count"),
      ]);

      setCounts((current) => ({
        notifications: notifRes.error
          ? current.notifications
          : Math.max(0, notifRes.count ?? 0),
        messages:
          msgRes.error || typeof msgRes.data !== "number"
            ? current.messages
            : Math.max(0, msgRes.data),
      }));
    } catch {
      // Keep UI stable if unread count request fails
    }
  }, []);

  const refreshUnreadCounts = useCallback(async () => {
    if (!userId) return;
    await fetchUnreadCounts(userId);
  }, [fetchUnreadCounts, userId]);

  useEffect(() => {
    if (!userId) return;

    let active = true;

    async function loadInitial() {
      try {
        const supabase = createClient();
        const [notifRes, msgRes] = await Promise.all([
          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .is("read_at", null),
          supabase.rpc("get_unread_message_count"),
        ]);

        if (!active) return;

        setCounts((current) => ({
          notifications: notifRes.error
            ? current.notifications
            : Math.max(0, notifRes.count ?? 0),
          messages:
            msgRes.error || typeof msgRes.data !== "number"
              ? current.messages
              : Math.max(0, msgRes.data),
        }));
      } catch {
        // Ignore transient network errors
      }
    }

    void loadInitial();

    const supabase = createClient();
    const channel = supabase
      .channel(`unread-counts-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void fetchUnreadCounts(userId);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void fetchUnreadCounts(userId);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        () => {
          void fetchUnreadCounts(userId);
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [fetchUnreadCounts, userId]);

  const setUnreadCounts = useCallback((next: Partial<UnreadCounts>) => {
    setCounts((current) => ({
      messages:
        typeof next.messages === "number"
          ? Math.max(0, next.messages)
          : current.messages,
      notifications:
        typeof next.notifications === "number"
          ? Math.max(0, next.notifications)
          : current.notifications,
    }));
  }, []);

  const unreadMessages = userId ? counts.messages : 0;
  const unreadNotifications = userId ? counts.notifications : 0;

  const value = useMemo<UnreadCountContextValue>(
    () => ({
      messages: unreadMessages,
      notifications: unreadNotifications,
      setUnreadCounts,
      refreshUnreadCounts,
    }),
    [unreadMessages, unreadNotifications, refreshUnreadCounts, setUnreadCounts],
  );

  return (
    <UnreadCountContext.Provider value={value}>
      {children}
    </UnreadCountContext.Provider>
  );
}

export function useUnreadCounts() {
  const context = useContext(UnreadCountContext);

  if (!context) {
    throw new Error("useUnreadCounts must be used inside UnreadCountProvider.");
  }

  return context;
}