import { BookOpenCheck, Clapperboard, FileCheck2, Trophy } from "lucide-react";
import WorkspacePage from "@/components/pages/workspace-page";

export default function TasksPage() {
  return (
    <WorkspacePage
      eyebrow="Build your proof of work"
      title="Daily Tasks"
      description="Practical challenges designed to help you turn what you know into visible work."
      notice="Daily Tasks and SALIYO Token rewards unlock with our upcoming token launch. Founding 50 members already have their launch drop reserved — view your early-access code in Profile or Settings."
      cards={[
        { eyebrow: "PORTFOLIO CHALLENGE", title: "Create a case study", description: "Choose one project, explain the problem, show your process and document the outcome.", icon: BookOpenCheck, tone: "violet" },
        { eyebrow: "CREATIVE CHALLENGE", title: "Make something original", description: "Create a short visual, written or audiovisual piece around a clear brief.", icon: Clapperboard, tone: "pink" },
        { eyebrow: "SKILL EVIDENCE", title: "Demonstrate a skill", description: "Submit a focused piece of work that makes one capability easy to evaluate.", icon: FileCheck2, tone: "cyan" },
        { eyebrow: "PROGRESS", title: "Build a consistent record", description: "Track completed work and approved feedback as your activity history develops.", icon: Trophy, tone: "lime" },
      ]}
    />
  );
}
