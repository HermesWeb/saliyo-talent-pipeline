import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { ProfileView } from "@/components/profile/profile-view";
import { normalizeFeedPost, type RawPostRow } from "@/lib/feed";
import type { ProfileRecord } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My Profile | SALIYO AI",
  description: "Manage your SALIYO Talent Pipeline professional profile.",
};

type ProfilePageProps = {
  searchParams: Promise<{ verified?: string }>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const [profileRes, postsRes, followersRes, connectionsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, username, display_name, bio, avatar_url, skills, is_verified, verified_at, verified_until, subscription_status, is_founding_member, founding_rank, early_access_code, created_at, updated_at",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("posts")
      .select(
        "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, post_reactions(user_id, reaction), comments(id)",
      )
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("follows")
      .select("id", { count: "exact", head: true })
      .eq("following_id", user.id),
    supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
  ]);

  const initialProfile: ProfileRecord = (profileRes.data as ProfileRecord | null) ?? {
    id: user.id,
    username: null,
    display_name: user.email?.split("@")[0] ?? "Member",
    bio: "",
    avatar_url: null,
    skills: [],
    is_verified: false,
    is_founding_member: false,
    founding_rank: null,
    early_access_code: null,
  };

  const authorSummary = {
    id: initialProfile.id,
    username: initialProfile.username,
    display_name: initialProfile.display_name,
    avatar_url: initialProfile.avatar_url,
    is_verified: initialProfile.is_verified,
    verified_until: initialProfile.verified_until,
  };

  const initialPosts = ((postsRes.data ?? []) as RawPostRow[]).map((row) =>
    normalizeFeedPost({ ...row, author: authorSummary }, user.id),
  );

  const initialNotice =
    params.verified === "success"
      ? "Payment received! Your SALIYO Verified badge is now active."
      : null;

  const initialError =
    params.verified === "failed"
      ? "Verification payment was not completed. No badge was activated — you can try again anytime."
      : null;

  return (
    <AppShell>
      <ProfileView
        initialProfile={initialProfile}
        isOwnProfile
        viewerId={user.id}
        email={user.email ?? null}
        initialPosts={initialPosts}
        initialFollowerCount={followersRes.count ?? 0}
        initialConnectionCount={connectionsRes.count ?? 0}
        initialNotice={initialNotice}
        initialError={initialError}
      />
    </AppShell>
  );
}