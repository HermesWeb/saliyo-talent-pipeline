import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProfileComplete } from "@/lib/profile";

const PROTECTED_PREFIXES = [
  "/profile",
  "/settings",
  "/messages",
  "/notifications",
  "/connections",
  "/create",
  "/tasks",
  "/growth",
  "/onboarding",
];

const AUTH_PREFIXES = ["/login", "/register", "/forgot-password"];
const BYPASS_PREFIXES = ["/auth", "/reset-password"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectWithCookies(
  url: URL,
  supabaseResponse: NextResponse,
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

/**
 * Refreshes the Supabase session cookies on incoming requests and enforces
 * route protection and onboarding redirects.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Supabase environment variables are missing. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
    );
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // Keep this call immediately after client creation. It verifies the token
  // and refreshes it when necessary so the browser and server stay in sync.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;

  // Never redirect non-GET requests (e.g. POST /auth/signout or Server Actions)
  if (request.method !== "GET") {
    return supabaseResponse;
  }

  const { pathname, search } = request.nextUrl;

  if (matchesPrefix(pathname, BYPASS_PREFIXES)) {
    return supabaseResponse;
  }

  // Unauthenticated visitor trying to access a private workspace route
  if (!userId) {
    if (matchesPrefix(pathname, PROTECTED_PREFIXES)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return redirectWithCookies(loginUrl, supabaseResponse);
    }

    return supabaseResponse;
  }

  // Authenticated user: verify onboarding completion from public.profiles
  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("display_name, username")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    return supabaseResponse;
  }

  const profileComplete = isProfileComplete(profileData);

  if (!profileComplete) {
    if (pathname !== "/onboarding") {
      const onboardingUrl = request.nextUrl.clone();
      onboardingUrl.pathname = "/onboarding";
      onboardingUrl.search = "";
      return redirectWithCookies(onboardingUrl, supabaseResponse);
    }

    return supabaseResponse;
  }

  // Completed users should not stay on auth screens or onboarding
  if (matchesPrefix(pathname, AUTH_PREFIXES)) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return redirectWithCookies(homeUrl, supabaseResponse);
  }

  if (pathname === "/onboarding") {
    const profileUrl = request.nextUrl.clone();
    profileUrl.pathname = "/profile";
    profileUrl.search = "";
    return redirectWithCookies(profileUrl, supabaseResponse);
  }

  return supabaseResponse;
}