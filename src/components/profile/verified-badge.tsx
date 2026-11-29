import { BadgeCheck } from "lucide-react";

type VerifiedBadgeProps = {
  size?: number;
  label?: string;
};

export function VerifiedBadge({
  size = 18,
  label = "Verified SALIYO member",
}: VerifiedBadgeProps) {
  return (
    <span
      className="saliyo-verified-badge"
      title={label}
      aria-label={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#a78bfa",
        filter: "drop-shadow(0 0 8px rgba(139, 92, 246, 0.55))",
        flex: "0 0 auto",
      }}
    >
      <BadgeCheck size={size} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}