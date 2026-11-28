"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { emptyReactionCounts, type FeedPost } from "@/lib/feed";
import "./feed.css";

const MAX_POST_LENGTH = 1500;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

type PostComposerProps = {
  onPostCreated: (post: FeedPost) => void;
};

export function PostComposer({ onPostCreated }: PostComposerProps) {
  const router = useRouter();
  const { user, profile, displayName, initials } = useAuth();

  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  if (!user) return null;

  const firstName = displayName.split(/\s+/)[0] || displayName;

  function clearImage() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setImageFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setErrorMessage(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMessage("Please choose a JPEG, PNG, WebP, or GIF image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMessage("Image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setImageFile(file);
    setPreviewUrl(nextUrl);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setErrorMessage(null);

    const trimmed = content.trim();
    if (!trimmed) {
      setErrorMessage("Write something before publishing your post.");
      return;
    }

    if (trimmed.length > MAX_POST_LENGTH) {
      setErrorMessage(`Posts must be ${MAX_POST_LENGTH} characters or fewer.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      let uploadedImageUrl: string | null = null;

      if (imageFile) {
        const ext = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeExt = /^[a-z0-9]+$/.test(ext) ? ext : "jpg";
        const filePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${safeExt}`;

        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(filePath, imageFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          setErrorMessage(
            `Image upload failed: ${uploadError.message}. Confirm the post-media Storage bucket SQL was run in Supabase.`,
          );
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("post-media")
          .getPublicUrl(filePath);
        uploadedImageUrl = publicUrlData.publicUrl;
      }

      const { data: inserted, error: insertError } = await supabase
        .from("posts")
        .insert({
          author_id: user.id,
          content: trimmed,
          image_url: uploadedImageUrl,
          visibility: "public",
        })
        .select(
          "id, author_id, community_id, content, image_url, visibility, created_at, updated_at",
        )
        .single();

      if (insertError) {
        setErrorMessage(insertError.message);
        return;
      }

      const createdPost: FeedPost = {
        id: inserted.id,
        author_id: inserted.author_id,
        community_id: inserted.community_id,
        content: inserted.content,
        image_url: inserted.image_url,
        visibility:
          inserted.visibility === "community" ? "community" : "public",
        created_at: inserted.created_at,
        updated_at: inserted.updated_at,
        author: {
          id: user.id,
          username: profile?.username ?? null,
          display_name: displayName,
          avatar_url: profile?.avatar_url ?? null,
        },
        reactionCounts: emptyReactionCounts(),
        totalReactions: 0,
        myReaction: null,
        commentCount: 0,
      };

      onPostCreated(createdPost);
      setContent("");
      clearImage();
      router.refresh();
    } catch {
      setErrorMessage("Could not publish your post right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="feed-composer-card" onSubmit={handleSubmit} noValidate>
      {errorMessage ? (
        <div className="feed-alert error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="feed-composer-top">
        <span className="avatar violet">
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="avatar-img"
            />
          ) : (
            initials
          )}
        </span>

        <div className="feed-composer-body">
          <textarea
            className="feed-composer-textarea"
            placeholder={`Share a project, update, or #hashtag you are working on, ${firstName}...`}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={MAX_POST_LENGTH}
            disabled={isSubmitting}
          />

          {previewUrl ? (
            <div className="feed-image-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Selected upload preview" />
              <button
                type="button"
                className="feed-image-remove"
                onClick={clearImage}
                aria-label="Remove image"
                disabled={isSubmitting}
              >
                <X size={15} />
              </button>
            </div>
          ) : null}

          <div className="feed-composer-footer">
            <div className="feed-composer-left">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="feed-file-input"
                onChange={handleFileChange}
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting}
              >
                <ImageIcon size={14} aria-hidden="true" />
                {imageFile ? "Change photo" : "Add photo"}
              </button>
              <span className="feed-char-count">
                {content.length}/{MAX_POST_LENGTH}
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !content.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="feed-spin" aria-hidden="true" />
                  Publishing...
                </>
              ) : (
                <>
                  <Send size={14} aria-hidden="true" />
                  Publish post
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}