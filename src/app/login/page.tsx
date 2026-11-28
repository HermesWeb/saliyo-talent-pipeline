import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign In | SALIYO AI",
  description: "Sign in to your SALIYO Talent Pipeline account.",
};

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    message?: string;
    next?: string;
  }>;
};

function mapErrorCode(code?: string): string | undefined {
  if (!code) return undefined;
  if (code === "verification_failed") {
    return "Your verification or recovery link is invalid or has expired. Please try again.";
  }
  return "Authentication could not be completed. Please sign in again.";
}

function mapMessageCode(code?: string): string | undefined {
  if (!code) return undefined;
  if (code === "password_updated") {
    return "Your password has been updated. Sign in with your new password.";
  }
  if (code === "signed_out") {
    return "You have signed out cleanly.";
  }
  return undefined;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const safeNext =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/";

  return (
    <AuthShell
      kicker="Welcome back"
      title="Sign in to SALIYO"
      subtitle="Pick up where you left off across your profile, communities, and opportunities."
      footerPrompt="New to the pipeline?"
      footerLinkText="Create an account"
      footerLinkHref="/register"
    >
      <LoginForm
        initialError={mapErrorCode(params.error)}
        initialMessage={mapMessageCode(params.message)}
        nextPath={safeNext}
      />
    </AuthShell>
  );
}