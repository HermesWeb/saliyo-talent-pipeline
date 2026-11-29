"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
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
  MessageCircle,
  Plus,
  Search,
  Settings,
  TrendingUp,
  UserPlus,
  UserRound,
  Users,
  Waves,
} from "lucide-react";
import "./app-shell-auth.css";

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

  const profileComplete = isProfileComplete(profile);
  const profileStrength = user ? calculateProfileStrength(profile) : 0;
  const skillsCount = Array.isArray(profile?.skills) ? profile.skills.length : 0;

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

        <section className="sidebar-note">
          <span className="eyebrow">YOUR NEXT MOVE</span>
          <strong>
            {!user
              ? "Claim your place in the pipeline."
              : profileComplete
                ? "Let your work speak."
                : "Finish setting up your identity."}
          </strong>
          <p>
            {!user
              ? "Create an account to build your profile, join communities, and apply for opportunities."
              : profileComplete
                ? "Keep your bio and skills sharp so collaborators and opportunities can find you."
                : "Claim your @username and add your skills to unlock the full SALIYO experience."}
          </p>
          <Link
            className="btn btn-primary btn-full"
            href={
              !user ? "/register" : profileComplete ? "/profile" : "/onboarding"
            }
          >
            {!user
              ? "Create account"
              : profileComplete
                ? "Manage profile"
                : "Complete onboarding"}{" "}
            <span aria-hidden="true">↗</span>
          </Link>
        </section>

        <div className="sidebar-profile-block">
          {user ? (
            <>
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
            </>
          ) : (
            <div className="sidebar-auth-actions">
              <Link href="/login" className="btn btn-subtle btn-full">
                <LogIn size={14} aria-hidden="true" />
                Sign in
              </Link>
              <Link href="/register" className="btn btn-primary btn-full">
                <UserPlus size={14} aria-hidden="true" />
                Create account
              </Link>
            </div>
          )}
        </div>
      </aside>

      <main className="main-column">
        <header className="topbar">
          <div className="header-left-tools">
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
              className="social-header-action settings-header-button"
              href="/settings"
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={18} />
            </Link>
            <Link
              className="social-header-action"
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

        <footer className="footnote">
          © 2026 SALIYO AI · Talent Pipeline
          <br />
          Built for people, projects and possibilities.
        </footer>
      </aside>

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