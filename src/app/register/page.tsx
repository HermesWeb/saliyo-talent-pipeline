"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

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

    if (!normalizedEmail) {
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
        setErrorMessage(error.message);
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
    } catch {
      setErrorMessage(
        "Something went wrong while creating your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingEmail) return;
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
        setErrorMessage(error.message);
        return;
      }

      setResendNotice("A fresh verification email has been sent.");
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
            the link to confirm your account and activate your session.
          </p>
          <div className="auth-verification-actions">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={handleResendVerification}
              disabled={isResending}
            >
              {isResending ? (
                <>
                  <Loader2 size={14} className="auth-spin" aria-hidden="true" />
                  Resending...
                </>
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
                Create account
                <ArrowRight size={15} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}