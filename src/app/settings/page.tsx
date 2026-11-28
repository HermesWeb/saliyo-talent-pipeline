import { Bell, LockKeyhole, Palette, ShieldCheck, UserRound, Wallet } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function SettingsPage() {
  return (
    <WorkspacePage
      eyebrow="Your experience · Your control"
      title="Settings"
      description="Manage your account, privacy, notifications and the way you experience SALIYO AI."
      notice="Authentication, security controls, payment records and preference persistence will be connected to their respective services before launch."
      cards={[
        { eyebrow: "ACCOUNT", title: "Account & profile", description: "Manage your professional identity, profile details and sign-in information.", icon: UserRound, href: "/profile", actionLabel: "View profile", tone: "violet" },
        { eyebrow: "SECURITY", title: "Privacy & security", description: "Manage account protection, sessions and visibility controls.", icon: LockKeyhole, tone: "cyan" },
        { eyebrow: "PREFERENCES", title: "Notifications", description: "Choose which account and community updates you want to receive.", icon: Bell, href: "/notifications", actionLabel: "View notifications", tone: "lime" },
        { eyebrow: "APPEARANCE", title: "Display preferences", description: "Control how the platform looks and how it behaves on your devices.", icon: Palette, tone: "pink" },
        { eyebrow: "PAYMENTS", title: "Tokens & rewards", description: "Review verified reward credits and transaction history when payments are enabled.", icon: Wallet, tone: "violet" },
        { eyebrow: "TRUST", title: "Safety & support", description: "Find safety guidance, report a problem and review platform policies.", icon: ShieldCheck, tone: "cyan" },
      ]}
    />
  );
}
