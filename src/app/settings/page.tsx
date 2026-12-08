import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import { SettingsView } from "@/components/settings/settings-view";
import type { ProfileRecord } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import "@/components/settings/settings.css";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Manage your SALIYO AI account, password, Founding 50 rewards, and workspace preferences.",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AppShell>
        <div className="settings-page">
          <header className="settings-header">
            <span className="settings-eyebrow">
              <span className="live-dot" aria-hidden="true" />
              YOUR EXPERIENCE · YOUR CONTROL
            </span>
            <h1>Settings</h1>
            <p>
              Sign in to manage your SALIYO profile, security, and Founding 50
              reward code.
            </p>
          </header>

          <section className="settings-guest-card">
            <span className="settings-icon" aria-hidden="true">
              <Lock size={19} />
            </span>
            <h2>Sign in to access your settings</h2>
            <p>
              Create an account or sign in to update your password, check your
              Founding 50 code, and customize your workspace.
            </p>
            <div className="settings-guest-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login?next=/settings" className="btn btn-subtle">
                Sign in
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, skills, is_verified, verified_at, verified_until, subscription_status, is_founding_member, founding_rank, early_access_code, created_at, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const profile: ProfileRecord = (profileData as ProfileRecord | null) ?? {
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

  return (
    <AppShell>
      <SettingsView profile={profile} email={user.email ?? null} />
    </AppShell>
  );
}