"use client";

import { Loader2, LogOut } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

type SignOutButtonProps = {
  className?: string;
  label?: string;
};

export function SignOutButton({
  className = "btn btn-subtle",
  label = "Sign out",
}: SignOutButtonProps) {
  const { isSigningOut, signOut } = useAuth();

  return (
    <button
      type="button"
      className={className}
      onClick={signOut}
      disabled={isSigningOut}
    >
      {isSigningOut ? (
        <>
          <Loader2 size={14} className="shell-spin" aria-hidden="true" />
          Signing out...
        </>
      ) : (
        <>
          <LogOut size={14} aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}