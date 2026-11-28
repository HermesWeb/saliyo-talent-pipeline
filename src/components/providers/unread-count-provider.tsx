"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type UnreadCounts = {
  messages: number;
  notifications: number;
};

type UnreadCountContextValue = UnreadCounts & {
  setUnreadCounts: (counts: Partial<UnreadCounts>) => void;
};

const UnreadCountContext = createContext<UnreadCountContextValue | null>(null);

/**
 * Counts intentionally start at zero. The old fixed 2 / 3 badges implied
 * activity that did not exist. Supabase will become the source of truth when
 * the messaging and notification tables are connected.
 */
export function UnreadCountProvider({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<UnreadCounts>({
    messages: 0,
    notifications: 0,
  });

  const value = useMemo<UnreadCountContextValue>(
    () => ({
      ...counts,
      setUnreadCounts: (next) =>
        setCounts((current) => ({
          messages:
            typeof next.messages === "number"
              ? Math.max(0, next.messages)
              : current.messages,
          notifications:
            typeof next.notifications === "number"
              ? Math.max(0, next.notifications)
              : current.notifications,
        })),
    }),
    [counts],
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
