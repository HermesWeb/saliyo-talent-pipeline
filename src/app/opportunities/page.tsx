import { BriefcaseBusiness, GraduationCap, Handshake, Rocket } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function OpportunitiesPage() {
  return (
    <WorkspacePage
      eyebrow="Your next move"
      title="Opportunities"
      description="Discover projects, roles and experiences that can move your work forward."
      notice="No live listings are being shown yet. Verified opportunities, application workflows and saved listings will be connected to the platform database."
      cards={[
        { eyebrow: "PROJECTS", title: "Creative briefs", description: "Short-term assignments where creators can demonstrate their capabilities.", icon: Rocket, tone: "pink" },
        { eyebrow: "CAREER", title: "Roles & internships", description: "Explore professional opportunities, placements and early-career pathways.", icon: BriefcaseBusiness, tone: "violet" },
        { eyebrow: "LEARNING", title: "Learning & development", description: "Find workshops, mentorship and structured ways to build new skills.", icon: GraduationCap, tone: "cyan" },
        { eyebrow: "NETWORK", title: "Collaborations", description: "Meet potential project partners and build something together.", icon: Handshake, href: "/connections", actionLabel: "Explore connections", tone: "lime" },
      ]}
    />
  );
}
