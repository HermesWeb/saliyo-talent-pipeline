import WorkspacePage from "@/components/pages/workspace-page";

export default function MessagesPage() {
  return (
    <WorkspacePage
      eyebrow="Private conversations"
      title="Messages"
      description="Your conversations, project discussions and meaningful connections belong here."
      primaryAction={{ label: "Explore connections", href: "/connections" }}
      notice="Messaging is not connected to a live account service yet. No unread message count is displayed until real message data is available."
      emptyState={{
        title: "Your inbox is ready for its first conversation.",
        description: "When messaging is enabled, approved conversations will appear here. Start by discovering people and managing your connection requests.",
        action: { label: "Go to Connections", href: "/connections" },
      }}
    />
  );
}
