import type { Metadata } from "next";
import AppShell from "@/components/layout/app-shell";
import {
  ExploreView,
  type ExploreMember,
} from "@/components/explore/explore-view";
import { normalizeFeedPost, type FeedPost, type RawPostRow } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Explore",
  description:
    "Discover builders, creatives, disciplines, and public showcases across the SALIYO AI Talent Pipeline.",
};

type ExplorePageProps = {
  searchParams: Promise<{ q?: string }>;
};

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let initialMembers: ExploreMember[] = [];
  let initialPosts: FeedPost[] = [];

  if (user) {
    const [membersRes, postsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, username, display_name, bio, avatar_url, skills, is_verified, verified_until, is_founding_member, founding_rank",
        )
        .not("display_name", "is", null)
        .order("is_founding_member", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(48),
      supabase
        .from("posts")
        .select(
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, is_verified, verified_until), post_reactions(user_id, reaction), comments(id)",
        )
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    initialMembers = (membersRes.data ?? []) as ExploreMember[];
    initialPosts = ((postsRes.data ?? []) as RawPostRow[]).map((row) =>
      normalizeFeedPost(row, user.id),
    );
  }

  return (
    <AppShell>
      <ExploreView
        initialMembers={initialMembers}
        initialPosts={initialPosts}
        isAuthenticated={Boolean(user)}
        currentUserId={user?.id ?? null}
        initialQuery={params.q?.trim() ?? ""}
      />
    </AppShell>
  );
}