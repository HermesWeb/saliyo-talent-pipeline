import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { CreatePostWorkspace } from "@/components/feed/create-post-workspace";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create | SALIYO AI",
  description: "Publish a new post to the SALIYO Talent Pipeline.",
};

export default async function CreatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/create");
  }

  return (
    <AppShell>
      <CreatePostWorkspace />
    </AppShell>
  );
}