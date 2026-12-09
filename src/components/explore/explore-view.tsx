"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Camera,
  Code2,
  Compass,
  Lock,
  Music2,
  Palette,
  PenTool,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import type { FeedPost } from "@/lib/feed";
import { getInitials, isProfileVerified } from "@/lib/profile";
import "./explore.css";

export type ExploreMember = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  skills: string[] | null;
  is_verified?: boolean | null;
  verified_until?: string | null;
  is_founding_member?: boolean | null;
  founding_rank?: number | null;
};

type NicheDefinition = {
  id: string;
  label: string;
  description: string;
  icon: typeof Compass;
  keywords: string[];
};

const NICHES: NicheDefinition[] = [
  {
    id: "all",
    label: "All Talent",
    description: "Every builder, designer, and creative across SALIYO.",
    icon: Compass,
    keywords: [],
  },
  {
    id: "tech",
    label: "Technology & Product",
    description: "Software development, product design, data, AI, and engineering.",
    icon: Code2,
    keywords: [
      "frontend",
      "backend",
      "software",
      "developer",
      "engineer",
      "product",
      "data",
      "ai",
      "machine learning",
      "mobile",
      "code",
      "web",
    ],
  },
  {
    id: "design",
    label: "Design & Visual Arts",
    description: "UI/UX, brand systems, illustration, motion design, and digital art.",
    icon: Palette,
    keywords: [
      "design",
      "ui",
      "ux",
      "motion",
      "art",
      "brand",
      "illustration",
      "graphic",
      "visual",
      "figma",
    ],
  },
  {
    id: "film",
    label: "Film & Photography",
    description: "Filmmakers, editors, cinematographers, and visual storytellers.",
    icon: Camera,
    keywords: ["film", "video", "photo", "camera", "edit", "cinema", "media"],
  },
  {
    id: "music",
    label: "Music & Performance",
    description: "Musicians, producers, sound engineers, and performers.",
    icon: Music2,
    keywords: ["music", "audio", "sound", "producer", "perform", "singer", "dj"],
  },
  {
    id: "writing",
    label: "Writing & Strategy",
    description: "Copywriters, strategists, community builders, and storytellers.",
    icon: PenTool,
    keywords: [
      "write",
      "copywriting",
      "strategy",
      "community",
      "content",
      "journal",
      "marketing",
    ],
  },
];

const FEATURED_TOPICS = [
  { tag: "#BuildInPublic", query: "build" },
  { tag: "#MotionDesign", query: "motion" },
  { tag: "#PortfolioWeek", query: "design" },
  { tag: "#AfricanInnovation", query: "ai" },
];

type ExploreViewProps = {
  initialMembers: ExploreMember[];
  initialPosts: FeedPost[];
  isAuthenticated: boolean;
  currentUserId: string | null;
  initialQuery?: string;
};

export function ExploreView({
  initialMembers,
  initialPosts,
  isAuthenticated,
  currentUserId,
  initialQuery = "",
}: ExploreViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedNiche, setSelectedNiche] = useState("all");
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);

  const activeNiche =
    NICHES.find((item) => item.id === selectedNiche) ?? NICHES[0];

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return initialMembers.filter((member) => {
      const skillsText = (member.skills ?? []).join(" ").toLowerCase();
      const haystack = `${member.display_name} ${member.username ?? ""} ${member.bio ?? ""} ${skillsText}`.toLowerCase();

      if (q && !haystack.includes(q)) {
        return false;
      }

      if (activeNiche.id !== "all") {
        return activeNiche.keywords.some((kw) => haystack.includes(kw));
      }

      return true;
    });
  }, [activeNiche, initialMembers, searchQuery]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && activeNiche.id === "all") return posts;

    return posts.filter((post) => {
      const haystack = `${post.content} ${post.author.display_name} ${post.author.username ?? ""}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (activeNiche.id !== "all") {
        return activeNiche.keywords.some((kw) => haystack.includes(kw));
      }
      return true;
    });
  }, [activeNiche, posts, searchQuery]);

  const hasActiveFilter = Boolean(searchQuery.trim()) || selectedNiche !== "all";

  return (
    <div className="explore-page">
      <header className="explore-header">
        <div>
          <span className="explore-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            TALENT SHOWCASE
          </span>
          <h1>Explore the Pipeline</h1>
          <p>
            Discover builders, creatives, disciplines, and live work across
            SALIYO AI.
          </p>
        </div>

        <Link
          href={isAuthenticated ? "/connections" : "/register"}
          className="btn btn-primary"
        >
          {isAuthenticated ? "Grow network" : "Join the pipeline"}
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </header>

      <section className="explore-controls" aria-label="Search and filters">
        <div className="explore-search-wrap">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            className="explore-search-input"
            placeholder="Search people, skills (e.g. UI/UX, AI, Video), or posts..."
            aria-label="Search SALIYO talent and posts"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          {hasActiveFilter ? (
            <button
              type="button"
              className="explore-clear-btn"
              onClick={() => {
                setSearchQuery("");
                setSelectedNiche("all");
              }}
            >
              Reset
            </button>
          ) : null}
        </div>

        <div className="explore-niche-strip" role="tablist" aria-label="Disciplines">
          {NICHES.map((niche) => {
            const Icon = niche.icon;
            const active = selectedNiche === niche.id;
            return (
              <button
                key={niche.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`explore-niche-pill ${active ? "active" : ""}`}
                onClick={() => setSelectedNiche(niche.id)}
              >
                <Icon size={14} aria-hidden="true" />
                {niche.label}
              </button>
            );
          })}
        </div>

        <div className="explore-topics-row" aria-label="Featured topics">
          {FEATURED_TOPICS.map((topic) => {
            const isSelected =
              searchQuery.trim().toLowerCase() === topic.query.toLowerCase();
            return (
              <button
                key={topic.tag}
                type="button"
                className={`explore-topic-tag ${isSelected ? "active" : ""}`}
                onClick={() =>
                  setSearchQuery(isSelected ? "" : topic.query)
                }
              >
                {topic.tag}
              </button>
            );
          })}
        </div>
      </section>

      <section className="explore-section" aria-label="Featured disciplines">
        <div className="explore-section-head">
          <h2>Browse by discipline</h2>
          <span>Tap a category to filter</span>
        </div>

        <div className="explore-discipline-grid">
          {NICHES.filter((item) => item.id !== "all").map((niche) => {
            const Icon = niche.icon;
            const active = selectedNiche === niche.id;
            return (
              <button
                key={niche.id}
                type="button"
                className={`explore-discipline-card ${active ? "active" : ""}`}
                onClick={() =>
                  setSelectedNiche(active ? "all" : niche.id)
                }
              >
                <span className="explore-discipline-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <strong>{niche.label}</strong>
                <p>{niche.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="explore-section" aria-label="Talent directory">
        <div className="explore-section-head">
          <h2>Builders &amp; creatives</h2>
          <span>
            {filteredMembers.length}{" "}
            {filteredMembers.length === 1 ? "member" : "members"}
          </span>
        </div>

        {!isAuthenticated ? (
          <div className="explore-guest-banner">
            <div>
              <h3>Sign in to browse full profiles &amp; connect directly</h3>
              <p>
                Create a free account to explore member portfolios, follow
                talent, and claim one of the Founding 50 token spots.
              </p>
            </div>
            <div className="explore-guest-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login?next=/explore" className="btn btn-subtle">
                Sign in
              </Link>
            </div>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="explore-empty-card">
            <Users size={22} aria-hidden="true" />
            <h3>No members match that filter yet</h3>
            <p>
              Try a broader skill keyword or clear your discipline filter to see
              everyone building in the pipeline.
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedNiche("all");
                }}
              >
                Show all members
              </button>
            ) : null}
          </div>
        ) : (
          <div className="explore-talent-grid">
            {filteredMembers.map((member) => {
              const verified = isProfileVerified(member);
              const isMe = currentUserId === member.id;
              const profileHref = isMe
                ? "/profile"
                : `/profile/${member.username ?? member.id}`;
              const skills = Array.isArray(member.skills)
                ? member.skills.slice(0, 4)
                : [];

              return (
                <article key={member.id} className="explore-talent-card">
                  <div className="explore-talent-top">
                    <span className="avatar violet explore-talent-avatar">
                      {member.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={member.avatar_url}
                          alt={member.display_name}
                          className="avatar-img"
                        />
                      ) : (
                        getInitials(member.display_name)
                      )}
                    </span>

                    <div className="explore-talent-meta">
                      <div className="explore-talent-name">
                        <strong>{member.display_name}</strong>
                        {verified ? <VerifiedBadge size={15} /> : null}
                        {member.is_founding_member ? (
                          <span className="explore-founding-chip">
                            <Sparkles size={9} aria-hidden="true" />
                            Founding 50
                          </span>
                        ) : null}
                      </div>
                      <span className="explore-talent-handle">
                        {member.username ? `@${member.username}` : "SALIYO member"}
                      </span>
                    </div>
                  </div>

                  {member.bio ? (
                    <p className="explore-talent-bio">{member.bio}</p>
                  ) : null}

                  {skills.length > 0 ? (
                    <div className="explore-talent-skills">
                      {skills.map((skill) => (
                        <span key={skill} className="explore-skill-pill">
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="explore-talent-footer">
                    <span className="explore-talent-handle">
                      {isMe ? "Your profile" : "Talent Pipeline"}
                    </span>
                    <Link href={profileHref} className="btn btn-subtle">
                      View profile
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isAuthenticated ? (
        <section className="explore-section" aria-label="Public showcase posts">
          <div className="explore-section-head">
            <h2>Recent public showcases</h2>
            <span>
              {filteredPosts.length}{" "}
              {filteredPosts.length === 1 ? "post" : "posts"}
            </span>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="explore-empty-card">
              <Sparkles size={20} aria-hidden="true" />
              <h3>No matching public posts yet</h3>
              <p>
                Share a project update or clear your filter to explore what the
                community is shipping.
              </p>
            </div>
          ) : (
            <div className="post-list">
              {filteredPosts.map((post) => (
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
      ) : (
        <section className="explore-empty-card" aria-label="Protected showcase">
          <Lock size={20} aria-hidden="true" />
          <h3>Member showcases are protected</h3>
          <p>
            Public posts, portfolio drops, and community threads unlock as soon
            as you sign in.
          </p>
        </section>
      )}
    </div>
  );
}