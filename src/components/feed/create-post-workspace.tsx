"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { PostComposer } from "@/components/feed/post-composer";
import type { FeedPost } from "@/lib/feed";
import "./create-workspace.css";

export function CreatePostWorkspace() {
  const [recentPosts, setRecentPosts] = useState<FeedPost[]>([]);
  const [publishedNotice, setPublishedNotice] = useState(false);

  return (
    <div className="workspace-page">
      <header className="workspace-heading">
        <div className="workspace-heading-copy">
          <div className="workspace-eyebrow">
            <span className="workspace-eyebrow-mark" aria-hidden="true">
              <Sparkles size={13} />
            </span>
            Make something visible
          </div>
          <h1>Create</h1>
          <p>
            Publish a live update, project milestone, or work-in-progress photo
            directly to the SALIYO Talent Pipeline feed.
          </p>
        </div>

        <Link href="/" className="btn btn-subtle workspace-primary-action">
          Back to feed
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </header>

      {publishedNotice ? (
        <div className="create-workspace-alert" role="status">
          <span className="create-workspace-alert-copy">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>Your post is live on the SALIYO feed.</span>
          </span>
          <Link href="/" className="link-button">
            View on Home feed ↗
          </Link>
        </div>
      ) : null}

      <PostComposer
        onPostCreated={(newPost) => {
          setRecentPosts((current) => [newPost, ...current]);
          setPublishedNotice(true);
        }}
      />

      {recentPosts.length > 0 ? (
        <section className="create-recent-block" aria-label="Published just now">
          <p className="create-section-label">Published this session</p>
          <div className="post-list">
            {recentPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onPostUpdated={(updated) => {
                  setRecentPosts((current) =>
                    current.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  );
                }}
                onPostDeleted={(deletedId) => {
                  setRecentPosts((current) =>
                    current.filter((item) => item.id !== deletedId),
                  );
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="create-shortcuts" aria-label="Other workspace actions">
        <p className="create-section-label">More ways to build your presence</p>
        <div className="workspace-card-grid">
          <Link href="/profile" className="workspace-card">
            <span className="workspace-card-icon pink" aria-hidden="true">
              <UserRound size={18} />
            </span>
            <span className="workspace-card-eyebrow">IDENTITY</span>
            <strong>Update your profile</strong>
            <span className="workspace-card-description">
              Refine your bio, avatar, and skills so collaborators know what you
              do best.
            </span>
            <span className="workspace-card-action">
              Open profile <ArrowUpRight size={12} aria-hidden="true" />
            </span>
          </Link>

          <Link href="/connections" className="workspace-card">
            <span className="workspace-card-icon cyan" aria-hidden="true">
              <Users size={18} />
            </span>
            <span className="workspace-card-eyebrow">NETWORK</span>
            <strong>Find collaborators</strong>
            <span className="workspace-card-description">
              Connect with creators, engineers, and builders across the
              Pipeline.
            </span>
            <span className="workspace-card-action">
              Explore connections <ArrowUpRight size={12} aria-hidden="true" />
            </span>
          </Link>

          <Link href="/opportunities" className="workspace-card">
            <span className="workspace-card-icon lime" aria-hidden="true">
              <BriefcaseBusiness size={18} />
            </span>
            <span className="workspace-card-eyebrow">OPPORTUNITIES</span>
            <strong>Browse opportunities</strong>
            <span className="workspace-card-description">
              Explore open collaborations, roles, and briefs as they launch on
              SALIYO.
            </span>
            <span className="workspace-card-action">
              View opportunities <ArrowUpRight size={12} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}