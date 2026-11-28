"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  PencilLine,
  Sparkles,
  UserCheck,
  AlertCircle,
} from "lucide-react";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";
import {
  calculateProfileStrength,
  getInitials,
  isProfileComplete,
  type ProfileRecord,
} from "@/lib/profile";
import "./profile.css";

type ProfileViewProps = {
  initialProfile: ProfileRecord;
  email: string | null;
};

export function ProfileView({ initialProfile, email }: ProfileViewProps) {
  const [profile, setProfile] = useState<ProfileRecord>(initialProfile);
  const [isEditing, setIsEditing] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const complete = isProfileComplete(profile);
  const strength = calculateProfileStrength(profile);
  const initials = getInitials(profile.display_name);

  const joinedLabel = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <div className="profile-page">
      {savedNotice ? (
        <div className="profile-alert success" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      <section className="profile-hero-card">
        <div className="profile-hero-top">
          <div className="profile-identity">
            <span className="avatar violet profile-avatar-lg">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="avatar-img"
                />
              ) : (
                initials
              )}
            </span>
            <div className="profile-identity-copy">
              <h1>{profile.display_name}</h1>
              <div className="profile-handle-row">
                <span>
                  {profile.username ? `@${profile.username}` : email ?? "No handle yet"}
                </span>
                {joinedLabel ? <span>· Joined {joinedLabel}</span> : null}
                <span
                  className={`profile-pill ${complete ? "complete" : "incomplete"}`}
                >
                  {complete ? (
                    <>
                      <UserCheck size={11} aria-hidden="true" />
                      Active identity
                    </>
                  ) : (
                    <>
                      <AlertCircle size={11} aria-hidden="true" />
                      Handle needed
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="profile-hero-actions">
            {!complete && !isEditing ? (
              <Link href="/onboarding" className="btn btn-primary">
                <Sparkles size={14} aria-hidden="true" />
                Finish onboarding
              </Link>
            ) : null}
            <button
              type="button"
              className={`btn ${isEditing ? "btn-subtle" : "btn-primary"}`}
              onClick={() => {
                setSavedNotice(null);
                setIsEditing((current) => !current);
              }}
            >
              <PencilLine size={14} aria-hidden="true" />
              {isEditing ? "Close editor" : "Edit profile"}
            </button>
          </div>
        </div>

        {profile.bio ? (
          <p className="profile-bio-text">{profile.bio}</p>
        ) : (
          <p className="profile-bio-empty">
            No bio yet. Add a concise introduction so collaborators and
            opportunities understand what you do.
          </p>
        )}

        <div className="profile-strength-box">
          <div className="profile-strength-head">
            <span>Profile strength</span>
            <strong>{strength}%</strong>
          </div>
          <div className="profile-strength-track">
            <div
              className="profile-strength-fill"
              style={{ width: `${strength}%` }}
            />
          </div>
        </div>
      </section>

      {isEditing ? (
        <section className="profile-section-card">
          <div className="profile-section-head">
            <h2>Edit your profile</h2>
            <span>Saved directly to Supabase</span>
          </div>
          <ProfileEditorForm
            initialProfile={profile}
            mode="edit"
            onCancel={() => setIsEditing(false)}
            onSaved={(updated) => {
              setProfile(updated);
              setIsEditing(false);
              setSavedNotice("Your profile changes have been saved.");
            }}
          />
        </section>
      ) : (
        <section className="profile-section-card">
          <div className="profile-section-head">
            <h2>Skills & niches</h2>
            <span>{profile.skills.length} listed</span>
          </div>

          {profile.skills.length > 0 ? (
            <div className="skills-chip-list">
              {profile.skills.map((skill) => (
                <span className="skill-chip" key={skill}>
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="profile-bio-empty">
              You have not added any skills yet. Click Edit profile to tag your
              strengths.
            </p>
          )}
        </section>
      )}
    </div>
  );
}