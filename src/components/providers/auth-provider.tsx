"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";

export type AuthUser = {
  id: string;
  email: string | null;
};

export type UserProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  skills: string[] | null;
  is_verified?: boolean | null;
  verified_until?: string | null;
  is_founding_member?: boolean | null;
  founding_rank?: number | null;
  early_access_code?: string | null;
};

type AuthOverride = {
  forInitialUser: AuthUser | null;
  forInitialProfile: UserProfile | null;
  user: AuthUser | null;
  profile: UserProfile | null;
};

type AuthContextValue = {
  user: AuthUser | null;
  profile: UserProfile | null;
  displayName: string;
  handle: string;
  initials: string;
  isSigningOut: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AuthProvider({
  initialUser,
  initialProfile,
  children,
}: {
  initialUser: AuthUser | null;
  initialProfile: UserProfile | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [override, setOverride] = useState<AuthOverride | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isOverrideCurrent =
    override !== null &&
    override.forInitialUser === initialUser &&
    override.forInitialProfile === initialProfile;

  const user = isOverrideCurrent ? override.user : initialUser;
  const profile = isOverrideCurrent ? override.profile : initialProfile;

  const loadProfileForUser = useCallback(
    async (nextUser: AuthUser) => {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select(
          "id, username, display_name, bio, avatar_url, skills, is_verified, verified_until, is_founding_member, founding_rank, early_access_code",
        )
        .eq("id", nextUser.id)
        .maybeSingle();

      setOverride({
        forInitialUser: initialUser,
        forInitialProfile: initialProfile,
        user: nextUser,
        profile: (data as UserProfile | null) ?? null,
      });
    },
    [initialProfile, initialUser],
  );

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setOverride({
        forInitialUser: initialUser,
        forInitialProfile: initialProfile,
        user: null,
        profile: null,
      });
      return;
    }

    await loadProfileForUser(user);
  }, [initialProfile, initialUser, loadProfileForUser, user]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        return;
      }

      if (!session?.user) {
        setOverride({
          forInitialUser: initialUser,
          forInitialProfile: initialProfile,
          user: null,
          profile: null,
        });
        return;
      }

      const nextUser: AuthUser = {
        id: session.user.id,
        email: session.user.email ?? null,
      };

      setOverride((current) => ({
        forInitialUser: initialUser,
        forInitialProfile: initialProfile,
        user: nextUser,
        profile:
          current?.user?.id === nextUser.id
            ? current.profile
            : initialProfile?.id === nextUser.id
              ? initialProfile
              : null,
      }));

      void loadProfileForUser(nextUser);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [initialProfile, initialUser, loadProfileForUser]);

  const signOut = useCallback(async () => {
    setIsSigningOut(true);

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/auth/signout", {
        method: "POST",
        headers: { accept: "application/json" },
      });
    } finally {
      setOverride({
        forInitialUser: initialUser,
        forInitialProfile: initialProfile,
        user: null,
        profile: null,
      });
      setIsSigningOut(false);
      router.replace("/login?message=signed_out");
      router.refresh();
    }
  }, [initialProfile, initialUser, router]);

  const value = useMemo<AuthContextValue>(() => {
    const fallbackName = user?.email ? user.email.split("@")[0] : "Member";
    const displayName =
      profile?.display_name?.trim() || fallbackName || "Member";
    const handle = profile?.username
      ? `@${profile.username}`
      : user?.email || "Complete your profile";
    const initials = computeInitials(displayName);

    return {
      user,
      profile,
      displayName,
      handle,
      initials,
      isSigningOut,
      refreshProfile,
      signOut,
    };
  }, [isSigningOut, profile, refreshProfile, signOut, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}