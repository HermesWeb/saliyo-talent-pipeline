"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Loader2, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage(
        "Please enter the email address associated with your account.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo },
      );

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSentToEmail(normalizedEmail);
    } catch {
      setErrorMessage("Could not send the recovery email. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      kicker="Account recovery"
      title={sentToEmail ? "Check your inbox" : "Reset your password"}
      subtitle={
        sentToEmail
          ? "We have sent password recovery instructions if an account matches that email."
          : "Enter your account email and we will send you a secure link to choose a new password."
      }
      footerPrompt="Remembered your password?"
      footerLinkText="Back to sign in"
      footerLinkHref="/login"
    >
      {errorMessage ? (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {sentToEmail ? (
        <div className="auth-verification-box">
          <div className="auth-verification-icon" aria-hidden="true">
            <Mail size={22} />
          </div>
          <h2>Recovery email sent</h2>
          <p>
            If an account exists for <strong>{sentToEmail}</strong>, you will
            receive a reset link shortly. Open it in this browser to set a new
            password.
          </p>
          <div className="auth-verification-actions">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={() => {
                setSentToEmail(null);
                setErrorMessage(null);
              }}
            >
              Use a different email
            </button>
            <Link href="/login" className="btn btn-primary">
              Return to sign in
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="forgot-email">Email address</label>
            <input
              id="forgot-email"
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

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="auth-spin" aria-hidden="true" />
                Sending link...
              </>
            ) : (
              <>
                Send reset link
                <ArrowRight size={15} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}