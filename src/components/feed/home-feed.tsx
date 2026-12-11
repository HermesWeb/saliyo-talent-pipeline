"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Compass,
  Lock,
  LogIn,
  RefreshCw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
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

type FoundingStatus = {
  totalSpots: number;
  claimedSpots: number;
  remainingSpots: number;
};

type HomeFeedProps = {
  initialPosts: FeedPost[];
  connectedUserIds: string[];
  initialError?: string | null;
};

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
  memberCtaLabel: "Manage profile",
  memberCtaHref: "/profile",
};

const MOBILE_PIPELINE_TOPICS = [
  { tag: "#BuildInPublic", category: "Engineering & Product" },
  { tag: "#MotionDesign", category: "Creative Media" },
  { tag: "#PortfolioWeek", category: "Design & Visual Arts" },
  { tag: "#AfricanInnovation", category: "Across the Pipeline" },
];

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
  const [foundingStatus, setFoundingStatus] = useState<FoundingStatus | null>(
    null,
  );

  const [spotlightMuted, setSpotlightMuted] = useState(true);
  const spotlightVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = spotlightVideoRef.current;
    if (!video) return;

    video.defaultMuted = true;
    video.muted = true;
    video.play().catch(() => {
      // Autoplay may be deferred by strict device power-saving modes
    });
  }, []);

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
        // Keep guest view stable if counter fails to load
      }
    }

    void loadFoundingStatus();

    return () => {
      active = false;
    };
  }, [user]);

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

  const hasOpenFoundingSpots =
    foundingStatus === null || foundingStatus.remainingSpots > 0;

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
            autoPlay
            muted={spotlightMuted}
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            onClick={handleToggleSpotlightMute}
            style={{ cursor: "pointer" }}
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

          {user ? (
            <div className="hero-spotlight-actions">
              <Link
                className="btn btn-primary"
                href={HERO_SPOTLIGHT_SLOT.memberCtaHref}
              >
                {HERO_SPOTLIGHT_SLOT.memberCtaLabel}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </div>

        {!user ? (
          <div className="hero-spotlight-lock-strip">
            <div className="hero-spotlight-lock-icon" aria-hidden="true">
              <Lock size={16} />
            </div>
            <div className="hero-spotlight-lock-copy">
              <h2>Join to view the live SALIYO feed</h2>
              <p>
                Posts, reactions, and community conversations are protected for
                authenticated members. Create an account to see what builders
                and creatives are sharing.
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {!user ? (
        <div className="mobile-guest-stack">
          <section
            className="mobile-founding-card"
            aria-label="Founding 50 Launch Reward"
          >
            <div className="mobile-founding-top">
              <span className="mobile-founding-pill">
                <Sparkles size={11} aria-hidden="true" />
                Founding 50 Reward
              </span>

              <span className="mobile-founding-spots">
                {foundingStatus ? (
                  hasOpenFoundingSpots ? (
                    <>
                      <span className="live-dot" aria-hidden="true" />
                      <strong>{foundingStatus.remainingSpots}</strong> of{" "}
                      {foundingStatus.totalSpots} left
                    </>
                  ) : (
                    "All 50 spots claimed"
                  )
                ) : (
                  <>
                    <span className="live-dot" aria-hidden="true" />
                    Limited early access
                  </>
                )}
              </span>
            </div>

            <h3>
              {hasOpenFoundingSpots
                ? "Claim free launch tokens as a Founding 50 member"
                : "Join the SALIYO Talent Pipeline"}
            </h3>
            <p>
              {hasOpenFoundingSpots
                ? "The first 50 sign-ups automatically receive a unique early-access code in Notifications and on their profile."
                : "Create your profile, connect with builders and creatives, and explore verified opportunities."}
            </p>

            <div className="mobile-founding-meter" aria-hidden="true">
              <span style={{ width: `${foundingProgressPercent}%` }} />
            </div>

            <div className="mobile-founding-actions">
              <Link href="/register" className="btn btn-primary">
                {hasOpenFoundingSpots ? "Claim free tokens" : "Create account"}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login" className="btn btn-subtle">
                <LogIn size={14} aria-hidden="true" />
                Sign in
              </Link>
            </div>

            <div className="tablet-founding-link">
              <Link href="/register" className="link-button">
                {hasOpenFoundingSpots ? "Claim your spot ↗" : "Create account ↗"}
              </Link>
            </div>
          </section>

          <section
            className="mobile-topics-card"
            aria-label="Pipeline Topics"
          >
            <div className="mobile-topics-head">
              <div className="mobile-topics-title">
                <Compass size={14} aria-hidden="true" />
                <h3>Pipeline Topics</h3>
              </div>
              <Link href="/explore" className="link-button">
                Explore all
              </Link>
            </div>

            <div className="mobile-topics-strip">
              {MOBILE_PIPELINE_TOPICS.map((topic) => (
                <Link
                  key={topic.tag}
                  href="/explore"
                  className="mobile-topic-chip"
                >
                  <strong>{topic.tag}</strong>
                  <span>{topic.category}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {user ? (
        <section className="feed-section" aria-label="Community feed">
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
        </section>
      ) : null}
    </div>
  );
}