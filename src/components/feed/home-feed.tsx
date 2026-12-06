"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Lock,
  RefreshCw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { PostCard } from "@/components/feed/post-card";
import { PostComposer } from "@/components/feed/post-composer";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeFeedPost,
  type FeedPost,
  type RawPostRow,
} from "@/lib/feed";
import "./feed.css";

type FeedTab = "For You" | "Following" | "The Pool";

type HomeFeedProps = {
  initialPosts: FeedPost[];
  connectedUserIds: string[];
  initialError?: string | null;
};

type IntroStatus = "loading" | "show" | "hide";

const INTRO_STORAGE_KEY = "saliyo_welcome_intro_seen_v1";
const INTRO_CHANGE_EVENT = "saliyo-welcome-intro-change";

function subscribeToIntroStorage(callback: () => void) {
  window.addEventListener(INTRO_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(INTRO_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getIntroClientSnapshot(): IntroStatus {
  try {
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) ? "hide" : "show";
  } catch {
    return "hide";
  }
}

function getIntroServerSnapshot(): IntroStatus {
  return "loading";
}

/**
 * Hero Spotlight / Future Paid Ad Slot
 * Swap these fields (or load them from Supabase later) to run paid video ads in this card.
 */
const HERO_SPOTLIGHT_SLOT = {
  kind: "explainer" as "explainer" | "sponsored",
  badge: "HOW SALIYO WORKS",
  title: "Show your talent. Build your future.",
  subtitle:
    "Watch how creators, builders, and opportunities connect on SALIYO AI.",
  videoSrc: "/videos/how-it-works.mp4",
  guestCtaLabel: "Create account",
  guestCtaHref: "/register",
  memberCtaLabel: "Manage profile",
  memberCtaHref: "/profile",
};

export function HomeFeed({
  initialPosts,
  connectedUserIds,
  initialError = null,
}: HomeFeedProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<FeedTab>("For You");
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(initialError);

  const introStatus = useSyncExternalStore<IntroStatus>(
    subscribeToIntroStorage,
    getIntroClientSnapshot,
    getIntroServerSnapshot,
  );
  const [introDismissed, setIntroDismissed] = useState(false);
  const [spotlightMuted, setSpotlightMuted] = useState(true);
  const spotlightVideoRef = useRef<HTMLVideoElement | null>(null);

  const introReady = introStatus !== "loading";
  const showIntro = introStatus === "show" && !introDismissed;

  const dismissIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
      window.dispatchEvent(new Event(INTRO_CHANGE_EVENT));
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
    setIntroDismissed(true);
  }, []);

  useEffect(() => {
    if (!showIntro) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismissIntro();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showIntro, dismissIntro]);

  useEffect(() => {
    if (!introReady) return;
    const video = spotlightVideoRef.current;
    if (!video) return;

    if (showIntro) {
      video.pause();
    } else {
      video.play().catch(() => {
        // Ignore browser autoplay restrictions if triggered
      });
    }
  }, [introReady, showIntro]);

  function handleToggleSpotlightMute() {
    const video = spotlightVideoRef.current;
    const nextMuted = !spotlightMuted;
    setSpotlightMuted(nextMuted);
    if (video) {
      video.muted = nextMuted;
      if (video.paused) {
        video.play().catch(() => {});
      }
    }
  }

  const connectedSet = new Set(connectedUserIds);

  const visiblePosts = posts.filter((post) => {
    if (activeTab === "Following") {
      return (
        (user && post.author_id === user.id) || connectedSet.has(post.author_id)
      );
    }
    if (activeTab === "The Pool") {
      return post.visibility === "public";
    }
    return true;
  });

  async function handleRefresh() {
    if (!user || isRefreshing) return;
    setIsRefreshing(true);
    setFeedError(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("posts")
        .select(
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, is_verified, verified_until), post_reactions(user_id, reaction), comments(id)",
        )
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        setFeedError(error.message);
        return;
      }

      const normalized = ((data ?? []) as RawPostRow[]).map((row) =>
        normalizeFeedPost(row, user.id),
      );
      setPosts(normalized);
    } catch {
      setFeedError("Could not refresh the feed right now.");
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <div className="home-page">
      {showIntro ? (
        <div
          className="welcome-intro-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to SALIYO AI"
        >
          <div className="welcome-intro-topbar">
            <span className="welcome-intro-pill">
              <span className="live-dot" />
              SALIYO AI · TALENT PIPELINE
            </span>
            <button
              type="button"
              className="welcome-intro-skip"
              onClick={dismissIntro}
              aria-label="Skip intro video"
            >
              Skip
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <video
            className="welcome-intro-video"
            src="/videos/hero-ambient.mp4"
            autoPlay
            muted
            playsInline
            onEnded={dismissIntro}
            onError={dismissIntro}
          />
        </div>
      ) : null}

      <section
        className="hero-spotlight-card"
        aria-label={
          HERO_SPOTLIGHT_SLOT.kind === "sponsored"
            ? "Sponsored spotlight"
            : "How SALIYO AI works"
        }
      >
        <div className="hero-spotlight-media">
          <video
            ref={spotlightVideoRef}
            className="hero-spotlight-video"
            src={HERO_SPOTLIGHT_SLOT.videoSrc}
            muted={spotlightMuted}
            loop
            playsInline
            controls
            preload="metadata"
          />

          <div className="hero-spotlight-overlay-top">
            <span className="hero-spotlight-badge">
              <span className="live-dot" />
              {HERO_SPOTLIGHT_SLOT.badge}
            </span>

            <button
              type="button"
              className="hero-spotlight-sound-btn"
              onClick={handleToggleSpotlightMute}
              aria-label={spotlightMuted ? "Unmute video" : "Mute video"}
            >
              {spotlightMuted ? (
                <>
                  <VolumeX size={14} aria-hidden="true" />
                  <span>Tap for sound</span>
                </>
              ) : (
                <>
                  <Volume2 size={14} aria-hidden="true" />
                  <span>Sound on</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="hero-spotlight-footer">
          <div className="hero-spotlight-copy">
            <h1>{HERO_SPOTLIGHT_SLOT.title}</h1>
            <p>{HERO_SPOTLIGHT_SLOT.subtitle}</p>
          </div>

          <div className="hero-spotlight-actions">
            {user ? (
              <Link
                className="btn btn-primary"
                href={HERO_SPOTLIGHT_SLOT.memberCtaHref}
              >
                {HERO_SPOTLIGHT_SLOT.memberCtaLabel}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                className="btn btn-primary"
                href={HERO_SPOTLIGHT_SLOT.guestCtaHref}
              >
                {HERO_SPOTLIGHT_SLOT.guestCtaLabel}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="feed-section" aria-label="Community feed">
        {!user ? (
          <div className="feed-state-card">
            <div className="feed-state-icon" aria-hidden="true">
              <Lock size={20} />
            </div>
            <h3>Join to view the live SALIYO feed</h3>
            <p>
              Posts, reactions, and community conversations are protected for
              authenticated members. Create an account to see what builders and
              creatives are sharing.
            </p>
            <div className="feed-state-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="feed-tabs-row">
              <div className="feed-tabs" role="tablist" aria-label="Feed filter">
                {(["For You", "Following", "The Pool"] as FeedTab[]).map(
                  (tab) => (
                    <button
                      className={`feed-tab ${activeTab === tab ? "active" : ""}`}
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      role="tab"
                      aria-selected={activeTab === tab}
                      type="button"
                    >
                      {tab}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                className="feed-refresh-btn"
                onClick={handleRefresh}
                disabled={isRefreshing}
                aria-label="Refresh feed"
              >
                <RefreshCw
                  size={13}
                  className={isRefreshing ? "feed-spin" : undefined}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            <PostComposer
              onPostCreated={(newPost) => {
                setPosts((current) => [newPost, ...current]);
              }}
            />

            {feedError ? (
              <div className="feed-alert error" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{feedError}</span>
              </div>
            ) : null}

            {visiblePosts.length === 0 ? (
              <div className="feed-state-card">
                <div className="feed-state-icon" aria-hidden="true">
                  {activeTab === "Following" ? (
                    <Users size={20} />
                  ) : (
                    <Sparkles size={20} />
                  )}
                </div>
                <h3>
                  {activeTab === "Following"
                    ? "No posts from your connections yet"
                    : "The pipeline feed is ready for the first post"}
                </h3>
                <p>
                  {activeTab === "Following"
                    ? "Once you connect with other members, their posts will appear here alongside yours."
                    : "Share what you are building, designing, or learning right above to kick off the live feed."}
                </p>
                {activeTab === "Following" ? (
                  <div className="feed-state-actions">
                    <Link href="/connections" className="btn btn-primary">
                      Explore connections
                    </Link>
                    <button
                      type="button"
                      className="btn btn-subtle"
                      onClick={() => setActiveTab("For You")}
                    >
                      View all posts
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="post-list">
                {visiblePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPostUpdated={(updated) => {
                      setPosts((current) =>
                        current.map((item) =>
                          item.id === updated.id ? updated : item,
                        ),
                      );
                    }}
                    onPostDeleted={(deletedId) => {
                      setPosts((current) =>
                        current.filter((item) => item.id !== deletedId),
                      );
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}