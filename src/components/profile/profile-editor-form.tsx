"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_BIO_LENGTH,
  MAX_SKILLS,
  SUGGESTED_SKILLS,
  getInitials,
  isValidAvatarUrl,
  normalizeUsername,
  validateUsername,
  type ProfileRecord,
} from "@/lib/profile";
import "./profile.css";

type ProfileEditorFormProps = {
  initialProfile: ProfileRecord;
  mode: "onboarding" | "edit";
  onCancel?: () => void;
  onSaved?: (updated: ProfileRecord) => void;
};

type UsernameStatus = "idle" | "checking" | "available" | "taken";

export function ProfileEditorForm({
  initialProfile,
  mode,
  onCancel,
  onSaved,
}: ProfileEditorFormProps) {
  const router = useRouter();
  const { refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(
    initialProfile.display_name ?? "",
  );
  const [username, setUsername] = useState(initialProfile.username ?? "");
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatar_url ?? "");
  const [skills, setSkills] = useState<string[]>(initialProfile.skills ?? []);
  const [skillDraft, setSkillDraft] = useState("");

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [usernameFeedback, setUsernameFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (checkTimerRef.current) {
        clearTimeout(checkTimerRef.current);
      }
    };
  }, []);

  function handleUsernameChange(rawValue: string) {
    const cleaned = normalizeUsername(rawValue);
    setUsername(cleaned);
    setErrorMessage(null);

    if (checkTimerRef.current) {
      clearTimeout(checkTimerRef.current);
    }

    const validationError = validateUsername(cleaned);
    if (!cleaned) {
      setUsernameStatus("idle");
      setUsernameFeedback(null);
      return;
    }

    if (validationError) {
      setUsernameStatus("idle");
      setUsernameFeedback(validationError);
      return;
    }

    if (cleaned === initialProfile.username) {
      setUsernameStatus("available");
      setUsernameFeedback("This is your current username.");
      return;
    }

    setUsernameStatus("checking");
    setUsernameFeedback("Checking availability...");
    const requestId = ++checkRequestIdRef.current;

    checkTimerRef.current = setTimeout(async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("profiles")
          .select("id")
          .eq("username", cleaned)
          .neq("id", initialProfile.id)
          .maybeSingle();

        if (requestId !== checkRequestIdRef.current) return;

        if (error) {
          setUsernameStatus("idle");
          setUsernameFeedback(null);
          return;
        }

        if (data) {
          setUsernameStatus("taken");
          setUsernameFeedback(`@${cleaned} is already taken.`);
        } else {
          setUsernameStatus("available");
          setUsernameFeedback(`@${cleaned} is available.`);
        }
      } catch {
        if (requestId !== checkRequestIdRef.current) return;
        setUsernameStatus("idle");
        setUsernameFeedback(null);
      }
    }, 380);
  }

  function addSkill(rawSkill: string) {
    const cleaned = rawSkill.trim().replace(/\s+/g, " ");
    if (!cleaned) return;
    if (skills.length >= MAX_SKILLS) {
      setErrorMessage(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }
    const alreadyExists = skills.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase(),
    );
    if (alreadyExists) {
      setSkillDraft("");
      return;
    }

    setErrorMessage(null);
    setSkills((current) => [...current, cleaned]);
    setSkillDraft("");
  }

  function removeSkill(target: string) {
    setSkills((current) => current.filter((item) => item !== target));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = displayName.trim();
    const cleanedUsername = normalizeUsername(username);
    const trimmedBio = bio.trim();
    const trimmedAvatar = avatarUrl.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Display name must be at least 2 characters.");
      return;
    }

    const usernameError = validateUsername(cleanedUsername);
    if (usernameError) {
      setErrorMessage(usernameError);
      return;
    }

    if (usernameStatus === "taken") {
      setErrorMessage(`@${cleanedUsername} is already taken. Choose another.`);
      return;
    }

    if (trimmedBio.length > MAX_BIO_LENGTH) {
      setErrorMessage(`Bio must be ${MAX_BIO_LENGTH} characters or fewer.`);
      return;
    }

    if (!isValidAvatarUrl(trimmedAvatar)) {
      setErrorMessage(
        "Profile photo URL must start with https:// or http:// (or leave it empty).",
      );
      return;
    }

    setIsSaving(true);

    try {
      const supabase = createClient();

      const updatePayload = {
        display_name: trimmedName,
        username: cleanedUsername,
        bio: trimmedBio,
        avatar_url: trimmedAvatar || null,
        skills,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", initialProfile.id)
        .select(
          "id, username, display_name, bio, avatar_url, skills, created_at, updated_at",
        )
        .single();

      if (error) {
        if (error.code === "23505") {
          setUsernameStatus("taken");
          setUsernameFeedback(`@${cleanedUsername} is already taken.`);
          setErrorMessage(
            `@${cleanedUsername} was just claimed. Please choose another username.`,
          );
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      const savedProfile = data as ProfileRecord;
      await refreshProfile();

      if (mode === "onboarding") {
        router.replace("/");
        router.refresh();
        return;
      }

      onSaved?.(savedProfile);
      router.refresh();
    } catch {
      setErrorMessage("Could not save your profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  const previewAvatar = isValidAvatarUrl(avatarUrl) ? avatarUrl.trim() : "";
  const previewInitials = getInitials(displayName || initialProfile.display_name);

  return (
    <form onSubmit={handleSubmit} className="profile-form" noValidate>
      {errorMessage ? (
        <div className="profile-alert error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="profile-avatar-row">
        <span className="avatar violet profile-avatar-lg">
          {previewAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewAvatar}
              alt={displayName || "Profile preview"}
              className="avatar-img"
            />
          ) : (
            previewInitials
          )}
        </span>
        <div className="profile-avatar-fields">
          <label htmlFor="profile-avatar-url">Profile photo URL (optional)</label>
          <input
            id="profile-avatar-url"
            type="url"
            className="profile-input"
            placeholder="https://example.com/your-photo.jpg"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            disabled={isSaving}
          />
          <span className="profile-field-meta">
            Leave blank to use your initials ({previewInitials}). Direct photo
            uploads will connect once storage is enabled.
          </span>
        </div>
      </div>

      <div className="profile-field">
        <label htmlFor="profile-display-name">Display name</label>
        <input
          id="profile-display-name"
          type="text"
          className="profile-input"
          placeholder="Your full name or creator name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          disabled={isSaving}
          required
        />
      </div>

      <div className="profile-field">
        <div className="profile-label-row">
          <label htmlFor="profile-username">Username</label>
          <span className="profile-field-meta">
            3–24 chars · letters, numbers, underscores
          </span>
        </div>
        <div className="profile-username-wrap">
          <span className="profile-username-prefix" aria-hidden="true">
            @
          </span>
          <input
            id="profile-username"
            type="text"
            className="profile-username-input"
            placeholder="yourhandle"
            autoComplete="username"
            value={username}
            onChange={(event) => handleUsernameChange(event.target.value)}
            disabled={isSaving}
            required
          />
        </div>
        {usernameFeedback ? (
          <span
            className={`profile-status-text ${
              usernameStatus === "available"
                ? "ok"
                : usernameStatus === "taken"
                  ? "error"
                  : "muted"
            }`}
          >
            {usernameStatus === "checking" ? (
              <Loader2 size={12} className="profile-spin" aria-hidden="true" />
            ) : usernameStatus === "available" ? (
              <CheckCircle2 size={12} aria-hidden="true" />
            ) : usernameStatus === "taken" ? (
              <AlertCircle size={12} aria-hidden="true" />
            ) : null}
            {usernameFeedback}
          </span>
        ) : null}
      </div>

      <div className="profile-field">
        <div className="profile-label-row">
          <label htmlFor="profile-bio">Bio (optional)</label>
          <span className="profile-field-meta">
            {bio.length}/{MAX_BIO_LENGTH}
          </span>
        </div>
        <textarea
          id="profile-bio"
          className="profile-textarea"
          placeholder="What do you build, create, or specialize in? Share what opportunities you are open to."
          maxLength={MAX_BIO_LENGTH}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          disabled={isSaving}
        />
      </div>

      <div className="profile-field">
        <div className="profile-label-row">
          <label htmlFor="profile-skill-input">Skills & niches (optional)</label>
          <span className="profile-field-meta">
            {skills.length}/{MAX_SKILLS} selected
          </span>
        </div>

        {skills.length > 0 ? (
          <div className="skills-chip-list">
            {skills.map((skill) => (
              <span className="skill-chip" key={skill}>
                {skill}
                <button
                  type="button"
                  className="skill-chip-remove"
                  onClick={() => removeSkill(skill)}
                  aria-label={`Remove ${skill}`}
                  disabled={isSaving}
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div className="skill-input-row">
          <input
            id="profile-skill-input"
            type="text"
            className="profile-input"
            placeholder="Add a skill (e.g. React, 3D Animation, Copywriting)"
            value={skillDraft}
            onChange={(event) => setSkillDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addSkill(skillDraft);
              }
            }}
            disabled={isSaving || skills.length >= MAX_SKILLS}
          />
          <button
            type="button"
            className="btn btn-subtle"
            onClick={() => addSkill(skillDraft)}
            disabled={isSaving || !skillDraft.trim() || skills.length >= MAX_SKILLS}
          >
            <Plus size={14} aria-hidden="true" />
            Add
          </button>
        </div>

        <div className="suggested-skills-wrap" aria-label="Suggested skills">
          {SUGGESTED_SKILLS.map((suggested) => {
            const selected = skills.some(
              (item) => item.toLowerCase() === suggested.toLowerCase(),
            );
            return (
              <button
                key={suggested}
                type="button"
                className="suggested-skill-btn"
                onClick={() => addSkill(suggested)}
                disabled={isSaving || selected || skills.length >= MAX_SKILLS}
              >
                + {suggested}
              </button>
            );
          })}
        </div>
      </div>

      <div className="profile-form-actions">
        {mode === "edit" && onCancel ? (
          <button
            type="button"
            className="btn btn-subtle"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
        ) : null}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSaving || usernameStatus === "checking" || usernameStatus === "taken"}
        >
          {isSaving ? (
            <>
              <Loader2 size={14} className="profile-spin" aria-hidden="true" />
              Saving profile...
            </>
          ) : mode === "onboarding" ? (
            <>
              Complete setup
              <ArrowRight size={14} aria-hidden="true" />
            </>
          ) : (
            <>
              <Save size={14} aria-hidden="true" />
              Save changes
            </>
          )}
        </button>
      </div>
    </form>
  );
}