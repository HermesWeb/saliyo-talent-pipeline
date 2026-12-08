"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  SaliyoLogoMark,
  SaliyoTopbarLockup,
} from "@/components/brand/saliyo-brand";
import { SuggestedPeopleCard } from "@/components/connections/suggested-people-card";
import { useAuth } from "@/components/providers/auth-provider";
import {
  UnreadCountProvider,
  useUnreadCounts,
} from "@/components/providers/unread-count-provider";
import { QuickSearchModal } from "@/components/search/quick-search-modal";
import { calculateProfileStrength, isProfileComplete } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import {
  Bell,
  BriefcaseBusiness,
  CalendarCheck,
  CheckSquare,
  Compass,
  Handshake,
  Home,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  UserPlus,
  UserRound,
  Users,
  Waves,
  X,
} from "lucide-react";
import "./app-shell-auth.css";

type FoundingStatus = {
  totalSpots: number;
  claimedSpots: number;
  remainingSpots: number;
};

const navigation = [
  { label: "Home", href: "/", icon: Home },
  { label: "The Pool", href: "/pool", icon: Waves },
  { label: "Explore", href: "/explore", icon: Compass },
  { label: "Daily Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Communities", href: "/communities", icon: Users },
  { label: "Connections", href: "/connections", icon: Handshake },
  { label: "Opportunities", href: "/opportunities", icon: BriefcaseBusiness },
  { label: "Growth Centre", href: "/growth", icon: TrendingUp },
  { label: "Messages", href: "/messages", icon: MessageCircle },
  { label: "My Profile", href: "/profile", icon: UserRound },
];

const featuredTopics = [
  { tag: "#BuildInPublic", category: "Engineering & Product", badge: "Featured" },
  { tag: "#MotionDesign", category: "Creative Media", badge: "Topic" },
  { tag: "#PortfolioWeek", category: "Design & Visual Arts", badge: "Topic" },
  { tag: "#AfricanInnovation", category: "Across the Pipeline", badge: "Topic" },
];

function Avatar({
  initials,
  avatarUrl,
  alt,
  tone = "violet",
}: {
  initials: string;
  avatarUrl?: string | null;
  alt?: string;
  tone?: string;
}) {
  if (avatarUrl) {
    return (
      <span className={`avatar ${tone}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatarUrl} alt={alt ?? "User avatar"} className="avatar-img" />
      </span>
    );
  }
  return <span className={`avatar ${tone}`}>{initials}</span>;
}

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <UnreadCountProvider>
      <AppShellLayout>{children}</AppShellLayout>
    </UnreadCountProvider>
  );
}

function AppShellLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [railSearch, setRailSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [foundingStatus, setFoundingStatus] = useState<FoundingStatus | null>(
    null,
  );
  const {
    messages: unreadMessages,
    notifications: unreadNotifications,
  } = useUnreadCounts();
  const {
    user,
    profile,
    displayName,
    handle,
    initials,
    isSigningOut,
    signOut,
  } = useAuth();

  useEffect(() => {
    if (user) return;
    let active = true;

    async function loadFoundingStatus() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_founding_50_status");
        if (!active || error || !data) return;

        const row = Array.isArray(data) ? data[0] : data;
        if (
          row &&
          typeof row.total_spots === "number" &&
          typeof row.claimed_spots === "number" &&
          typeof row.remaining_spots === "number"
        ) {
          setFoundingStatus({
            totalSpots: row.total_spots,
            claimedSpots: row.claimed_spots,
            remainingSpots: row.remaining_spots,
          });
        }
      } catch {
        // Ignore non-critical counter load errors
      }
    }

    void loadFoundingStatus();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const profileComplete = isProfileComplete(profile);
  const profileStrength = user ? calculateProfileStrength(profile) : 0;
  const skillsCount = Array.isArray(profile?.skills) ? profile.skills.length : 0;
  const isFoundingMember = Boolean(profile?.is_founding_member);
  const foundingProgressPercent = foundingStatus
    ? Math.min(
        100,
        Math.max(
          4,
          Math.round(
            (foundingStatus.claimedSpots / foundingStatus.totalSpots) * 100,
          ),
        ),
      )
    : 4;

  function handleRailSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = railSearch.trim();
    if (!query) {
      router.push(user ? "/connections" : "/explore");
      return;
    }
    const target = user
      ? `/connections?q=${encodeURIComponent(query)}`
      : `/login?next=${encodeURIComponent(`/connections?q=${query}`)}`;
    router.push(target);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="SALIYO home">
          <SaliyoLogoMark />
          <span className="brand-copy">
            <strong className="brand-name">
              SALIYO <em>AI</em>
            </strong>
            <small className="brand-sub">Talent Pipeline</small>
          </span>
        </Link>

        <p className="nav-label">YOUR WORKSPACE</p>
        <nav className="nav-list" aria-label="Workspace navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                className={`nav-item ${active ? "active" : ""}`}
                href={item.href}
                key={item.href}
              >
                <span className="nav-icon">
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span>{item.label}</span>
                {item.label === "Messages" && unreadMessages > 0 && (
                  <span className="nav-pill">
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                )}
              </Link>
            );
          })}
          <Link
            className={`nav-item ${pathname === "/notifications" ? "active" : ""}`}
            href="/notifications"
          >
            <span className="nav-icon">
              <Bell size={18} strokeWidth={1.9} />
            </span>
            <span>Notifications</span>
            {unreadNotifications > 0 && (
              <span className="nav-pill">
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </Link>
          <Link
            className={`nav-item ${pathname === "/settings" ? "active" : ""}`}
            href="/settings"
          >
            <span className="nav-icon">
              <Settings size={18} strokeWidth={1.9} />
            </span>
            <span>Settings</span>
          </Link>
        </nav>

        <div className="sidebar-spacer" />

        {user ? (
          <>
            <section className="sidebar-note">
              <span className="eyebrow">YOUR NEXT MOVE</span>
              <strong>
                {profileComplete
                  ? "Let your work speak."
                  : "Finish setting up your identity."}
              </strong>
              <p>
                {profileComplete
                  ? "Keep your bio and skills sharp so collaborators and opportunities can find you."
                  : "Claim your @username and add your skills to unlock the full SALIYO experience."}
              </p>
              <Link
                className="btn btn-primary btn-full"
                href={profileComplete ? "/profile" : "/onboarding"}
              >
                {profileComplete ? "Manage profile" : "Complete onboarding"}{" "}
                <span aria-hidden="true">↗</span>
              </Link>
            </section>

            <div className="sidebar-profile-block">
              <Link href="/profile" className="mini-profile">
                <Avatar
                  initials={initials}
                  avatarUrl={profile?.avatar_url}
                  alt={displayName}
                />
                <span className="mini-profile-copy">
                  <strong>{displayName}</strong>
                  <small>{handle}</small>
                </span>
                <span className="profile-menu-dots">···</span>
              </Link>
              <button
                type="button"
                className="btn sidebar-logout-btn"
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
                    Sign out
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <section className="sidebar-note sidebar-guest-card">
            <span className="eyebrow">YOUR NEXT MOVE</span>
            <strong>Claim your place in the pipeline.</strong>
            <p>
              Create an account to build your profile, join communities, and
              apply for opportunities.
            </p>
            <div className="sidebar-note-actions">
              <Link href="/login" className="btn btn-subtle btn-full">
                <LogIn size={14} aria-hidden="true" />
                Sign in
              </Link>
              <Link href="/register" className="btn btn-primary btn-full">
                <UserPlus size={14} aria-hidden="true" />
                Create account
              </Link>
            </div>
          </section>
        )}
      </aside>

      <main className="main-column">
        <header className="topbar">
          <div className="header-left-tools">
            <button
              type="button"
              className="social-header-action mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open workspace menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-workspace-drawer"
              title="Open workspace menu"
            >
              <Menu size={18} />
            </button>
            <button
              type="button"
              className="social-header-action"
              onClick={() => setSearchOpen(true)}
              aria-label="Search people and communities"
              title="Search people & communities"
            >
              <Search size={18} />
            </button>
            <Link
              className="social-header-action settings-header-button topbar-desktop-only"
              href="/settings"
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={18} />
            </Link>
            <Link
              className="social-header-action topbar-desktop-only"
              href="/tasks"
              aria-label="Daily tasks"
              title="Daily tasks"
            >
              <CalendarCheck size={18} />
            </Link>
          </div>
          <Link
            href="/"
            className="saliyo-lockup-link"
            aria-label="SALIYO AI Talent Pipeline"
          >
            <SaliyoTopbarLockup />
          </Link>
          <div className="social-header-right">
            {user ? (
              <>
                <Link
                  className="social-header-action notification-action"
                  href="/messages"
                  aria-label={
                    unreadMessages > 0
                      ? `Messages, ${unreadMessages} unread`
                      : "Messages"
                  }
                  title="Messages"
                >
                  <MessageCircle size={18} />
                  {unreadMessages > 0 && (
                    <span className="social-badge">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </Link>
                <Link
                  className="social-header-action notification-action"
                  href="/notifications"
                  aria-label={
                    unreadNotifications > 0
                      ? `Notifications, ${unreadNotifications} unread`
                      : "Notifications"
                  }
                  title="Notifications"
                >
                  <Bell size={18} />
                  {unreadNotifications > 0 && (
                    <span className="social-badge">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  )}
                </Link>
                <Link
                  className="social-header-action"
                  href="/profile"
                  aria-label={`${displayName} profile`}
                  title={displayName}
                >
                  <Avatar
                    initials={initials}
                    avatarUrl={profile?.avatar_url}
                    alt={displayName}
                  />
                </Link>
                <button
                  type="button"
                  className="social-header-action topbar-logout-action"
                  onClick={signOut}
                  disabled={isSigningOut}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  {isSigningOut ? (
                    <Loader2 size={16} className="shell-spin" />
                  ) : (
                    <LogOut size={16} />
                  )}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="btn btn-subtle topbar-auth-btn topbar-auth-signin"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="btn btn-primary topbar-auth-btn"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </header>

        <div className="main-content">{children}</div>
      </main>

      <aside className="right-rail">
        <form onSubmit={handleRailSearchSubmit}>
          <label className="searchbox">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search people or skills… (Enter)"
              aria-label="Search SALIYO members and skills"
              value={railSearch}
              onChange={(event) => setRailSearch(event.target.value)}
            />
          </label>
        </form>

        <section className="right-card">
          <div className="right-head">
            <h2>Pipeline Topics</h2>
            <Link href="/explore" className="link-button">
              Explore
            </Link>
          </div>
          {featuredTopics.map((item) => (
            <Link
              href={
                user
                  ? `/connections?q=${encodeURIComponent(item.category.split(" ")[0])}`
                  : "/explore"
              }
              className="trend-row"
              key={item.tag}
            >
              <span>
                <strong>{item.tag}</strong>
                <small>{item.category}</small>
              </span>
              <small className="trend-count">{item.badge}</small>
            </Link>
          ))}
        </section>

        <SuggestedPeopleCard />

        <section className="right-card momentum-card">
          <div className="right-head">
            <h2>Your momentum</h2>
            <Link href={user ? "/profile" : "/register"} className="link-button">
              {user ? "Edit" : "Start"}
            </Link>
          </div>
          <div className="rail-stat">
            <span>Profile strength</span>
            <strong>{profileStrength}%</strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${profileStrength}%` }} />
          </div>
          {user ? (
            <>
              <div className="rail-stat">
                <span>Identity</span>
                <strong>{profileComplete ? "Active" : "Needs handle"}</strong>
              </div>
              <div className="rail-stat">
                <span>Skills listed</span>
                <strong>{skillsCount}</strong>
              </div>
              <div className="rail-stat">
                <span>Bio</span>
                <strong>{profile?.bio?.trim() ? "Added" : "Missing"}</strong>
              </div>
            </>
          ) : (
            <div className="rail-stat">
              <span>Account status</span>
              <strong>Guest</strong>
            </div>
          )}
        </section>

        {!user ? (
          <section className="right-card founding-rail-card">
            <div className="right-head">
              <span className="founding-rail-pill">
                <Sparkles size={11} aria-hidden="true" />
                Founding 50
              </span>
              <Link href="/register" className="link-button">
                Claim
              </Link>
            </div>

            <p className="founding-rail-copy">
              {foundingStatus && foundingStatus.remainingSpots === 0 ? (
                "All 50 founding token spots have been claimed."
              ) : (
                <>
                  First 50 sign-ups receive <strong>free launch tokens</strong>{" "}
                  and an early-access code.
                </>
              )}
            </p>

            <div className="rail-stat">
              <span>Spots remaining</span>
              <strong>
                {foundingStatus
                  ? `${foundingStatus.remainingSpots} / ${foundingStatus.totalSpots}`
                  : "Limited"}
              </strong>
            </div>
            <div className="progress-track">
              <span style={{ width: `${foundingProgressPercent}%` }} />
            </div>
          </section>
        ) : isFoundingMember ? (
          <section className="right-card founding-rail-card">
            <div className="right-head">
              <span className="founding-rail-pill">
                <Sparkles size={11} aria-hidden="true" />
                Founding 50
              </span>
              <Link href="/profile" className="link-button">
                Profile
              </Link>
            </div>

            <div className="rail-stat">
              <span>Cohort rank</span>
              <strong>
                #{String(profile?.founding_rank ?? 1).padStart(2, "0")} of 50
              </strong>
            </div>

            {profile?.early_access_code ? (
              <div className="founding-rail-code">
                <span>Your token code</span>
                <strong>{profile.early_access_code}</strong>
              </div>
            ) : null}

            <p className="founding-rail-copy">
              Your free launch tokens are reserved automatically for release day.
            </p>
          </section>
        ) : null}

        <footer className="footnote">
          © 2026 SALIYO AI · Talent Pipeline
          <br />
          Built for people, projects and possibilities.
        </footer>
      </aside>

      {mobileMenuOpen ? (
        <div
          className="mobile-drawer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          id="mobile-workspace-drawer"
        >
          <button
            type="button"
            className="mobile-drawer-backdrop"
            aria-label="Close workspace menu"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="mobile-drawer">
            <div className="mobile-drawer-header">
              <Link
                href="/"
                className="brand"
                aria-label="SALIYO home"
                onClick={() => setMobileMenuOpen(false)}
              >
                <SaliyoLogoMark />
                <span className="brand-copy">
                  <strong className="brand-name">
                    SALIYO <em>AI</em>
                  </strong>
                  <small className="brand-sub">Talent Pipeline</small>
                </span>
              </Link>

              <button
                type="button"
                className="mobile-drawer-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mobile-drawer-scroll">
              <p className="nav-label">YOUR WORKSPACE</p>
              <nav className="nav-list" aria-label="Mobile workspace navigation">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      className={`nav-item ${active ? "active" : ""}`}
                      href={item.href}
                      key={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <span className="nav-icon">
                        <Icon size={18} strokeWidth={1.9} />
                      </span>
                      <span>{item.label}</span>
                      {item.label === "Messages" && unreadMessages > 0 && (
                        <span className="nav-pill">
                          {unreadMessages > 99 ? "99+" : unreadMessages}
                        </span>
                      )}
                    </Link>
                  );
                })}
                <Link
                  className={`nav-item ${pathname === "/notifications" ? "active" : ""}`}
                  href="/notifications"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span className="nav-icon">
                    <Bell size={18} strokeWidth={1.9} />
                  </span>
                  <span>Notifications</span>
                  {unreadNotifications > 0 && (
                    <span className="nav-pill">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  )}
                </Link>
                <Link
                  className={`nav-item ${pathname === "/settings" ? "active" : ""}`}
                  href="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span className="nav-icon">
                    <Settings size={18} strokeWidth={1.9} />
                  </span>
                  <span>Settings</span>
                </Link>
              </nav>

              <div className="mobile-drawer-footer">
                {user ? (
                  <>
                    {isFoundingMember && profile?.early_access_code ? (
                      <Link
                        href="/profile"
                        className="mobile-drawer-founding"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <span className="founding-rail-pill">
                          <Sparkles size={10} aria-hidden="true" />
                          Founding 50 · #
                          {String(profile?.founding_rank ?? 1).padStart(2, "0")}
                        </span>
                        <code>{profile.early_access_code}</code>
                      </Link>
                    ) : null}

                    <div className="sidebar-profile-block">
                      <Link
                        href="/profile"
                        className="mini-profile"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <Avatar
                          initials={initials}
                          avatarUrl={profile?.avatar_url}
                          alt={displayName}
                        />
                        <span className="mini-profile-copy">
                          <strong>{displayName}</strong>
                          <small>{handle}</small>
                        </span>
                      </Link>

                      <button
                        type="button"
                        className="btn sidebar-logout-btn"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          void signOut();
                        }}
                        disabled={isSigningOut}
                      >
                        {isSigningOut ? (
                          <>
                            <Loader2
                              size={14}
                              className="shell-spin"
                              aria-hidden="true"
                            />
                            Signing out...
                          </>
                        ) : (
                          <>
                            <LogOut size={14} aria-hidden="true" />
                            Sign out
                          </>
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <section className="sidebar-note sidebar-guest-card">
                    <span className="eyebrow">YOUR NEXT MOVE</span>
                    <strong>Claim your place in the pipeline.</strong>
                    <p>
                      Create an account to build your profile, join communities,
                      and apply for opportunities.
                    </p>
                    <div className="sidebar-note-actions">
                      <Link
                        href="/login"
                        className="btn btn-subtle btn-full"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <LogIn size={14} aria-hidden="true" />
                        Sign in
                      </Link>
                      <Link
                        href="/register"
                        className="btn btn-primary btn-full"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <UserPlus size={14} aria-hidden="true" />
                        Create account
                      </Link>
                    </div>
                  </section>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <nav className="mobile-bottom" aria-label="Main navigation">
        <Link className={pathname === "/" ? "active" : ""} href="/">
          <Home size={19} />
          <span>Home</span>
        </Link>
        <Link
          className={pathname === "/explore" ? "active" : ""}
          href="/explore"
        >
          <Compass size={19} />
          <span>Explore</span>
        </Link>
        <Link className="mobile-create" href="/create" aria-label="Create">
          <Plus size={22} />
          <span>Create</span>
        </Link>
        <Link
          className={pathname.startsWith("/opportunities") ? "active" : ""}
          href="/opportunities"
        >
          <BriefcaseBusiness size={19} />
          <span>Opportunities</span>
        </Link>
        <Link
          className={pathname.startsWith("/connections") ? "active" : ""}
          href="/connections"
        >
          <Users size={19} />
          <span>Connections</span>
        </Link>
      </nav>

      <QuickSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
}