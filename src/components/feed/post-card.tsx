"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Award,
  Check,
  HeartHandshake,
  Lightbulb,
  Loader2,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { getInitials, isProfileVerified } from "@/lib/profile";
import {
  REACTION_OPTIONS,
  extractHashtags,
  formatRelativeTime,
  normalizeFeedComment,
  type FeedComment,
  type FeedPost,
  type RawCommentRow,
  type ReactionType,
} from "@/lib/feed";
import "./feed.css";

type PostCardProps = {
  post: FeedPost;
  onPostUpdated: (post: FeedPost) => void;
  onPostDeleted: (postId: string) => void;
};

function ReactionIcon({ type, size = 14 }: { type: ReactionType; size?: number }) {
  switch (type) {
    case "celebrate":
      return <Award size={size} aria-hidden="true" />;
    case "insightful":
      return <Lightbulb size={size} aria-hidden="true" />;
    case "support":
      return <HeartHandshake size={size} aria-hidden="true" />;
    default:
      return <ThumbsUp size={size} aria-hidden="true" />;
  }
}

export function PostCard({
  post,
  onPostUpdated,
  onPostDeleted,
}: PostCardProps) {
  const { user, profile, displayName } = useAuth();

  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  const isAuthor = Boolean(user && user.id === post.author_id);
  const authorHref = isAuthor ? "/profile" : `/profile/${post.author_id}`;
  const hashtags = extractHashtags(post.content);
  const authorInitials = getInitials(post.author.display_name);

  async function handleReaction(targetType: ReactionType) {
    if (!user || isReacting) return;
    setCardError(null);
    setShowReactionPicker(false);

    const previousPost = post;
    const nextCounts = { ...post.reactionCounts };
    let nextTotal = post.totalReactions;
    let nextMyReaction: ReactionType | null = null;

    if (post.myReaction === targetType) {
      nextCounts[targetType] = Math.max(0, nextCounts[targetType] - 1);
      nextTotal = Math.max(0, nextTotal - 1);
      nextMyReaction = null;
    } else {
      if (post.myReaction) {
        nextCounts[post.myReaction] = Math.max(
          0,
          nextCounts[post.myReaction] - 1,
        );
      } else {
        nextTotal += 1;
      }
      nextCounts[targetType] += 1;
      nextMyReaction = targetType;
    }

    onPostUpdated({
      ...post,
      reactionCounts: nextCounts,
      totalReactions: nextTotal,
      myReaction: nextMyReaction,
    });

    setIsReacting(true);

    try {
      const supabase = createClient();

      if (previousPost.myReaction) {
        const { error: deleteError } = await supabase
          .from("post_reactions")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);

        if (deleteError) {
          onPostUpdated(previousPost);
          setCardError(deleteError.message);
          return;
        }
      }

      if (nextMyReaction) {
        const { error: insertError } = await supabase
          .from("post_reactions")
          .insert({
            post_id: post.id,
            user_id: user.id,
            reaction: nextMyReaction,
          });

        if (insertError) {
          onPostUpdated(previousPost);
          setCardError(insertError.message);
        }
      }
    } catch {
      onPostUpdated(previousPost);
      setCardError("Could not update your reaction. Please try again.");
    } finally {
      setIsReacting(false);
    }
  }

  async function handleDeletePost() {
    if (!user || !isAuthor || isDeleting) return;
    setCardError(null);
    setIsDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("author_id", user.id);

      if (error) {
        setCardError(error.message);
        setConfirmingDelete(false);
        return;
      }

      onPostDeleted(post.id);
    } catch {
      setCardError("Could not delete this post right now.");
      setConfirmingDelete(false);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleToggleComments() {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    setCardError(null);

    if (!nextOpen || commentsLoaded || loadingComments) return;

    setLoadingComments(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("comments")
        .select(
          "id, post_id, author_id, content, created_at, author:profiles!comments_author_id_fkey(id, username, display_name, avatar_url, is_verified, verified_until)",
        )
        .eq("post_id", post.id)
        .order("created_at", { ascending: true });

      if (error) {
        setCardError(error.message);
        return;
      }

      const normalized = ((data ?? []) as RawCommentRow[]).map(
        normalizeFeedComment,
      );
      setComments(normalized);
      setCommentsLoaded(true);
      if (normalized.length !== post.commentCount) {
        onPostUpdated({ ...post, commentCount: normalized.length });
      }
    } catch {
      setCardError("Could not load comments right now.");
    } finally {
      setLoadingComments(false);
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || submittingComment) return;
    setCardError(null);

    const trimmed = commentDraft.trim();
    if (!trimmed) return;

    setSubmittingComment(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("comments")
        .insert({
          post_id: post.id,
          author_id: user.id,
          content: trimmed,
        })
        .select("id, post_id, author_id, content, created_at")
        .single();

      if (error) {
        setCardError(error.message);
        return;
      }

      const created: FeedComment = {
        id: data.id,
        post_id: data.post_id,
        author_id: data.author_id,
        content: data.content,
        created_at: data.created_at,
        author: {
          id: user.id,
          username: profile?.username ?? null,
          display_name: displayName,
          avatar_url: profile?.avatar_url ?? null,
          is_verified: profile?.is_verified ?? false,
          verified_until: profile?.verified_until ?? null,
        },
      };

      setComments((current) => [...current, created]);
      setCommentsLoaded(true);
      setCommentDraft("");
      onPostUpdated({ ...post, commentCount: post.commentCount + 1 });
    } catch {
      setCardError("Could not post your comment right now.");
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!user || deletingCommentId) return;
    setCardError(null);
    setDeletingCommentId(commentId);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("comments")
        .delete()
        .eq("id", commentId)
        .eq("author_id", user.id);

      if (error) {
        setCardError(error.message);
        return;
      }

      setComments((current) => current.filter((item) => item.id !== commentId));
      onPostUpdated({
        ...post,
        commentCount: Math.max(0, post.commentCount - 1),
      });
    } catch {
      setCardError("Could not delete this comment right now.");
    } finally {
      setDeletingCommentId(null);
    }
  }

  async function handleShare() {
    try {
      const shareUrl = `${window.location.origin}/#post-${post.id}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCardError("Could not copy post link on this browser.");
    }
  }

  const activeReactionMeta = REACTION_OPTIONS.find(
    (item) => item.type === post.myReaction,
  );

  const nonZeroReactions = REACTION_OPTIONS.filter(
    (item) => post.reactionCounts[item.type] > 0,
  );

  return (
    <article className="live-post-card" id={`post-${post.id}`}>
      <div className="post-top">
        <Link
          href={authorHref}
          aria-label={`View ${post.author.display_name}'s profile`}
          style={{ display: "inline-flex", flexShrink: 0 }}
        >
          <span className="avatar violet">
            {post.author.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.author.avatar_url}
                alt={post.author.display_name}
                className="avatar-img"
              />
            ) : (
              authorInitials
            )}
          </span>
        </Link>

        <div className="post-author">
          <strong>
            <Link
              href={authorHref}
              style={{
                color: "inherit",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <span>{post.author.display_name}</span>
              {isProfileVerified(post.author) ? (
                <VerifiedBadge size={14} />
              ) : null}
            </Link>
            {post.visibility === "community" ? (
              <span className="post-visibility-pill">Community</span>
            ) : null}
          </strong>
          <small>
            {post.author.username ? (
              <>
                <Link
                  href={authorHref}
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  @{post.author.username}
                </Link>
                {" · "}
              </>
            ) : null}
            {formatRelativeTime(post.created_at)}
          </small>
        </div>

        {isAuthor ? (
          confirmingDelete ? (
            <div className="post-delete-confirm">
              <button
                type="button"
                className="post-delete-btn danger"
                onClick={handleDeletePost}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <Loader2 size={13} className="feed-spin" />
                ) : (
                  "Delete"
                )}
              </button>
              <button
                type="button"
                className="post-delete-btn"
                onClick={() => setConfirmingDelete(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="post-delete-btn"
              onClick={() => setConfirmingDelete(true)}
              aria-label="Delete post"
              title="Delete post"
            >
              <Trash2 size={15} />
            </button>
          )
        ) : null}
      </div>

      {cardError ? (
        <div style={{ padding: "0 16px" }}>
          <div className="feed-alert error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{cardError}</span>
          </div>
        </div>
      ) : null}

      <p className="live-post-copy">{post.content}</p>

      {post.image_url ? (
        <div className="live-post-image-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.image_url}
            alt={`Attachment by ${post.author.display_name}`}
            className="live-post-image"
          />
        </div>
      ) : null}

      {hashtags.length > 0 ? (
        <div className="post-tags">
          {hashtags.map((tag, index) => (
            <span className={`chip ${index === 0 ? "violet" : ""}`} key={tag}>
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {nonZeroReactions.length > 0 ? (
        <div className="reaction-summary-row">
          {nonZeroReactions.map((item) => (
            <span
              key={item.type}
              className={`reaction-summary-pill ${
                post.myReaction === item.type ? "mine" : ""
              }`}
            >
              {item.label} · {post.reactionCounts[item.type]}
            </span>
          ))}
        </div>
      ) : null}

      {showReactionPicker ? (
        <div
          className="reaction-picker-bar"
          role="group"
          aria-label="Choose a reaction"
        >
          {REACTION_OPTIONS.map((option) => (
            <button
              key={option.type}
              type="button"
              className={`reaction-option-btn ${
                post.myReaction === option.type ? "active" : ""
              }`}
              onClick={() => handleReaction(option.type)}
              disabled={isReacting}
            >
              <ReactionIcon type={option.type} size={13} />
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="post-actions">
        <button
          type="button"
          className={`action-btn ${post.myReaction ? "active-reaction" : ""}`}
          onClick={() => handleReaction(post.myReaction ?? "like")}
          disabled={isReacting}
          aria-label={post.myReaction ? "Remove reaction" : "Like post"}
        >
          <ReactionIcon type={post.myReaction ?? "like"} size={15} />
          <span>
            {activeReactionMeta ? activeReactionMeta.label : "Like"}
            {post.totalReactions > 0 ? ` (${post.totalReactions})` : ""}
          </span>
        </button>

        <button
          type="button"
          className="action-btn"
          onClick={() => setShowReactionPicker((current) => !current)}
          aria-label="More reactions"
          title="Choose reaction"
        >
          <Sparkles size={14} />
        </button>

        <button
          type="button"
          className="action-btn"
          onClick={handleToggleComments}
          aria-expanded={commentsOpen}
          aria-label="Toggle comments"
        >
          <MessageCircle size={15} />
          <span>{post.commentCount}</span>
        </button>

        <span className="action-spacer" />

        <button
          type="button"
          className="action-btn"
          onClick={handleShare}
          aria-label="Copy post link"
        >
          {copiedLink ? <Check size={15} /> : <Share2 size={15} />}
          <span>{copiedLink ? "Copied" : "Share"}</span>
        </button>
      </div>

      {commentsOpen ? (
        <div className="comments-section">
          <form className="comment-form" onSubmit={handleAddComment}>
            <input
              type="text"
              className="comment-input"
              placeholder="Write a comment..."
              value={commentDraft}
              onChange={(event) => setCommentDraft(event.target.value)}
              disabled={submittingComment}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingComment || !commentDraft.trim()}
            >
              {submittingComment ? (
                <Loader2 size={14} className="feed-spin" />
              ) : (
                <Send size={14} />
              )}
            </button>
          </form>

          {loadingComments ? (
            <p className="comments-empty">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="comments-empty">
              No comments yet. Start the conversation.
            </p>
          ) : (
            <div className="comments-list">
              {comments.map((comment) => {
                const canDeleteComment = Boolean(
                  user && user.id === comment.author_id,
                );
                const commentHref = canDeleteComment
                  ? "/profile"
                  : `/profile/${comment.author_id}`;

                return (
                  <div className="comment-item" key={comment.id}>
                    <Link
                      href={commentHref}
                      aria-label={`View ${comment.author.display_name}'s profile`}
                      style={{ display: "inline-flex", flexShrink: 0 }}
                    >
                      <span className="avatar violet">
                        {comment.author.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={comment.author.avatar_url}
                            alt={comment.author.display_name}
                            className="avatar-img"
                          />
                        ) : (
                          getInitials(comment.author.display_name)
                        )}
                      </span>
                    </Link>

                    <div className="comment-body">
                      <div className="comment-meta">
                        <div>
                          <Link
                            href={commentHref}
                            style={{
                              color: "inherit",
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <strong>{comment.author.display_name}</strong>
                            {isProfileVerified(comment.author) ? (
                              <VerifiedBadge size={12} />
                            ) : null}
                          </Link>
                          <small>
                            {comment.author.username
                              ? `@${comment.author.username} · `
                              : ""}
                            {formatRelativeTime(comment.created_at)}
                          </small>
                        </div>
                        {canDeleteComment ? (
                          <button
                            type="button"
                            className="post-delete-btn"
                            onClick={() => handleDeleteComment(comment.id)}
                            disabled={deletingCommentId === comment.id}
                            aria-label="Delete comment"
                          >
                            {deletingCommentId === comment.id ? (
                              <Loader2 size={12} className="feed-spin" />
                            ) : (
                              <Trash2 size={12} />
                            )}
                          </button>
                        ) : null}
                      </div>
                      <p className="comment-text">{comment.content}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </article>
  );
}