"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getInitials } from "@/lib/profile";
import {
  normalizeMember,
  resolveRelationship,
  type ConnectionRow,
  type MemberSummary,
} from "@/lib/connections";
import "./connections.css";

type NetworkTab = "discover" | "requests" | "connections";

type ConnectionsWorkspaceProps = {
  currentUserId: string;
  initialMembers: MemberSummary[];
  initialConnections: ConnectionRow[];
  initialQuery?: string;
  initialError?: string | null;
};

export function ConnectionsWorkspace({
  currentUserId,
  initialMembers,
  initialConnections,
  initialQuery = "",
  initialError = null,
}: ConnectionsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<NetworkTab>("discover");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [members, setMembers] = useState<MemberSummary[]>(initialMembers);
  const [connections, setConnections] =
    useState<ConnectionRow[]>(initialConnections);

  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const memberMap = new Map(members.map((m) => [m.id, m]));

  const incomingRequests = connections.filter(
    (row) => row.status === "pending" && row.recipient_id === currentUserId,
  );
  const outgoingRequests = connections.filter(
    (row) => row.status === "pending" && row.requester_id === currentUserId,
  );
  const acceptedConnections = connections.filter(
    (row) => row.status === "accepted",
  );

  const pendingTotal = incomingRequests.length + outgoingRequests.length;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  function matchesSearch(member: MemberSummary): boolean {
    if (!normalizedQuery) return true;
    const haystack = [
      member.display_name,
      member.username ? `@${member.username}` : "",
      member.bio,
      ...member.skills,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  }

  async function refreshNetwork() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const [membersRes, connectionsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, username, display_name, bio, avatar_url, skills, created_at")
          .neq("id", currentUserId)
          .order("created_at", { ascending: false })
          .limit(60),
        supabase
          .from("connections")
          .select("id, requester_id, recipient_id, status, created_at, updated_at")
          .or(`requester_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
          .order("updated_at", { ascending: false }),
      ]);

      if (membersRes.error) {
        setErrorMessage(membersRes.error.message);
        return;
      }
      if (connectionsRes.error) {
        setErrorMessage(connectionsRes.error.message);
        return;
      }

      setMembers((membersRes.data ?? []).map(normalizeMember));
      setConnections((connectionsRes.data ?? []) as ConnectionRow[]);
    } catch {
      setErrorMessage("Could not refresh your network right now.");
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSendRequest(target: MemberSummary) {
    if (busyMemberId) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyMemberId(target.id);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("connections")
        .insert({
          requester_id: currentUserId,
          recipient_id: target.id,
          status: "pending",
        })
        .select("id, requester_id, recipient_id, status, created_at, updated_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          setErrorMessage("A connection request to this member already exists.");
          await refreshNetwork();
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      setConnections((current) => [data as ConnectionRow, ...current]);
      setStatusMessage(`Connection request sent to ${target.display_name}.`);
    } catch {
      setErrorMessage("Could not send connection request. Please try again.");
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRespond(
    connection: ConnectionRow,
    nextStatus: "accepted" | "declined",
    memberName: string,
  ) {
    if (busyMemberId) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const otherId =
      connection.requester_id === currentUserId
        ? connection.recipient_id
        : connection.requester_id;
    setBusyMemberId(otherId);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("connections")
        .update({
          status: nextStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", connection.id)
        .eq("recipient_id", currentUserId)
        .select("id, requester_id, recipient_id, status, created_at, updated_at")
        .single();

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const updated = data as ConnectionRow;
      setConnections((current) =>
        current.map((row) => (row.id === updated.id ? updated : row)),
      );
      setStatusMessage(
        nextStatus === "accepted"
          ? `You are now connected with ${memberName}.`
          : `Declined connection request from ${memberName}.`,
      );
    } catch {
      setErrorMessage("Could not update this request right now.");
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleCancelRequest(
    connection: ConnectionRow,
    memberName: string,
  ) {
    if (busyMemberId) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyMemberId(connection.recipient_id);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("connections")
        .delete()
        .eq("id", connection.id)
        .eq("requester_id", currentUserId)
        .eq("status", "pending");

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setConnections((current) =>
        current.filter((row) => row.id !== connection.id),
      );
      setStatusMessage(`Cancelled your request to ${memberName}.`);
    } catch {
      setErrorMessage("Could not cancel this request right now.");
    } finally {
      setBusyMemberId(null);
    }
  }

  function renderMemberCard(member: MemberSummary) {
    const relation = resolveRelationship(currentUserId, member.id, connections);
    const isBusy = busyMemberId === member.id;
    const initials = getInitials(member.display_name);

    return (
      <article className="member-card" key={member.id}>
        <div className="member-card-top">
          <Link
            href={`/profile/${member.id}`}
            className="member-identity"
            style={{ color: "inherit", textDecoration: "none" }}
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
                initials
              )}
            </span>
            <div className="member-copy">
              <strong>{member.display_name}</strong>
              <small>
                {member.username ? `@${member.username}` : "SALIYO member"}
              </small>
            </div>
          </Link>
        </div>

        {member.bio ? <p className="member-bio">{member.bio}</p> : null}

        {member.skills.length > 0 ? (
          <div className="member-skills">
            {member.skills.slice(0, 4).map((skill) => (
              <span className="member-skill-chip" key={skill}>
                {skill}
              </span>
            ))}
          </div>
        ) : null}

        <div className="member-card-footer">
          {relation.kind === "none" ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleSendRequest(member)}
              disabled={isBusy}
            >
              {isBusy ? (
                <Loader2 size={13} className="conn-spin" aria-hidden="true" />
              ) : (
                <UserPlus size={13} aria-hidden="true" />
              )}
              Connect
            </button>
          ) : null}

          {relation.kind === "outgoing_pending" ? (
            <>
              <span className="status-badge pending">
                <Clock size={12} aria-hidden="true" />
                Pending
              </span>
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() =>
                  handleCancelRequest(relation.connection, member.display_name)
                }
                disabled={isBusy}
              >
                {isBusy ? (
                  <Loader2 size={13} className="conn-spin" aria-hidden="true" />
                ) : (
                  <X size={13} aria-hidden="true" />
                )}
                Cancel
              </button>
            </>
          ) : null}

          {relation.kind === "incoming_pending" ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  handleRespond(
                    relation.connection,
                    "accepted",
                    member.display_name,
                  )
                }
                disabled={isBusy}
              >
                {isBusy ? (
                  <Loader2 size={13} className="conn-spin" aria-hidden="true" />
                ) : (
                  <Check size={13} aria-hidden="true" />
                )}
                Accept
              </button>
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() =>
                  handleRespond(
                    relation.connection,
                    "declined",
                    member.display_name,
                  )
                }
                disabled={isBusy}
              >
                <X size={13} aria-hidden="true" />
                Decline
              </button>
            </>
          ) : null}

          {relation.kind === "accepted" ? (
            <>
              <span className="status-badge connected">
                <UserCheck size={12} aria-hidden="true" />
                Connected
              </span>
              <Link href="/messages" className="btn btn-subtle">
                <MessageCircle size={13} aria-hidden="true" />
                Message
              </Link>
            </>
          ) : null}

          {relation.kind === "declined_by_them" ? (
            <span className="status-badge declined">Request declined</span>
          ) : null}

          {relation.kind === "declined_by_me" ? (
            <>
              <span className="status-badge declined">Declined</span>
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() =>
                  handleRespond(
                    relation.connection,
                    "accepted",
                    member.display_name,
                  )
                }
                disabled={isBusy}
              >
                {isBusy ? (
                  <Loader2 size={13} className="conn-spin" aria-hidden="true" />
                ) : (
                  <Check size={13} aria-hidden="true" />
                )}
                Accept
              </button>
            </>
          ) : null}
        </div>
      </article>
    );
  }

  const filteredDiscoverMembers = members.filter(matchesSearch);

  const acceptedMembers = acceptedConnections
    .map((row) => {
      const otherId =
        row.requester_id === currentUserId ? row.recipient_id : row.requester_id;
      return memberMap.get(otherId);
    })
    .filter((m): m is MemberSummary => Boolean(m))
    .filter(matchesSearch);

  const incomingMembers = incomingRequests
    .map((row) => memberMap.get(row.requester_id))
    .filter((m): m is MemberSummary => Boolean(m))
    .filter(matchesSearch);

  const outgoingMembers = outgoingRequests
    .map((row) => memberMap.get(row.recipient_id))
    .filter((m): m is MemberSummary => Boolean(m))
    .filter(matchesSearch);

  return (
    <div className="connections-page">
      <header className="workspace-heading">
        <div className="workspace-heading-copy">
          <div className="workspace-eyebrow">
            <span className="workspace-eyebrow-mark" aria-hidden="true">
              <Users size={13} />
            </span>
            Connections · Collaborations · Chats
          </div>
          <h1>Your network</h1>
          <p>
            Discover real builders and creatives on SALIYO, manage connection
            requests, and grow your collaborators circle.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-subtle workspace-primary-action"
          onClick={refreshNetwork}
          disabled={isRefreshing}
        >
          <RefreshCw
            size={14}
            className={isRefreshing ? "conn-spin" : undefined}
            aria-hidden="true"
          />
          Refresh
        </button>
      </header>

      {errorMessage ? (
        <div className="connections-alert error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div className="connections-alert success" role="status">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      <div className="connections-toolbar">
        <div className="connections-tabs" role="tablist" aria-label="Network views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "discover"}
            className={`connections-tab ${activeTab === "discover" ? "active" : ""}`}
            onClick={() => setActiveTab("discover")}
          >
            Discover
            <span className="connections-tab-badge">{members.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "requests"}
            className={`connections-tab ${activeTab === "requests" ? "active" : ""}`}
            onClick={() => setActiveTab("requests")}
          >
            Requests
            {pendingTotal > 0 ? (
              <span
                className={`connections-tab-badge ${
                  incomingRequests.length > 0 ? "highlight" : ""
                }`}
              >
                {pendingTotal}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "connections"}
            className={`connections-tab ${activeTab === "connections" ? "active" : ""}`}
            onClick={() => setActiveTab("connections")}
          >
            Connected
            <span className="connections-tab-badge">
              {acceptedConnections.length}
            </span>
          </button>
        </div>
      </div>

      <div className="connections-search-row">
        <label className="connections-search-box">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search members by name, @username, bio, or skill..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label="Search members"
          />
        </label>
      </div>

      {activeTab === "discover" ? (
        filteredDiscoverMembers.length === 0 ? (
          <div className="connections-empty">
            <div className="connections-empty-icon" aria-hidden="true">
              <Users size={20} />
            </div>
            <h3>
              {normalizedQuery
                ? "No members matched your search"
                : "No other members yet"}
            </h3>
            <p>
              {normalizedQuery
                ? "Try searching a different skill, name, or handle."
                : "When another account registers on SALIYO, they will show up here ready to connect."}
            </p>
          </div>
        ) : (
          <div className="member-grid">
            {filteredDiscoverMembers.map(renderMemberCard)}
          </div>
        )
      ) : null}

      {activeTab === "requests" ? (
        incomingMembers.length === 0 && outgoingMembers.length === 0 ? (
          <div className="connections-empty">
            <div className="connections-empty-icon" aria-hidden="true">
              <Clock size={20} />
            </div>
            <h3>No pending requests</h3>
            <p>
              Incoming invitations to connect and outgoing requests awaiting a
              reply will appear here.
            </p>
          </div>
        ) : (
          <div className="connections-section-block">
            {incomingMembers.length > 0 ? (
              <section className="connections-section-block">
                <p className="connections-section-label">
                  Incoming requests ({incomingMembers.length})
                </p>
                <div className="member-grid">
                  {incomingMembers.map(renderMemberCard)}
                </div>
              </section>
            ) : null}

            {outgoingMembers.length > 0 ? (
              <section className="connections-section-block">
                <p className="connections-section-label">
                  Sent requests ({outgoingMembers.length})
                </p>
                <div className="member-grid">
                  {outgoingMembers.map(renderMemberCard)}
                </div>
              </section>
            ) : null}
          </div>
        )
      ) : null}

      {activeTab === "connections" ? (
        acceptedMembers.length === 0 ? (
          <div className="connections-empty">
            <div className="connections-empty-icon" aria-hidden="true">
              <UserCheck size={20} />
            </div>
            <h3>
              {normalizedQuery
                ? "No connections matched your search"
                : "No connections yet"}
            </h3>
            <p>
              {normalizedQuery
                ? "Try clearing your search filter."
                : "Send requests from the Discover tab to start building your SALIYO network."}
            </p>
            {!normalizedQuery ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveTab("discover")}
              >
                Browse members
              </button>
            ) : null}
          </div>
        ) : (
          <div className="member-grid">
            {acceptedMembers.map(renderMemberCard)}
          </div>
        )
      ) : null}
    </div>
  );
}