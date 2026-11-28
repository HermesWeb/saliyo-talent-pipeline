import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import AppShell from "@/components/layout/app-shell";

type WorkspaceCard = {
  eyebrow: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  href?: string;
  actionLabel?: string;
  tone?: "violet" | "lime" | "cyan" | "pink";
};

type WorkspacePageProps = {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction?: { label: string; href: string };
  cards?: WorkspaceCard[];
  notice?: string;
  emptyState?: {
    title: string;
    description: string;
    action?: { label: string; href: string };
  };
};

export default function WorkspacePage({
  eyebrow,
  title,
  description,
  primaryAction,
  cards = [],
  notice,
  emptyState,
}: WorkspacePageProps) {
  return (
    <AppShell>
      <div className="workspace-page">
        <header className="workspace-heading">
          <div className="workspace-heading-copy">
            <div className="workspace-eyebrow">
              <span className="workspace-eyebrow-mark"><Sparkles size={13} /></span>
              {eyebrow}
            </div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {primaryAction ? (
            <Link className="btn btn-primary workspace-primary-action" href={primaryAction.href}>
              {primaryAction.label} <ArrowUpRight size={15} />
            </Link>
          ) : null}
        </header>

        {notice ? (
          <div className="workspace-notice" role="note">
            <span className="workspace-notice-dot" />
            <p>{notice}</p>
          </div>
        ) : null}

        {cards.length > 0 ? (
          <section className="workspace-card-grid" aria-label={`${title} sections`}>
            {cards.map((card) => {
              const Icon = card.icon ?? Sparkles;
              const content = (
                <>
                  <span className={`workspace-card-icon ${card.tone ?? "violet"}`}>
                    <Icon size={19} />
                  </span>
                  <span className="workspace-card-eyebrow">{card.eyebrow}</span>
                  <strong>{card.title}</strong>
                  <span className="workspace-card-description">{card.description}</span>
                  {card.actionLabel ? (
                    <span className="workspace-card-action">
                      {card.actionLabel} <ArrowUpRight size={14} />
                    </span>
                  ) : null}
                </>
              );

              return card.href ? (
                <Link className="workspace-card" href={card.href} key={card.title}>
                  {content}
                </Link>
              ) : (
                <article className="workspace-card" key={card.title}>
                  {content}
                </article>
              );
            })}
          </section>
        ) : null}

        {emptyState ? (
          <section className="workspace-empty-state">
            <span className="workspace-empty-icon"><Sparkles size={22} /></span>
            <div>
              <span className="workspace-empty-label">YOUR SPACE</span>
              <h2>{emptyState.title}</h2>
              <p>{emptyState.description}</p>
              {emptyState.action ? (
                <Link className="btn btn-subtle" href={emptyState.action.href}>
                  {emptyState.action.label} <ArrowUpRight size={14} />
                </Link>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
