import { Award, Brush, Code2, Users } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function PoolPage() {
  return (
    <WorkspacePage
      eyebrow="Community pulse"
      title="The Pool"
      description="A shared talent space where skill, consistency and contribution can be discovered."
      primaryAction={{ label: "Explore talent", href: "/explore" }}
      notice="Talent rankings and activity scores will become live when member profiles and platform activity are connected."
      cards={[
        { eyebrow: "TALENT SHOWCASE", title: "Top performers", description: "Discover members whose work and contributions stand out across the Pipeline.", icon: Award, href: "/explore", actionLabel: "Browse talent", tone: "lime" },
        { eyebrow: "CREATIVE NICHE", title: "Design & visual arts", description: "Explore illustrators, designers, photographers and visual storytellers.", icon: Brush, href: "/explore", actionLabel: "Explore niche", tone: "pink" },
        { eyebrow: "TECH & PRODUCT", title: "Builders and developers", description: "Find people working across software, product, data and emerging technology.", icon: Code2, href: "/explore", actionLabel: "Explore niche", tone: "cyan" },
        { eyebrow: "COMMUNITY", title: "Shared progress", description: "Meet people who are learning, building and collaborating in public.", icon: Users, href: "/communities", actionLabel: "Find a community", tone: "violet" },
      ]}
    />
  );
}
