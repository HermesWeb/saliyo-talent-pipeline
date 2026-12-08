import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import {
  NotificationsView,
  type NotificationRecord,
} from "@/components/notifications/notifications-view";
import { createClient } from "@/lib/supabase/server";
import "@/components/notifications/notifications.css";

export const metadata: Metadata = {
  title: "Notifications | SALIYO AI",
  description:
    "View your Founding 50 early-access code, rewards, and SALIYO account updates.",
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AppShell>
        <div className="notif-page">
          <header className="notif-header">
            <div className="notif-header-copy">
              <span className="notif-eyebrow">
                <span className="live-dot" aria-hidden="true" />
                STAY IN THE LOOP
              </span>
              <h1>Notifications</h1>
              <p>
                Sign in to view your Founding 50 code, rewards, and community
                alerts.
              </p>
            </div>
          </header>

          <section className="notif-empty-card">
            <div className="notif-empty-icon" aria-hidden="true">
              <Lock size={20} />
            </div>
            <h2>Sign in to view your notifications</h2>
            <p>
              Founding 50 members automatically receive their unique free launch
              token code here right after signing up.
            </p>
            <div className="notif-empty-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login?next=/notifications" className="btn btn-subtle">
                Sign in
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  const { data } = await supabase
    .from("notifications")
    .select(
      "id, user_id, type, title, body, metadata, action_url, read_at, created_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const initialNotifications = (data ?? []) as NotificationRecord[];

  return (
    <AppShell>
      <NotificationsView
        initialNotifications={initialNotifications}
        userId={user.id}
      />
    </AppShell>
  );
}