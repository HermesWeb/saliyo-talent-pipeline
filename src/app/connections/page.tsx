import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { ConnectionsWorkspace } from "@/components/connections/connections-workspace";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeMember,
  type ConnectionRow,
  type MemberSummary,
} from "@/lib/connections";

export const metadata: Metadata = {
  title: "Connections | SALIYO AI",
  description: "Discover people and manage your SALIYO Talent Pipeline network.",
};

export default async function ConnectionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/connections");
  }

  const [membersRes, connectionsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, bio, avatar_url, skills, created_at")
      .neq("id", user.id)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("connections")
      .select("id, requester_id, recipient_id, status, created_at, updated_at")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("updated_at", { ascending: false }),
  ]);

  const initialError =
    membersRes.error?.message ?? connectionsRes.error?.message ?? null;

  const initialMembers: MemberSummary[] = (membersRes.data ?? []).map(
    normalizeMember,
  );
  const initialConnections: ConnectionRow[] = (connectionsRes.data ??
    []) as ConnectionRow[];

  return (
    <AppShell>
      <ConnectionsWorkspace
        currentUserId={user.id}
        initialMembers={initialMembers}
        initialConnections={initialConnections}
        initialError={initialError}
      />
    </AppShell>
  );
}