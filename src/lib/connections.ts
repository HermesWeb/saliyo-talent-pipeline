export type ConnectionStatus = "pending" | "accepted" | "declined";

export type ConnectionRow = {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: ConnectionStatus;
  created_at: string;
  updated_at: string;
};

export type MemberSummary = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  skills: string[];
  created_at?: string;
};

export type RelationshipState =
  | { kind: "none"; connection: null }
  | { kind: "accepted"; connection: ConnectionRow }
  | { kind: "incoming_pending"; connection: ConnectionRow }
  | { kind: "outgoing_pending"; connection: ConnectionRow }
  | { kind: "declined_by_them"; connection: ConnectionRow }
  | { kind: "declined_by_me"; connection: ConnectionRow };

export function resolveRelationship(
  currentUserId: string,
  otherUserId: string,
  connections: ConnectionRow[],
): RelationshipState {
  const between = connections.filter(
    (row) =>
      (row.requester_id === currentUserId && row.recipient_id === otherUserId) ||
      (row.requester_id === otherUserId && row.recipient_id === currentUserId),
  );

  const accepted = between.find((row) => row.status === "accepted");
  if (accepted) {
    return { kind: "accepted", connection: accepted };
  }

  const incomingPending = between.find(
    (row) => row.status === "pending" && row.recipient_id === currentUserId,
  );
  if (incomingPending) {
    return { kind: "incoming_pending", connection: incomingPending };
  }

  const outgoingPending = between.find(
    (row) => row.status === "pending" && row.requester_id === currentUserId,
  );
  if (outgoingPending) {
    return { kind: "outgoing_pending", connection: outgoingPending };
  }

  const declinedByThem = between.find(
    (row) => row.status === "declined" && row.requester_id === currentUserId,
  );
  if (declinedByThem) {
    return { kind: "declined_by_them", connection: declinedByThem };
  }

  const declinedByMe = between.find(
    (row) => row.status === "declined" && row.recipient_id === currentUserId,
  );
  if (declinedByMe) {
    return { kind: "declined_by_me", connection: declinedByMe };
  }

  return { kind: "none", connection: null };
}

export function normalizeMember(row: {
  id: string;
  username?: string | null;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  skills?: string[] | null;
  created_at?: string;
}): MemberSummary {
  return {
    id: row.id,
    username: row.username ?? null,
    display_name: row.display_name?.trim() || "Member",
    bio: row.bio?.trim() || "",
    avatar_url: row.avatar_url ?? null,
    skills: Array.isArray(row.skills) ? row.skills : [],
    created_at: row.created_at,
  };
}