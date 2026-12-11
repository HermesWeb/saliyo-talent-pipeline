import { BriefcaseBusiness, Code2, Palette, Users } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function CommunitiesPage() {
  return (
    <WorkspacePage
      eyebrow="Find your people"
      title="Communities"
      description="Join a circle around your craft, your curiosity or the kind of future you want to build."
      notice="Niche communities are opening in our next rollout. While we shape the first spaces with our Founding 50, introduce yourself in the feed and connect with members in your field."
      cards={[
        { eyebrow: "CREATIVE INDUSTRIES", title: "Creative Media & Entertainment", description: "A home for filmmakers, editors, photographers, performers and creative producers.", icon: Palette, tone: "pink" },
        { eyebrow: "BUILDERS", title: "Technology & Product", description: "For developers, product thinkers, designers and people building digital solutions.", icon: Code2, tone: "cyan" },
        { eyebrow: "CAREER & PROJECTS", title: "Opportunities & Collaboration", description: "Connect around briefs, shared projects, internships and professional growth.", icon: BriefcaseBusiness, tone: "lime" },
        { eyebrow: "NETWORK", title: "General Pipeline", description: "Meet members across disciplines, share progress and exchange useful feedback.", icon: Users, tone: "violet" },
      ]}
    />
  );
}
