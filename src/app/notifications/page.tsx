import WorkspacePage from "@/components/pages/workspace-page";

export default function NotificationsPage() {
  return (
    <WorkspacePage
      eyebrow="Stay in the loop"
      title="Notifications"
      description="Updates about your profile, communities, conversations and opportunities will appear here."
      notice="The notification feed is not connected yet. The notification badge has therefore been removed instead of showing a fabricated count."
      emptyState={{
        title: "You're all caught up.",
        description: "When there is new activity on your account, it will be collected here. Notification preferences will be available in Settings.",
        action: { label: "Manage preferences", href: "/settings" },
      }}
    />
  );
}
