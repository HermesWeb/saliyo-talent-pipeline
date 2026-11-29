import AppShell from "@/components/layout/app-shell";
import { HomeFeed } from "@/components/feed/home-feed";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeFeedPost,
  type FeedPost,
  type RawPostRow,
} from "@/lib/feed";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let initialPosts: FeedPost[] = [];
  let connectedUserIds: string[] = [];
  let initialError: string | null = null;

  if (user) {
    const [postsResult, connectionsResult] = await Promise.all([
      supabase
        .from("posts")
        .select(
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, is_verified, verified_until), post_reactions(user_id, reaction), comments(id)",
        )
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("connections")
        .select("requester_id, recipient_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
    ]);

    if (postsResult.error) {
      initialError = postsResult.error.message;
    } else {
      initialPosts = ((postsResult.data ?? []) as RawPostRow[]).map((row) =>
        normalizeFeedPost(row, user.id),
      );
    }

    if (!connectionsResult.error && connectionsResult.data) {
      connectedUserIds = connectionsResult.data.map((row) =>
        row.requester_id === user.id ? row.recipient_id : row.requester_id,
      );
    }
  }

  return (
    <AppShell>
      <HomeFeed
        initialPosts={initialPosts}
        connectedUserIds={connectedUserIds}
        initialError={initialError}
      />
    </AppShell>
  );
}