"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  PencilLine,
  Plus,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { ProfileEditorForm } from "@/components/profile/profile-editor-form";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import {
  resolveRelationship,
  type ConnectionRow,
} from "@/lib/connections";
import type { FeedPost } from "@/lib/feed";
import {
  VERIFICATION_PRICE_NGN,
  calculateProfileStrength,
  getInitials,
  isProfileComplete,
  isProfileVerified,
  type ProfileRecord,
} from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import "./profile.css";

const IS_PAYSTACK_ENABLED =
  process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "true";

type ProfileTab = "posts" | "media";

type ProfileViewProps = {
  initialProfile: ProfileRecord;
  isOwnProfile: boolean;
  viewerId: string;
  email?: string | null;
  initialPosts: FeedPost[];
  initialFollowerCount: number;
  initialConnectionCount: number;
  initialIsFollowing?: boolean;
  initialConnection?: ConnectionRow | null;
  initialNotice?: string | null;
  initialError?: string | null;
};

const BIO_URL_REGEX =
  /(https?:\/\/[^\s]+|(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\.[a-z]{2,})(?:\/[^\s]*)?)/gi;

function renderBioWithLinks(bio: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of bio.matchAll(BIO_URL_REGEX)) {
    const raw = match[0];
    const start = match.index ?? 0;

    if (start > lastIndex) {
      parts.push(bio.slice(lastIndex, start));
    }

    const cleaned = raw.replace(/[.,!?;:)\]]+$/, "");
    const trailing = raw.slice(cleaned.length);
    const href = /^https?:\/\//i.test(cleaned)
      ? cleaned
      : `https://${cleaned}`;

    parts.push(
      <a
        key={`${start}-${cleaned}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="profile-bio-link"
      >
        {cleaned}
      </a>,
    );

    if (trailing) {
      parts.push(trailing);
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < bio.length) {
    parts.push(bio.slice(lastIndex));
  }

  return parts;
}

export function ProfileView({
  initialProfile,
  isOwnProfile,
  viewerId,
  email = null,
  initialPosts,
  initialFollowerCount,
  initialConnectionCount,
  initialIsFollowing = false,
  initialConnection = null,
  initialNotice = null,
  initialError = null,
}: ProfileViewProps) {
  const [profile, setProfile] = useState<ProfileRecord>(initialProfile);
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");

  const [isEditing, setIsEditing] = useState(false);
  const [showVerifyPanel, setShowVerifyPanel] = useState(false);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [followerCount, setFollowerCount] = useState(initialFollowerCount);
  const [connectionCount, setConnectionCount] = useState(initialConnectionCount);
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [followBusy, setFollowBusy] = useState(false);

  const [connection, setConnection] = useState<ConnectionRow | null>(
    initialConnection,
  );
  const [connectBusy, setConnectBusy] = useState(false);

  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const complete = isProfileComplete(profile);
  const verified = isProfileVerified(profile);
  const strength = calculateProfileStrength(profile);
  const initials = getInitials(profile.display_name);
  const isFoundingMember = Boolean(profile.is_founding_member);
  const foundingRankLabel = profile.founding_rank
    ? `#${String(profile.founding_rank).padStart(2, "0")}`
    : null;

  const joinedLabel = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : null;

  const mediaPosts = posts.filter((post) => Boolean(post.image_url));
  const displayedPosts = activeTab === "media" ? mediaPosts : posts;

  const relation = resolveRelationship(
    viewerId,
    profile.id,
    connection ? [connection] : [],
  );

  async function handleCopyFoundingCode() {
    if (!profile.early_access_code) return;
    try {
      await navigator.clipboard.writeText(profile.early_access_code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setErrorMessage(
        "Could not copy code automatically. You can select and copy it manually.",
      );
    }
  }

  function handlePostUpdated(updated: FeedPost) {
    setPosts((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  function handlePostDeleted(postId: string) {
    setPosts((current) => current.filter((item) => item.id !== postId));
  }

  async function handleToggleFollow() {
    if (isOwnProfile || followBusy) return;
    setErrorMessage(null);
    setNotice(null);

    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);
    setFollowerCount((count) => Math.max(0, count + (nextFollowing ? 1 : -1)));
    setFollowBusy(true);

    try {
      const supabase = createClient();

      if (nextFollowing) {
        const { error } = await supabase.from("follows").insert({
          follower_id: viewerId,
          following_id: profile.id,
        });

        if (error && error.code !== "23505") {
          setIsFollowing(false);
          setFollowerCount((count) => Math.max(0, count - 1));
          setErrorMessage(error.message);
        }
      } else {
        const { error } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", viewerId)
          .eq("following_id", profile.id);

        if (error) {
          setIsFollowing(true);
          setFollowerCount((count) => count + 1);
          setErrorMessage(error.message);
        }
      }
    } catch {
      setIsFollowing(!nextFollowing);
      setFollowerCount((count) =>
        Math.max(0, count + (nextFollowing ? -1 : 1)),
      );
      setErrorMessage("Could not update follow status right now.");
    } finally {
      setFollowBusy(false);
    }
  }

  async function handleSendConnection() {
    if (isOwnProfile || connectBusy) return;
    setErrorMessage(null);
    setNotice(null);
    setConnectBusy(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("connections")
        .insert({
          requester_id: viewerId,
          recipient_id: profile.id,
          status: "pending",
        })
        .select("id, requester_id, recipient_id, status, created_at, updated_at")
        .single();

      if (error) {
        setErrorMessage(
          error.code === "23505"
            ? "A connection request already exists between you two."
            : error.message,
        );
        return;
      }

      setConnection(data as ConnectionRow);
      setNotice(`Connection request sent to ${profile.display_name}.`);
    } catch {
      setErrorMessage("Could not send connection request right now.");
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleCancelConnection() {
    if (!connection || connectBusy) return;
    setErrorMessage(null);
    setNotice(null);
    setConnectBusy(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("connections")
        .delete()
        .eq("id", connection.id)
        .eq("requester_id", viewerId)
        .eq("status", "pending");

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setConnection(null);
      setNotice(`Cancelled your request to ${profile.display_name}.`);
    } catch {
      setErrorMessage("Could not cancel this request right now.");
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleRespondConnection(nextStatus: "accepted" | "declined") {
    if (!connection || connectBusy) return;
    setErrorMessage(null);
    setNotice(null);
    setConnectBusy(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("connections")
        .update({
          status: nextStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", connection.id)
        .eq("recipient_id", viewerId)
        .select("id, requester_id, recipient_id, status, created_at, updated_at")
        .single();

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setConnection(data as ConnectionRow);
      if (nextStatus === "accepted") {
        setConnectionCount((count) => count + 1);
        setNotice(`You are now connected with ${profile.display_name}.`);
      } else {
        setNotice(`Declined request from ${profile.display_name}.`);
      }
    } catch {
      setErrorMessage("Could not update this connection request.");
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleStartVerificationCheckout() {
    if (!IS_PAYSTACK_ENABLED || isStartingCheckout) return;
    setErrorMessage(null);
    setNotice(null);
    setIsStartingCheckout(true);

    try {
      const response = await fetch("/api/verification/initialize", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        authorizationUrl?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.authorizationUrl) {
        setErrorMessage(
          payload?.error ??
            "Verification checkout is being finalized. Add your Paystack keys to enable live billing.",
        );
        return;
      }

      window.location.href = payload.authorizationUrl;
    } catch {
      setErrorMessage(
        "Could not start Paystack checkout right now. Please try again.",
      );
    } finally {
      setIsStartingCheckout(false);
    }
  }

  return (
    <div className="profile-page">
      {!isOwnProfile ? (
        <div className="profile-back-bar">
          <Link href="/connections" className="profile-back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to network
          </Link>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="profile-alert error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="profile-alert success" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <section className="profile-showcase-card">
        <div className="profile-banner" aria-hidden="true" />

        <div className="profile-showcase-body">
          <div className="profile-avatar-action-row">
            <div className="profile-avatar-frame">
              <span className="avatar violet profile-avatar-xl">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="avatar-img"
                  />
                ) : (
                  initials
                )}
              </span>

              {isOwnProfile ? (
                <button
                  type="button"
                  className="profile-avatar-cam-btn"
                  onClick={() => {
                    setNotice(null);
                    setShowVerifyPanel(false);
                    setIsEditing(true);
                  }}
                  aria-label="Update profile photo"
                  title="Update profile photo"
                >
                  <Camera size={14} />
                </button>
              ) : null}
            </div>

            <div className="profile-hero-actions">
              {isOwnProfile ? (
                <>
                  {!complete && !isEditing ? (
                    <Link href="/onboarding" className="btn btn-subtle">
                      Finish onboarding
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-subtle"
                    onClick={() => {
                      setNotice(null);
                      setShowVerifyPanel(false);
                      setIsEditing((current) => !current);
                    }}
                  >
                    <PencilLine size={14} aria-hidden="true" />
                    {isEditing ? "Close editor" : "Edit profile"}
                  </button>
                  {verified ? (
                    <span className="verified-active-pill">
                      <VerifiedBadge size={15} />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-verify"
                      onClick={() => {
                        setErrorMessage(null);
                        setIsEditing(false);
                        setShowVerifyPanel((current) => !current);
                      }}
                    >
                      <Sparkles size={13} aria-hidden="true" />
                      Get Verified
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={`btn ${isFollowing ? "btn-subtle" : "btn-primary"}`}
                    onClick={handleToggleFollow}
                    disabled={followBusy}
                  >
                    {followBusy ? (
                      <Loader2
                        size={14}
                        className="profile-spin"
                        aria-hidden="true"
                      />
                    ) : isFollowing ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Plus size={14} aria-hidden="true" />
                    )}
                    {isFollowing ? "Following" : "Follow"}
                  </button>

                  {relation.kind === "none" ? (
                    <button
                      type="button"
                      className="btn btn-subtle"
                      onClick={handleSendConnection}
                      disabled={connectBusy}
                    >
                      {connectBusy ? (
                        <Loader2
                          size={14}
                          className="profile-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <UserPlus size={14} aria-hidden="true" />
                      )}
                      Connect
                    </button>
                  ) : null}

                  {relation.kind === "outgoing_pending" ? (
                    <button
                      type="button"
                      className="btn btn-subtle"
                      onClick={handleCancelConnection}
                      disabled={connectBusy}
                      title="Click to cancel pending request"
                    >
                      {connectBusy ? (
                        <Loader2
                          size={14}
                          className="profile-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock size={14} aria-hidden="true" />
                      )}
                      Pending · Cancel
                    </button>
                  ) : null}

                  {relation.kind === "incoming_pending" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleRespondConnection("accepted")}
                        disabled={connectBusy}
                      >
                        <Check size={14} aria-hidden="true" />
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-subtle"
                        onClick={() => handleRespondConnection("declined")}
                        disabled={connectBusy}
                      >
                        <X size={14} aria-hidden="true" />
                        Decline
                      </button>
                    </>
                  ) : null}

                  {relation.kind === "accepted" ? (
                    <>
                      <span className="verified-active-pill">
                        <UserCheck size={13} aria-hidden="true" />
                        Connected
                      </span>
                      <Link
                        href={`/messages?with=${encodeURIComponent(profile.id)}`}
                        className="btn btn-subtle"
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                        Message
                      </Link>
                    </>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="profile-name-row">
            <h1>{profile.display_name}</h1>
            {verified ? <VerifiedBadge size={20} /> : null}
            {isFoundingMember ? (
              <span className="founding-profile-badge">
                <Sparkles size={11} aria-hidden="true" />
                Founding 50{foundingRankLabel ? ` · ${foundingRankLabel}` : ""}
              </span>
            ) : null}
          </div>

          <div className="profile-handle-row">
            <span>
              {profile.username
                ? `@${profile.username}`
                : email ?? "SALIYO member"}
            </span>
            {joinedLabel ? <span>· Joined {joinedLabel}</span> : null}
            {isOwnProfile && !complete ? (
              <span className="profile-pill incomplete">
                <AlertCircle size={11} aria-hidden="true" />
                Handle needed
              </span>
            ) : null}
          </div>

          <div className="profile-stats-row">
            <span className="profile-stat-item">
              <strong>{followerCount}</strong>
              <span>{followerCount === 1 ? "Follower" : "Followers"}</span>
            </span>
            <span className="profile-stat-dot" aria-hidden="true">
              ·
            </span>
            <span className="profile-stat-item">
              <strong>{connectionCount}</strong>
              <span>
                {connectionCount === 1 ? "Connection" : "Connections"}
              </span>
            </span>
            <span className="profile-stat-dot" aria-hidden="true">
              ·
            </span>
            <span className="profile-stat-item">
              <strong>{posts.length}</strong>
              <span>{posts.length === 1 ? "Post" : "Posts"}</span>
            </span>
            {isOwnProfile ? (
              <>
                <span className="profile-stat-dot" aria-hidden="true">
                  ·
                </span>
                <span className="profile-stat-item">
                  <strong>{strength}%</strong>
                  <span>Momentum</span>
                </span>
              </>
            ) : null}
          </div>

          {profile.bio ? (
            <p className="profile-bio-text">{renderBioWithLinks(profile.bio)}</p>
          ) : isOwnProfile ? (
            <p className="profile-bio-empty">
              No description yet. Click Edit profile to introduce yourself and
              drop links to your portfolio or socials.
            </p>
          ) : null}

          {profile.skills.length > 0 ? (
            <div className="profile-skills-inline" aria-label="Skills and niches">
              {profile.skills.map((skill) => (
                <span className="skill-chip" key={skill}>
                  {skill}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {isOwnProfile && isFoundingMember && profile.early_access_code ? (
        <section
          className="founding-member-card"
          aria-label="Founding 50 Launch Token Reward"
        >
          <div className="founding-member-left">
            <div className="founding-member-icon" aria-hidden="true">
              <Gift size={18} />
            </div>
            <div className="founding-member-copy">
              <div className="founding-member-eyebrow">
                <span>FOUNDING 50 REWARD</span>
                {foundingRankLabel ? (
                  <span>· SPOT {foundingRankLabel} OF 50</span>
                ) : null}
              </div>
              <h2>Your free launch tokens are reserved</h2>
              <p>
                Only you can see this code. Keep it handy — your Founding 50
                token drop will be credited automatically when tokens launch.
              </p>
            </div>
          </div>

          <div className="founding-code-box">
            <div className="founding-code-value">
              <span>Early-access code</span>
              <code>{profile.early_access_code}</code>
            </div>
            <button
              type="button"
              className="btn btn-primary founding-copy-btn"
              onClick={handleCopyFoundingCode}
            >
              {copiedCode ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={13} aria-hidden="true" />
                  Copy code
                </>
              )}
            </button>
          </div>
        </section>
      ) : null}

      {isOwnProfile && showVerifyPanel && !verified ? (
        <section className="verify-card" aria-label="SALIYO Verification">
          <div className="verify-card-top">
            <div>
              <h2>
                <VerifiedBadge size={19} />
                Get SALIYO Verified
              </h2>
              <p>
                Stand out across the Talent Pipeline with a verified badge beside
                your name on your profile, posts, and network cards.
              </p>
            </div>
            <span className="verify-price-pill">
              {IS_PAYSTACK_ENABLED
                ? `₦${VERIFICATION_PRICE_NGN.toLocaleString()}/month`
                : "Opening soon"}
            </span>
          </div>

          <ul className="verify-perks">
            <li>
              <CheckCircle2 size={15} aria-hidden="true" />
              Verified checkmark next to your name across SALIYO
            </li>
            <li>
              <CheckCircle2 size={15} aria-hidden="true" />
              Stronger credibility with collaborators, recruiters, and clients
            </li>
            <li>
              <CheckCircle2 size={15} aria-hidden="true" />
              {IS_PAYSTACK_ENABLED
                ? "Billed monthly via Paystack — cancel renewal anytime"
                : "Verification billing is opening soon — check back shortly"}
            </li>
          </ul>

          <div className="verify-actions">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={() => setShowVerifyPanel(false)}
              disabled={isStartingCheckout}
            >
              {IS_PAYSTACK_ENABLED ? "Not now" : "Close"}
            </button>
            {IS_PAYSTACK_ENABLED ? (
              <button
                type="button"
                className="btn-verify"
                onClick={handleStartVerificationCheckout}
                disabled={isStartingCheckout}
              >
                {isStartingCheckout ? (
                  <>
                    <Loader2 size={13} className="profile-spin" aria-hidden="true" />
                    Connecting to Paystack...
                  </>
                ) : (
                  <>
                    <Sparkles size={13} aria-hidden="true" />
                    Continue to Paystack (₦{VERIFICATION_PRICE_NGN.toLocaleString()}/mo)
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                className="btn-verify"
                disabled
                style={{ opacity: 0.65, cursor: "not-allowed" }}
              >
                <Clock size={13} aria-hidden="true" />
                Verification Billing Opening Soon
              </button>
            )}
          </div>
        </section>
      ) : null}

      {isOwnProfile && isEditing ? (
        <section className="profile-section-card">
          <div className="profile-section-head">
            <h2>Edit your profile</h2>
            <span>Photo, bio &amp; skills saved directly to Supabase</span>
          </div>
          <ProfileEditorForm
            initialProfile={profile}
            mode="edit"
            onCancel={() => setIsEditing(false)}
            onSaved={(updated) => {
              setProfile((current) => ({ ...current, ...updated }));
              setPosts((current) =>
                current.map((item) =>
                  item.author_id === updated.id
                    ? {
                        ...item,
                        author: {
                          ...item.author,
                          display_name: updated.display_name,
                          username: updated.username,
                          avatar_url: updated.avatar_url,
                        },
                      }
                    : item,
                ),
              );
              setIsEditing(false);
              setNotice("Your profile changes have been saved.");
            }}
          />
        </section>
      ) : null}

      <section className="profile-feed-shell" aria-label="Member posts">
        <div className="profile-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "posts"}
            className={`profile-tab-btn ${activeTab === "posts" ? "active" : ""}`}
            onClick={() => setActiveTab("posts")}
          >
            Posts
            <span className="profile-tab-count">{posts.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "media"}
            className={`profile-tab-btn ${activeTab === "media" ? "active" : ""}`}
            onClick={() => setActiveTab("media")}
          >
            <ImageIcon size={14} aria-hidden="true" />
            Media
            <span className="profile-tab-count">{mediaPosts.length}</span>
          </button>
        </div>

        {displayedPosts.length === 0 ? (
          <div className="profile-empty-posts">
            <h3>
              {activeTab === "media"
                ? "No media posts yet"
                : isOwnProfile
                  ? "You haven't posted yet"
                  : `${profile.display_name} hasn't posted yet`}
            </h3>
            <p>
              {activeTab === "media"
                ? "Posts that include photos or work previews will appear here."
                : isOwnProfile
                  ? "Every update you share in the feed automatically appears here on your profile."
                  : "Check back later for updates and project drops."}
            </p>
            {isOwnProfile ? (
              <Link href="/create" className="btn btn-primary">
                <Plus size={14} aria-hidden="true" />
                Create your first post
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="profile-posts-stack">
            {displayedPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onPostUpdated={handlePostUpdated}
                onPostDeleted={handlePostDeleted}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}