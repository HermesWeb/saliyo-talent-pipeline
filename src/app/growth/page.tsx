import { BookOpen, Compass, Goal, TrendingUp } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function GrowthPage() {
  return (
    <WorkspacePage
      eyebrow="Your growth centre"
      title="Grow with intention"
      description="Small, deliberate steps that make your skills easier to see, trust and work with."
      primaryAction={{ label: "Start with a task", href: "/tasks" }}
      notice="Personalized growth insights and milestone tracking are launching soon. Keep building your profile and sharing your progress in the feed in the meantime."
      cards={[
        { eyebrow: "PATHWAY 01", title: "Build a stronger portfolio", description: "Turn selected work into clear case studies that explain your thinking and contribution.", icon: BookOpen, tone: "violet" },
        { eyebrow: "PATHWAY 02", title: "Develop a skill", description: "Choose a capability, practise it through a focused deliverable and review the result.", icon: TrendingUp, tone: "lime" },
        { eyebrow: "PATHWAY 03", title: "Meet collaborators", description: "Build a professional network by contributing to communities and shared projects.", icon: Compass, href: "/communities", actionLabel: "Find your circle", tone: "cyan" },
        { eyebrow: "WEEKLY PRACTICE", title: "Set one clear goal", description: "Choose one outcome you can complete this week and make the progress visible.", icon: Goal, href: "/tasks", actionLabel: "View daily tasks", tone: "pink" },
      ]}
    />
  );
}
