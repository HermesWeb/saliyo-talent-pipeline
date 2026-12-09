"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Gift,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageCircle,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useUnreadCounts } from "@/components/providers/unread-count-provider";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import {
  calculateProfileStrength,
  getInitials,
  isProfileComplete,
  isProfileVerified,
  type ProfileRecord,
} from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import "./settings.css";

type SettingsViewProps = {
  profile: ProfileRecord;
  email: string | null;
};

export function SettingsView({ profile, email }: SettingsViewProps) {
  const { isSigningOut, signOut } = useAuth();
  const { notifications: unreadNotifications, messages: unreadMessages } =
    useUnreadCounts();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const complete = isProfileComplete(profile);
  const verified = isProfileVerified(profile);
  const strength = calculateProfileStrength(profile);
  const isFoundingMember = Boolean(profile.is_founding_member);
  const rankLabel = profile.founding_rank
    ? `#${String(profile.founding_rank).padStart(2, "0")} of 50`
    : "Founding 50";

  async function handleCopyCode() {
    if (!profile.early_access_code) return;
    try {
      await navigator.clipboard.writeText(profile.early_access_code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setIsUpdatingPassword(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setPasswordError(error.message);
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice("Your password has been updated.");
    } catch {
      setPasswordError("Could not update your password right now.");
    } finally {
      setIsUpdatingPassword(false);
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-header">
        <span className="settings-eyebrow">
          <span className="live-dot" aria-hidden="true" />
          YOUR EXPERIENCE · YOUR CONTROL
        </span>
        <h1>Settings</h1>
        <p>
          Manage your SALIYO identity, password, Founding 50 rewards, and
          account activity.
        </p>
      </header>

      <section className="settings-card" aria-label="Account and identity">
        <div className="settings-card-head">
          <div className="settings-card-title">
            <span className="settings-icon" aria-hidden="true">
              <UserRound size={18} />
            </span>
            <div>
              <h2>Account &amp; profile</h2>
              <p>Your public handle, sign-in email, and profile momentum.</p>
            </div>
          </div>

          <Link
            href={complete ? "/profile" : "/onboarding"}
            className="btn btn-primary"
          >
            {complete ? "Manage profile" : "Complete onboarding"}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="settings-identity-row">
          <div className="settings-identity-left">
            <span className="avatar violet settings-avatar">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="avatar-img"
                />
              ) : (
                getInitials(profile.display_name)
              )}
            </span>
            <div className="settings-identity-meta">
              <strong>
                {profile.display_name}{" "}
                {verified ? <VerifiedBadge size={14} /> : null}
              </strong>
              <span>
                {profile.username ? `@${profile.username}` : "No handle yet"} ·{" "}
                {email ?? "Authenticated account"}
              </span>
            </div>
          </div>

          <Link href="/profile" className="btn btn-subtle">
            View profile
          </Link>
        </div>

        <div className="settings-meta-grid">
          <div className="settings-meta-box">
            <span>Profile strength</span>
            <strong>{strength}% complete</strong>
          </div>
          <div className="settings-meta-box">
            <span>Verification badge</span>
            <strong>{verified ? "Active" : "Standard member"}</strong>
          </div>
        </div>
      </section>

      <section
        className={`settings-card ${isFoundingMember ? "founding" : ""}`}
        aria-label="Tokens and rewards"
      >
        <div className="settings-card-head">
          <div className="settings-card-title">
            <span className="settings-icon" aria-hidden="true">
              <Gift size={18} />
            </span>
            <div>
              <h2>Tokens &amp; rewards</h2>
              <p>
                {isFoundingMember
                  ? "Your Founding 50 free launch token allocation is locked in."
                  : "Token balances and reward history will appear here once tokens launch."}
              </p>
            </div>
          </div>
        </div>

        {isFoundingMember && profile.early_access_code ? (
          <>
            <div className="settings-meta-grid">
              <div className="settings-meta-box">
                <span>Cohort status</span>
                <strong>Founding Member · {rankLabel}</strong>
              </div>
              <div className="settings-meta-box">
                <span>Launch reward</span>
                <strong>Free launch tokens reserved</strong>
              </div>
            </div>

            <div className="settings-code-bar">
              <div>
                <span>Private early-access code</span>
                <code>{profile.early_access_code}</code>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCopyCode}
              >
                {copiedCode ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={13} aria-hidden="true" />
                    Copy code
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <div className="settings-meta-box">
            <span>Reward status</span>
            <strong>
              Token drops and task rewards will activate in upcoming releases.
            </strong>
          </div>
        )}
      </section>

      <section className="settings-card" aria-label="Security and password">
        <div className="settings-card-head">
          <div className="settings-card-title">
            <span className="settings-icon" aria-hidden="true">
              <LockKeyhole size={18} />
            </span>
            <div>
              <h2>Security &amp; password</h2>
              <p>Update your account password or sign out of this device.</p>
            </div>
          </div>
        </div>

        {passwordError ? (
          <div className="settings-alert error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{passwordError}</span>
          </div>
        ) : null}

        {passwordNotice ? (
          <div className="settings-alert success" role="status">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{passwordNotice}</span>
          </div>
        ) : null}

        <form onSubmit={handlePasswordSubmit} className="settings-form" noValidate>
          <div className="settings-field-grid">
            <div className="settings-field">
              <label htmlFor="settings-new-password">New password</label>
              <div className="settings-input-wrap">
                <input
                  id="settings-new-password"
                  type={showPassword ? "text" : "password"}
                  className="settings-input has-toggle"
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={isUpdatingPassword}
                  required
                />
                <button
                  type="button"
                  className="settings-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="settings-field">
              <label htmlFor="settings-confirm-password">Confirm password</label>
              <input
                id="settings-confirm-password"
                type={showPassword ? "text" : "password"}
                className="settings-input"
                placeholder="Re-enter new password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={isUpdatingPassword}
                required
              />
            </div>
          </div>

          <div className="settings-actions-row">
            <button
              type="button"
              className="btn settings-danger-btn"
              onClick={signOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <>
                  <Loader2 size={14} className="settings-spin" aria-hidden="true" />
                  Signing out...
                </>
              ) : (
                <>
                  <LogOut size={14} aria-hidden="true" />
                  Sign out
                </>
              )}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isUpdatingPassword}
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 size={14} className="settings-spin" aria-hidden="true" />
                  Updating...
                </>
              ) : (
                "Update password"
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="settings-card" aria-label="Activity and support">
        <div className="settings-card-head">
          <div className="settings-card-title">
            <span className="settings-icon" aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <div>
              <h2>Inbox &amp; support</h2>
              <p>Jump straight to your live notifications and conversations.</p>
            </div>
          </div>
        </div>

        <div className="settings-actions-row">
          <div className="settings-guest-actions" style={{ marginTop: 0 }}>
            <Link href="/notifications" className="btn btn-subtle">
              <Bell size={14} aria-hidden="true" />
              Notifications
              {unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
            </Link>
            <Link href="/messages" className="btn btn-subtle">
              <MessageCircle size={14} aria-hidden="true" />
              Messages
              {unreadMessages > 0 ? ` (${unreadMessages})` : ""}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}