import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  AuthProvider,
  type AuthUser,
  type UserProfile,
} from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://app.saliyoai.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SALIYO AI | Talent Pipeline",
    template: "%s | SALIYO AI",
  },
  description:
    "Show your talent, build your future. Discover opportunities, connect with builders and creatives, and claim your Founding 50 spot on SALIYO AI.",
  icons: {
    icon: [{ url: "/saliyo-icon.png", type: "image/png" }],
    shortcut: "/saliyo-icon.png",
    apple: "/saliyo-icon.png",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "SALIYO AI",
    title: "SALIYO AI | Talent Pipeline",
    description:
      "Show your talent, build your future. First 50 sign-ups receive free launch tokens and a Founding Member code.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SALIYO AI | Talent Pipeline",
    description:
      "Show your talent, build your future. First 50 sign-ups receive free launch tokens and a Founding Member code.",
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