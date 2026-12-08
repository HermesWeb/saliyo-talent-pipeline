export type SubscriptionStatus =
  | "inactive"
  | "active"
  | "non_renewing"
  | "attention"
  | "cancelled";

export type ProfileRecord = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  skills: string[];
  is_verified?: boolean;
  verified_at?: string | null;
  verified_until?: string | null;
  subscription_status?: SubscriptionStatus | null;
  is_founding_member?: boolean | null;
  founding_rank?: number | null;
  early_access_code?: string | null;
  created_at?: string;
  updated_at?: string;
};

type ProfileLike = {
  display_name?: string | null;
  username?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  skills?: string[] | null;
  is_verified?: boolean | null;
  verified_until?: string | null;
  is_founding_member?: boolean | null;
  founding_rank?: number | null;
  early_access_code?: string | null;
};

export const SUGGESTED_SKILLS = [
  "UI/UX Design",
  "Frontend Development",
  "Backend Engineering",
  "Product Design",
  "Motion Design",
  "Digital Art",
  "Video Editing",
  "Data Analysis",
  "AI & Machine Learning",
  "Copywriting",
  "Brand Strategy",
  "Community Building",
  "Mobile Development",
  "Photography",
];

export const MAX_SKILLS = 12;
export const MAX_BIO_LENGTH = 280;

export const AVATAR_BUCKET = "avatars";
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const VERIFICATION_PRICE_NGN = 5000;
export const VERIFICATION_PRICE_KOBO = 500000;

export function normalizeUsername(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "");
}

export function validateUsername(username: string): string | null {
  if (!username) {
    return "Please choose a username.";
  }
  if (username.length < 3) {
    return "Username must be at least 3 characters.";
  }
  if (username.length > 24) {
    return "Username must be 24 characters or fewer.";
  }
  if (!/^[a-z0-9_]+$/.test(username)) {
    return "Use only lowercase letters, numbers, and underscores.";
  }
  return null;
}

export function isValidAvatarUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateAvatarFile(file: File): string | null {
  if (
    !ALLOWED_AVATAR_TYPES.includes(
      file.type as (typeof ALLOWED_AVATAR_TYPES)[number],
    )
  ) {
    return "Please choose a JPG, PNG, WebP, or GIF image.";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return "Profile picture must be 5 MB or smaller.";
  }
  return null;
}

export function isProfileVerified(
  profile: ProfileLike | null | undefined,
): boolean {
  if (!profile?.is_verified) return false;
  if (!profile.verified_until) return true;
  return new Date(profile.verified_until).getTime() > Date.now();
}

export function isProfileComplete(
  profile: ProfileLike | null | undefined,
): boolean {
  if (!profile) return false;
  const hasDisplayName = (profile.display_name?.trim().length ?? 0) >= 2;
  const hasValidUsername =
    Boolean(profile.username) && validateUsername(profile.username ?? "") === null;
  return hasDisplayName && hasValidUsername;
}

export function calculateProfileStrength(
  profile: ProfileLike | null | undefined,
): number {
  if (!profile) return 0;

  let score = 0;
  if ((profile.display_name?.trim().length ?? 0) >= 2) score += 20;
  if (profile.username && validateUsername(profile.username) === null) score += 25;
  if ((profile.bio?.trim().length ?? 0) >= 10) score += 20;
  if (Array.isArray(profile.skills) && profile.skills.length > 0) score += 20;
  if (profile.avatar_url?.trim()) score += 15;

  return score;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}