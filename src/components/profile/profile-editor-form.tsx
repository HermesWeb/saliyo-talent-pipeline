"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import {
  AVATAR_BUCKET,
  MAX_BIO_LENGTH,
  MAX_SKILLS,
  SUGGESTED_SKILLS,
  getInitials,
  normalizeUsername,
  validateAvatarFile,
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

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function extractAvatarStoragePath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = publicUrl.slice(idx + marker.length).split("?")[0];
  return rawPath ? decodeURIComponent(rawPath) : null;
}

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
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  const [skills, setSkills] = useState<string[]>(initialProfile.skills ?? []);
  const [skillDraft, setSkillDraft] = useState("");

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [usernameFeedback, setUsernameFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRequestIdRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (checkTimerRef.current) {
        clearTimeout(checkTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  function handleAvatarFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateAvatarFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      event.target.value = "";
      return;
    }

    setErrorMessage(null);
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }

    setPendingAvatarFile(file);
    setPreviewObjectUrl(URL.createObjectURL(file));
  }

  function handleRemoveAvatar() {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }
    setPendingAvatarFile(null);
    setPreviewObjectUrl(null);
    setAvatarUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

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

    setIsSaving(true);

    try {
      const supabase = createClient();
      let finalAvatarUrl: string | null = avatarUrl.trim() || null;
      const previousStoragePath = extractAvatarStoragePath(
        initialProfile.avatar_url,
      );

      if (pendingAvatarFile) {
        const ext = MIME_TO_EXT[pendingAvatarFile.type] ?? "jpg";
        const filePath = `${initialProfile.id}/avatar-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .upload(filePath, pendingAvatarFile, {
            cacheControl: "3600",
            contentType: pendingAvatarFile.type,
            upsert: true,
          });

        if (uploadError) {
          setErrorMessage(`Photo upload failed: ${uploadError.message}`);
          return;
        }

        const { data: urlData } = supabase.storage
          .from(AVATAR_BUCKET)
          .getPublicUrl(filePath);

        finalAvatarUrl = urlData.publicUrl;
      }

      const updatePayload = {
        display_name: trimmedName,
        username: cleanedUsername,
        bio: trimmedBio,
        avatar_url: finalAvatarUrl,
        skills,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", initialProfile.id)
        .select(
          "id, username, display_name, bio, avatar_url, skills, is_verified, verified_at, verified_until, subscription_status, created_at, updated_at",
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

      if (
        previousStoragePath &&
        finalAvatarUrl !== initialProfile.avatar_url
      ) {
        await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([previousStoragePath])
          .catch(() => null);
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

  const displayedAvatar = previewObjectUrl || avatarUrl.trim();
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
          {displayedAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={displayedAvatar}
              alt={displayName || "Profile preview"}
              className="avatar-img"
            />
          ) : (
            previewInitials
          )}
        </span>
        <div className="profile-avatar-fields">
          <label htmlFor="profile-avatar-file">Profile photo</label>
          <input
            ref={fileInputRef}
            id="profile-avatar-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleAvatarFileChange}
            disabled={isSaving}
            hidden
          />
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-subtle"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSaving}
            >
              <Camera size={14} aria-hidden="true" />
              {displayedAvatar ? "Change photo" : "Upload photo"}
            </button>
            {displayedAvatar ? (
              <button
                type="button"
                className="btn btn-subtle"
                onClick={handleRemoveAvatar}
                disabled={isSaving}
              >
                <Trash2 size={14} aria-hidden="true" />
                Remove
              </button>
            ) : null}
          </div>
          <span className="profile-field-meta">
            JPG, PNG, WebP, or GIF up to 5 MB. Leave empty to show your initials (
            {previewInitials}).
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
          <label htmlFor="profile-bio">Bio & links (optional)</label>
          <span className="profile-field-meta">
            {bio.length}/{MAX_BIO_LENGTH}
          </span>
        </div>
        <textarea
          id="profile-bio"
          className="profile-textarea"
          placeholder="What do you build or specialize in? You can also drop your portfolio or social links (e.g. portfolio.com, instagram.com/you)."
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
          disabled={
            isSaving || usernameStatus === "checking" || usernameStatus === "taken"
          }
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