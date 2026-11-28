import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Set New Password | SALIYO AI",
  description: "Set a new password for your SALIYO Talent Pipeline account.",
};

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AuthShell
      kicker="Security update"
      title={user ? "Choose a new password" : "Recovery link expired"}
      subtitle={
        user
          ? "Enter your new password below to regain full access to your SALIYO account."
          : "This password recovery session is missing or has expired."
      }
      footerPrompt="Ready to sign in?"
      footerLinkText="Go to sign in"
      footerLinkHref="/login"
    >
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="auth-verification-box">
          <div className="auth-alert error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>
              Request a fresh password reset email and open the link in this
              browser.
            </span>
          </div>
          <div className="auth-verification-actions">
            <Link href="/forgot-password" className="btn btn-primary">
              Request new reset link
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
}