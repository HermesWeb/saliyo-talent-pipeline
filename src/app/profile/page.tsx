import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { ProfileView } from "@/components/profile/profile-view";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRecord } from "@/lib/profile";

export const metadata: Metadata = {
  title: "My Profile | SALIYO AI",
  description: "Manage your SALIYO Talent Pipeline professional profile.",
};

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, skills, created_at, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const initialProfile: ProfileRecord = (profileData as ProfileRecord | null) ?? {
    id: user.id,
    username: null,
    display_name: user.email?.split("@")[0] ?? "Member",
    bio: "",
    avatar_url: null,
    skills: [],
  };

  return (
    <AppShell>
      <ProfileView
        initialProfile={initialProfile}
        email={user.email ?? null}
      />
    </AppShell>
  );
}