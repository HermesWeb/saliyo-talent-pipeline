import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SaliyoLogoMark } from "@/components/brand/saliyo-brand";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";
import { createClient } from "@/lib/supabase/server";
import { isProfileComplete, type ProfileRecord } from "@/lib/profile";
import "@/components/profile/profile.css";

export const metadata: Metadata = {
  title: "Complete Your Profile | SALIYO AI",
  description: "Set up your SALIYO Talent Pipeline identity.",
};

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, skills, created_at, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (isProfileComplete(profileData)) {
    redirect("/profile");
  }

  const initialProfile: ProfileRecord = (profileData as ProfileRecord | null) ?? {
    id: user.id,
    username: null,
    display_name: user.email?.split("@")[0] ?? "Member",
    bio: "",
    avatar_url: null,
    skills: [],
  };

  return (
    <div className="onboarding-shell">
      <div className="onboarding-container">
        <div className="onboarding-topbar">
          <Link href="/onboarding" className="onboarding-brand">
            <SaliyoLogoMark />
            <span className="brand-copy">
              <span className="brand-name">
                SALIYO <em>AI</em>
              </span>
              <span className="brand-sub">TALENT PIPELINE</span>
            </span>
          </Link>

          <SignOutButton label="Switch account" />
        </div>

        <main className="onboarding-card">
          <header className="onboarding-header">
            <span className="onboarding-kicker">
              <span className="live-dot" aria-hidden="true" />
              Profile onboarding
            </span>
            <h1>Claim your SALIYO identity</h1>
            <p>
              Pick your unique handle and add your bio and skills so
              collaborators and opportunities can find you.
            </p>
          </header>

          <ProfileEditorForm
            initialProfile={initialProfile}
            mode="onboarding"
          />
        </main>
      </div>
    </div>
  );
}