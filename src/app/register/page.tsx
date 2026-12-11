"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Gift,
  Loader2,
  Mail,
  Sparkles,
} from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";

type FoundingStatus = {
  totalSpots: number;
  claimedSpots: number;
  remainingSpots: number;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 60;

function formatAuthError(rawMessage: string, fallback: string): string {
  const msg = rawMessage.toLowerCase();

  if (
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("over_email_send_rate_limit")
  ) {
    return "We are experiencing high sign-up traffic right now. Please wait a minute and try again.";
  }

  if (
    msg.includes("only request this after") ||
    msg.includes("security purposes")
  ) {
    return "Please wait a moment before requesting another verification email.";
  }

  if (
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    msg.includes("user_already_exists")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (
    msg.includes("invalid email") ||
    msg.includes("unable to validate email")
  ) {
    return "Please enter a valid email address.";
  }

  if (msg.includes("password")) {
    return "Please choose a stronger password (at least 8 characters).";
  }

  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return "Connection issue. Please check your internet and try again.";
  }

  return fallback;
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [foundingStatus, setFoundingStatus] = useState<FoundingStatus | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function loadFoundingStatus() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_founding_50_status");
        if (!active || error || !data) return;

        const row = Array.isArray(data) ? data[0] : data;
        if (
          row &&
          typeof row.total_spots === "number" &&
          typeof row.claimed_spots === "number" &&
          typeof row.remaining_spots === "number"
        ) {
          setFoundingStatus({
            totalSpots: row.total_spots,
            claimedSpots: row.claimed_spots,
            remainingSpots: row.remaining_spots,
          });
        }
      } catch {
        // Keep form usable even if the counter request fails
      }
    }

    void loadFoundingStatus();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = window.setInterval(() => {
      setResendCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const hasOpenFoundingSpots =
    foundingStatus === null || foundingStatus.remainingSpots > 0;

  const foundingProgressPercent = foundingStatus
    ? Math.min(
        100,
        Math.max(
          4,
          Math.round(
            (foundingStatus.claimedSpots / foundingStatus.totalSpots) * 100,
          ),
        ),
      )
    : 4;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setResendNotice(null);

    const trimmedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: trimmedName,
            display_name: trimmedName,
          },
        },
      });

      if (error) {
        setErrorMessage(
          formatAuthError(
            error.message,
            "We couldn't create your account right now. Please try again.",
          ),
        );
        return;
      }

      // Supabase returns an empty identities array when email confirmation is enabled
      // and the email is already registered.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMessage(
          "An account with this email already exists. Try signing in instead.",
        );
        return;
      }

      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }

      setPendingEmail(normalizedEmail);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setErrorMessage(
        "Something went wrong while creating your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingEmail || isResending || resendCooldown > 0) return;
    setIsResending(true);
    setErrorMessage(null);
    setResendNotice(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMessage(
          formatAuthError(
            error.message,
            "Could not resend the verification email right now. Please try again shortly.",
          ),
        );
        return;
      }

      setResendNotice(
        "A fresh verification email has been sent. Check your inbox or spam folder.",
      );
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setErrorMessage("Could not resend the verification email right now.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <AuthShell
      kicker="Join the ecosystem"
      title={pendingEmail ? "Verify your email" : "Create your SALIYO account"}
      subtitle={
        pendingEmail
          ? "One quick step before entering the Talent Pipeline."
          : "Start with your basic details. You will complete your username, skills, and portfolio next."
      }
      footerPrompt="Already have an account?"
      footerLinkText="Sign in"
      footerLinkHref="/login"
    >
      {!pendingEmail ? (
        <div
          className={`founding-banner ${hasOpenFoundingSpots ? "open" : "closed"}`}
          role="status"
        >
          <div className="founding-banner-top">
            <span className="founding-pill">
              <Sparkles size={12} aria-hidden="true" />
              Founding 50 Reward
            </span>

            {foundingStatus ? (
              <span className="founding-counter">
                {hasOpenFoundingSpots ? (
                  <>
                    <span className="live-dot" aria-hidden="true" />
                    <strong>{foundingStatus.remainingSpots}</strong> of{" "}
                    {foundingStatus.totalSpots} spots left
                  </>
                ) : (
                  "All 50 founding spots claimed"
                )}
              </span>
            ) : (
              <span className="founding-counter">
                <span className="live-dot" aria-hidden="true" />
                Limited early access
              </span>
            )}
          </div>

          <p className="founding-copy">
            {hasOpenFoundingSpots ? (
              <>
                <strong>Free launch tokens</strong> for the first 50 sign-ups.
                Your unique early-access code is reserved automatically when you
                create your account.
              </>
            ) : (
              <>
                The Founding 50 spots are full, but you can still join the
                Talent Pipeline and start building your profile today.
              </>
            )}
          </p>

          {foundingStatus ? (
            <div className="founding-meter" aria-hidden="true">
              <span style={{ width: `${foundingProgressPercent}%` }} />
            </div>
          ) : null}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {resendNotice ? (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{resendNotice}</span>
        </div>
      ) : null}

      {pendingEmail ? (
        <div className="auth-verification-box">
          <div className="auth-verification-icon" aria-hidden="true">
            <Mail size={22} />
          </div>
          <h2>Check your inbox</h2>
          <p>
            We sent a verification link to <strong>{pendingEmail}</strong>. Open
            the link to confirm your account and activate your session. If you
            don&apos;t see it within a minute, check your spam or promotions
            folder.
          </p>
          {hasOpenFoundingSpots ? (
            <div className="founding-reserved-note">
              <Gift size={16} aria-hidden="true" />
              <span>
                Confirm your email to lock in your <strong>Founding 50</strong>{" "}
                early-access code and free launch tokens.
              </span>
            </div>
          ) : null}
          <div className="auth-verification-actions">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={handleResendVerification}
              disabled={isResending || resendCooldown > 0}
            >
              {isResending ? (
                <>
                  <Loader2
                    size={14}
                    className="auth-spin"
                    aria-hidden="true"
                  />
                  Resending...
                </>
              ) : resendCooldown > 0 ? (
                `Resend email in ${resendCooldown}s`
              ) : (
                "Resend verification email"
              )}
            </button>
            <Link href="/login" className="btn btn-primary">
              Go to sign in
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="register-name">Full name</label>
            <input
              id="register-name"
              type="text"
              className="auth-input"
              placeholder="e.g. Amara Okeke"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="register-email">Email address</label>
            <input
              id="register-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="register-password">Password</label>
            <div className="auth-input-wrap">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                className="auth-input has-toggle"
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                className="auth-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <span className="auth-hint">
              Use at least 8 characters. You will choose your @username during
              onboarding.
            </span>
          </div>

          <div className="auth-field">
            <label htmlFor="register-confirm-password">Confirm password</label>
            <input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              className="auth-input"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                Creating account...
              </>
            ) : (
              <>
                {hasOpenFoundingSpots
                  ? "Create account & claim free tokens"
                  : "Create account"}
                <ArrowRight size={15} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}