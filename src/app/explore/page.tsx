import { Camera, Code2, Compass, Music2, Palette, PenTool } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function ExplorePage() {
  return (
    <WorkspacePage
      eyebrow="Talent showcase"
      title="Explore the Pipeline"
      description="Find people, disciplines and creative work worth paying attention to."
      notice="Search, niche filters and member recommendations will use real profile data after the discovery service is connected."
      cards={[
        { eyebrow: "NICHE", title: "Design & visual arts", description: "Graphic design, illustration, UI/UX, animation and visual communication.", icon: Palette, tone: "pink" },
        { eyebrow: "NICHE", title: "Technology & product", description: "Software development, product design, data, AI and digital innovation.", icon: Code2, tone: "cyan" },
        { eyebrow: "NICHE", title: "Film & photography", description: "Filmmakers, editors, photographers, cinematographers and storytellers.", icon: Camera, tone: "violet" },
        { eyebrow: "NICHE", title: "Music & performance", description: "Musicians, producers, performers, dancers and sound professionals.", icon: Music2, tone: "lime" },
        { eyebrow: "NICHE", title: "Writing & communication", description: "Writers, strategists, presenters, journalists and communicators.", icon: PenTool, tone: "pink" },
        { eyebrow: "DISCOVER", title: "Explore communities", description: "Find a circle built around your craft, curiosity or next big idea.", icon: Compass, href: "/communities", actionLabel: "View communities", tone: "violet" },
      ]}
    />
  );
}
