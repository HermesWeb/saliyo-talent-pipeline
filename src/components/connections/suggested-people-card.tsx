"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { getInitials } from "@/lib/profile";
import { normalizeMember, type MemberSummary } from "@/lib/connections";
import "./connections.css";

type SuggestionState = {
  loadedForUserId: string | null;
  people: MemberSummary[];
  sentIds: string[];
};

export function SuggestedPeopleCard() {
  const { user } = useAuth();
  const [state, setState] = useState<SuggestionState>({
    loadedForUserId: null,
    people: [],
    sentIds: [],
  });
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const currentUserId = user.id;

    async function loadSuggestions() {
      const supabase = createClient();
      const [profilesRes, connectionsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, username, display_name, bio, avatar_url, skills")
          .neq("id", currentUserId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("connections")
          .select("requester_id, recipient_id, status")
          .or(
            `requester_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`,
          ),
      ]);

      if (!active) return;

      const excludedIds = new Set<string>();
      for (const row of connectionsRes.data ?? []) {
        const otherId =
          row.requester_id === currentUserId
            ? row.recipient_id
            : row.requester_id;
        excludedIds.add(otherId);
      }

      const candidates = (profilesRes.data ?? [])
        .map(normalizeMember)
        .filter((member) => !excludedIds.has(member.id))
        .slice(0, 3);

      setState({
        loadedForUserId: currentUserId,
        people: candidates,
        sentIds: [],
      });
    }

    void loadSuggestions();

    return () => {
      active = false;
    };
  }, [user]);

  async function handleConnect(targetId: string) {
    if (!user || sendingId) return;
    setSendingId(targetId);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("connections").insert({
        requester_id: user.id,
        recipient_id: targetId,
        status: "pending",
      });

      if (!error || error.code === "23505") {
        setState((current) => ({
          ...current,
          sentIds: current.sentIds.includes(targetId)
            ? current.sentIds
            : [...current.sentIds, targetId],
        }));
      }
    } finally {
      setSendingId(null);
    }
  }

  const isLoading = Boolean(user && state.loadedForUserId !== user.id);

  return (
    <section className="right-card">
      <div className="right-head">
        <h2>People on SALIYO</h2>
        <Link href={user ? "/connections" : "/register"} className="link-button">
          {user ? "Network" : "Join"}
        </Link>
      </div>

      {!user ? (
        <p className="suggestion-empty-copy">
          Sign in to discover real creators, engineers, and collaborators on the
          Pipeline.
        </p>
      ) : isLoading ? (
        <p className="suggestion-empty-copy">Loading members...</p>
      ) : state.people.length === 0 ? (
        <p className="suggestion-empty-copy">
          You are caught up with current members. Check{" "}
          <Link href="/connections" className="link-button">
            Connections
          </Link>{" "}
          to manage requests.
        </p>
      ) : (
        state.people.map((person) => {
          const isSent = state.sentIds.includes(person.id);
          const isSending = sendingId === person.id;
          const subtitle = person.skills[0]
            ? person.skills[0]
            : person.username
              ? `@${person.username}`
              : "SALIYO member";

          return (
            <div className="suggestion" key={person.id}>
              <Link
                href={`/profile/${person.id}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  minWidth: 0,
                  flex: 1,
                  color: "inherit",
                  textDecoration: "none",
                }}
              >
                <span className="avatar violet">
                  {person.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={person.avatar_url}
                      alt={person.display_name}
                      className="avatar-img"
                    />
                  ) : (
                    getInitials(person.display_name)
                  )}
                </span>
                <span className="suggestion-info">
                  <strong>{person.display_name}</strong>
                  <small>{subtitle}</small>
                </span>
              </Link>
              <button
                className={`follow-btn ${isSent ? "sent" : ""}`}
                type="button"
                onClick={() => handleConnect(person.id)}
                disabled={isSent || isSending}
              >
                {isSent ? "Sent" : isSending ? "..." : "+ Connect"}
              </button>
            </div>
          );
        })
      )}
    </section>
  );
}