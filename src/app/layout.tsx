import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  AuthProvider,
  type AuthUser,
  type UserProfile,
} from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "SALIYO AI | Talent Pipeline",
  description:
    "Discover opportunities, develop your skills, connect with communities and build your future.",
  icons: {
    icon: [{ url: "/saliyo-icon.png", type: "image/png" }],
    shortcut: "/saliyo-icon.png",
    apple: "/saliyo-icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  let initialUser: AuthUser | null = null;
  let initialProfile: UserProfile | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      initialUser = {
        id: user.id,
        email: user.email ?? null,
      };

      const { data: profileData } = await supabase
        .from("profiles")
        .select(
          "id, username, display_name, bio, avatar_url, skills, is_verified, verified_until, is_founding_member, founding_rank, early_access_code",
        )
        .eq("id", user.id)
        .maybeSingle();

      initialProfile = (profileData as UserProfile | null) ?? null;
    }
  } catch {
    initialUser = null;
    initialProfile = null;
  }

  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AuthProvider
          initialUser={initialUser}
          initialProfile={initialProfile}
        >
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}