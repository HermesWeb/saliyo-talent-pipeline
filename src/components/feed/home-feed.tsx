"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Lock,
  RefreshCw,
  Sparkles,
  Users,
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
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url), post_reactions(user_id, reaction), comments(id)",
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
      <section className="hero-banner">
        <div className="hero-inner">
          <div className="hero-kicker">
            <span className="live-dot" /> Your talent. Your next chapter.
          </div>
          <h1>
            Show your talent.
            <br />
            <em>Build your future.</em>
          </h1>
          <p>
            A space to share your work, meet your people and find opportunities
            that move you forward.
          </p>
          <div className="hero-actions">
            {user ? (
              <>
                <Link className="btn btn-primary" href="/profile">
                  Manage your profile <ArrowUpRight size={15} />
                </Link>
                <Link className="btn btn-subtle" href="/opportunities">
                  Explore opportunities
                </Link>
                <Link className="btn btn-subtle" href="/tasks">
                  Daily Tasks ✦
                </Link>
              </>
            ) : (
              <>
                <Link className="btn btn-primary" href="/register">
                  Create account <ArrowUpRight size={15} />
                </Link>
                <Link className="btn btn-subtle" href="/login">
                  Sign in
                </Link>
                <Link className="btn btn-subtle" href="/opportunities">
                  Explore opportunities
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="orbit" />
          <div className="hero-glyph">
            <svg viewBox="0 0 64 64" fill="none">
              <path
                d="M17 18 32 9l15 9v13L32 40 17 31V18Z"
                stroke="white"
                strokeWidth="4.4"
                strokeLinejoin="round"
              />
              <path
                d="m17 31 15 9v15l-15-9V31Zm30 0-15 9v15l15-9V31Z"
                stroke="white"
                strokeWidth="4.4"
                strokeLinejoin="round"
              />
              <path d="m24 22 8-5 8 5-8 5-8-5Z" fill="#B8F52F" />
            </svg>
          </div>
        </div>
      </section>

      <section className="feed-section" aria-label="Community feed">
        {!user ? (
          <div className="feed-state-card">
            <div className="feed-state-icon" aria-hidden="true">
              <Lock size={20} />
            </div>
            <h3>Sign in to view the live SALIYO feed</h3>
            <p>
              Posts, reactions, and community conversations are protected for
              authenticated members. Sign in or create an account to see what
              builders and creatives are sharing.
            </p>
            <div className="feed-state-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login" className="btn btn-subtle">
                Sign in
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