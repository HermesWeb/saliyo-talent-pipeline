export type ReactionType = "like" | "celebrate" | "insightful" | "support";

export const REACTION_OPTIONS: { type: ReactionType; label: string }[] = [
  { type: "like", label: "Like" },
  { type: "celebrate", label: "Celebrate" },
  { type: "insightful", label: "Insightful" },
  { type: "support", label: "Support" },
];

export type FeedAuthor = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  is_verified?: boolean | null;
  verified_until?: string | null;
};

export type FeedPost = {
  id: string;
  author_id: string;
  community_id: string | null;
  content: string;
  image_url: string | null;
  visibility: "public" | "community";
  created_at: string;
  updated_at: string;
  author: FeedAuthor;
  reactionCounts: Record<ReactionType, number>;
  totalReactions: number;
  myReaction: ReactionType | null;
  commentCount: number;
};

export type FeedComment = {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author: FeedAuthor;
};

export type RawAuthorJoin = FeedAuthor | FeedAuthor[] | null | undefined;

export type RawPostRow = {
  id: string;
  author_id: string;
  community_id: string | null;
  content: string;
  image_url: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
  author?: RawAuthorJoin;
  post_reactions?: { user_id: string; reaction: string }[] | null;
  comments?: { id: string }[] | null;
};

export type RawCommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author?: RawAuthorJoin;
};

export function emptyReactionCounts(): Record<ReactionType, number> {
  return {
    like: 0,
    celebrate: 0,
    insightful: 0,
    support: 0,
  };
}

export function isReactionType(value: string): value is ReactionType {
  return (
    value === "like" ||
    value === "celebrate" ||
    value === "insightful" ||
    value === "support"
  );
}

export function normalizeAuthor(
  raw: RawAuthorJoin,
  fallbackId: string,
): FeedAuthor {
  const picked = Array.isArray(raw) ? raw[0] : raw;
  if (picked) {
    return {
      id: picked.id,
      username: picked.username ?? null,
      display_name: picked.display_name?.trim() || "Member",
      avatar_url: picked.avatar_url ?? null,
      is_verified: picked.is_verified ?? false,
      verified_until: picked.verified_until ?? null,
    };
  }

  return {
    id: fallbackId,
    username: null,
    display_name: "Member",
    avatar_url: null,
    is_verified: false,
    verified_until: null,
  };
}

export function normalizeFeedPost(
  row: RawPostRow,
  currentUserId: string | null,
): FeedPost {
  const counts = emptyReactionCounts();
  let myReaction: ReactionType | null = null;
  let totalReactions = 0;

  for (const item of row.post_reactions ?? []) {
    if (!isReactionType(item.reaction)) continue;
    counts[item.reaction] += 1;
    totalReactions += 1;
    if (currentUserId && item.user_id === currentUserId) {
      myReaction = item.reaction;
    }
  }

  return {
    id: row.id,
    author_id: row.author_id,
    community_id: row.community_id,
    content: row.content,
    image_url: row.image_url,
    visibility: row.visibility === "community" ? "community" : "public",
    created_at: row.created_at,
    updated_at: row.updated_at,
    author: normalizeAuthor(row.author, row.author_id),
    reactionCounts: counts,
    totalReactions,
    myReaction,
    commentCount: row.comments?.length ?? 0,
  };
}

export function normalizeFeedComment(row: RawCommentRow): FeedComment {
  return {
    id: row.id,
    post_id: row.post_id,
    author_id: row.author_id,
    content: row.content,
    created_at: row.created_at,
    author: normalizeAuthor(row.author, row.author_id),
  };
}

export function extractHashtags(content: string): string[] {
  const matches = content.match(/#[A-Za-z0-9_]+/g) ?? [];
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const tag of matches) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(tag);
    }
    if (unique.length >= 5) break;
  }

  return unique;
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return "";

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;

  return new Date(isoDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}