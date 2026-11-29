"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Compass, Loader2, Search, Users, X } from "lucide-react";
import { VerifiedBadge } from "@/components/profile/verified-badge";
import { useAuth } from "@/components/providers/auth-provider";
import { getInitials, isProfileVerified } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import "./quick-search.css";

type SearchMember = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  skills: string[];
  is_verified?: boolean | null;
  verified_until?: string | null;
};

type QuickSearchModalProps = {
  open: boolean;
  onClose: () => void;
};

export function QuickSearchModal({ open, onClose }: QuickSearchModalProps) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<SearchMember[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;

    const debounce = setTimeout(async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const cleaned = query.trim().replace(/[,()%*]/g, "");

        let request = supabase
          .from("profiles")
          .select(
            "id, username, display_name, bio, avatar_url, skills, is_verified, verified_until",
          )
          .order("created_at", { ascending: false })
          .limit(40);

        if (cleaned.length >= 2) {
          request = request.or(
            `display_name.ilike.%${cleaned}%,username.ilike.%${cleaned}%,bio.ilike.%${cleaned}%`,
          );
        }

        const { data } = await request;
        if (!active) return;

        const normalized: SearchMember[] = (data ?? []).map((row) => ({
          id: row.id,
          username: row.username ?? null,
          display_name: row.display_name?.trim() || "SALIYO Member",
          bio: row.bio ?? "",
          avatar_url: row.avatar_url ?? null,
          skills: Array.isArray(row.skills) ? row.skills : [],
          is_verified: row.is_verified ?? false,
          verified_until: row.verified_until ?? null,
        }));

        setMembers(normalized);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(debounce);
    };
  }, [open, query, user]);

  if (!open) return null;

  const normalizedTerm = query.trim().toLowerCase();
  const filteredMembers = members.filter((member) => {
    if (!normalizedTerm) return true;
    const haystack = [
      member.display_name,
      member.username ? `@${member.username}` : "",
      member.bio,
      ...member.skills,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedTerm);
  });

  return (
    <div
      className="qs-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search SALIYO"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="qs-dialog">
        <div className="qs-input-row">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search people by name, @username, or skill..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search members"
          />
          {loading ? (
            <Loader2 size={15} className="shell-spin" aria-hidden="true" />
          ) : null}
          <button
            type="button"
            className="qs-close-btn"
            onClick={onClose}
            aria-label="Close search"
          >
            <X size={15} />
          </button>
        </div>

        <div className="qs-body">
          <div>
            <p className="qs-section-label">Browse SALIYO</p>
            <div className="qs-shortcuts">
              <Link
                href="/communities"
                className="qs-shortcut-card"
                onClick={onClose}
              >
                <span className="qs-shortcut-icon" aria-hidden="true">
                  <Users size={16} />
                </span>
                <span>
                  <strong>Browse Communities</strong>
                  <small>Explore talent hubs & spaces</small>
                </span>
              </Link>

              <Link
                href={
                  user && query.trim()
                    ? `/connections?q=${encodeURIComponent(query.trim())}`
                    : "/explore"
                }
                className="qs-shortcut-card"
                onClick={onClose}
              >
                <span className="qs-shortcut-icon" aria-hidden="true">
                  <Compass size={16} />
                </span>
                <span>
                  <strong>
                    {user && query.trim()
                      ? "Full Network Search"
                      : "Explore Pipeline"}
                  </strong>
                  <small>Discover skills & trending topics</small>
                </span>
              </Link>
            </div>
          </div>

          <div>
            <p className="qs-section-label">
              {normalizedTerm ? "Matching people" : "People on SALIYO"}
            </p>

            {!user ? (
              <p className="qs-empty-note">
                <Link href="/login" className="link-button" onClick={onClose}>
                  Sign in
                </Link>{" "}
                to search member profiles and view their posts.
              </p>
            ) : filteredMembers.length === 0 && !loading ? (
              <p className="qs-empty-note">
                No members matched &ldquo;{query.trim()}&rdquo;. Try searching a
                different name, handle, or skill.
              </p>
            ) : (
              <div className="qs-results-list">
                {filteredMembers.slice(0, 10).map((member) => {
                  const href =
                    member.id === user.id ? "/profile" : `/profile/${member.id}`;
                  const subtitle = [
                    member.username ? `@${member.username}` : null,
                    member.skills[0] ?? null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <Link
                      key={member.id}
                      href={href}
                      className="qs-member-row"
                      onClick={onClose}
                    >
                      <span className="avatar violet">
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
                      <span className="qs-member-copy">
                        <span className="qs-member-name">
                          <span>{member.display_name}</span>
                          {isProfileVerified(member) ? (
                            <VerifiedBadge size={14} />
                          ) : null}
                        </span>
                        <small>{subtitle || "SALIYO member"}</small>
                      </span>
                      <ArrowUpRight size={15} color="var(--muted)" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}