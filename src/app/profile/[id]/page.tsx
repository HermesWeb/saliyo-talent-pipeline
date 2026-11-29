import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { ProfileView } from "@/components/profile/profile-view";
import type { ConnectionRow } from "@/lib/connections";
import { normalizeFeedPost, type RawPostRow } from "@/lib/feed";
import type { ProfileRecord } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PublicProfilePageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: "Member Profile | SALIYO AI",
  description: "View a member's profile and posts on SALIYO Talent Pipeline.",
};

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { id: rawParam } = await params;
  const decodedParam = decodeURIComponent(rawParam).trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/profile/${decodedParam}`)}`);
  }

  const profileQuery = supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, skills, is_verified, verified_at, verified_until, subscription_status, created_at, updated_at",
    );

  const { data: targetProfileData } = UUID_REGEX.test(decodedParam)
    ? await profileQuery.eq("id", decodedParam).maybeSingle()
    : await profileQuery
        .eq("username", decodedParam.replace(/^@/, "").toLowerCase())
        .maybeSingle();

  if (!targetProfileData) {
    notFound();
  }

  const targetProfile = targetProfileData as ProfileRecord;

  if (targetProfile.id === user.id) {
    redirect("/profile");
  }

  const [postsRes, followersRes, myFollowRes, relationRes, rpcConnCountRes] =
    await Promise.all([
      supabase
        .from("posts")
        .select(
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, post_reactions(user_id, reaction), comments(id)",
        )
        .eq("author_id", targetProfile.id)
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("following_id", targetProfile.id),
      supabase
        .from("follows")
        .select("id")
        .eq("follower_id", user.id)
        .eq("following_id", targetProfile.id)
        .maybeSingle(),
      supabase
        .from("connections")
        .select("id, requester_id, recipient_id, status, created_at, updated_at")
        .or(
          `and(requester_id.eq.${user.id},recipient_id.eq.${targetProfile.id}),and(requester_id.eq.${targetProfile.id},recipient_id.eq.${user.id})`,
        )
        .maybeSingle(),
      supabase.rpc("get_connection_count", {
        target_user_id: targetProfile.id,
      }),
    ]);

  const authorSummary = {
    id: targetProfile.id,
    username: targetProfile.username,
    display_name: targetProfile.display_name,
    avatar_url: targetProfile.avatar_url,
  };

  const initialPosts = ((postsRes.data ?? []) as RawPostRow[]).map((row) =>
    normalizeFeedPost({ ...row, author: authorSummary }, user.id),
  );

  const connectionCount =
    typeof rpcConnCountRes.data === "number"
      ? rpcConnCountRes.data
      : relationRes.data?.status === "accepted"
        ? 1
        : 0;

  return (
    <AppShell>
      <ProfileView
        initialProfile={targetProfile}
        isOwnProfile={false}
        viewerId={user.id}
        initialPosts={initialPosts}
        initialFollowerCount={followersRes.count ?? 0}
        initialConnectionCount={connectionCount}
        initialIsFollowing={Boolean(myFollowRes.data)}
        initialConnection={(relationRes.data as ConnectionRow | null) ?? null}
      />
    </AppShell>
  );
}