import Link from "next/link";
import type { ReactNode } from "react";
import { SaliyoLogoMark } from "@/components/brand/saliyo-brand";
import "./auth.css";

type AuthShellProps = {
  kicker: string;
  title: string;
  subtitle: string;
  footerPrompt?: string;
  footerLinkText?: string;
  footerLinkHref?: string;
  children: ReactNode;
};

export function AuthShell({
  kicker,
  title,
  subtitle,
  footerPrompt,
  footerLinkText,
  footerLinkHref,
  children,
}: AuthShellProps) {
  return (
    <div className="auth-video-page">
      <video
        className="auth-bg-video"
        src="/videos/hero-ambient.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      <div className="auth-bg-scrim" aria-hidden="true" />

      <div className="auth-shell">
        <div className="auth-container">
          <Link href="/" className="auth-brand-link">
            <SaliyoLogoMark />
            <span className="brand-copy">
              <span className="brand-name">
                SALIYO <em>AI</em>
              </span>
              <span className="brand-sub">TALENT PIPELINE</span>
            </span>
          </Link>

          <main className="auth-card">
            <header className="auth-header">
              <span className="auth-kicker">
                <span className="live-dot" aria-hidden="true" />
                {kicker}
              </span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </header>

            {children}

            {footerPrompt && footerLinkText && footerLinkHref ? (
              <footer className="auth-footer">
                {footerPrompt}{" "}
                <Link href={footerLinkHref} className="auth-inline-link">
                  {footerLinkText}
                </Link>
              </footer>
            ) : null}
          </main>
        </div>
      </div>
    </div>
  );
}