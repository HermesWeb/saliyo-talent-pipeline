import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import {
  MessagesView,
  type ChatMessage,
  type ChatPeer,
  type ConversationThread,
} from "@/components/messages/messages-view";
import { createClient } from "@/lib/supabase/server";
import "@/components/messages/messages.css";

export const metadata: Metadata = {
  title: "Messages",
  description:
    "Private direct conversations with your connections on the SALIYO AI Talent Pipeline.",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type MessagesPageProps = {
  searchParams: Promise<{ c?: string; with?: string }>;
};

export default async function MessagesPage({
  searchParams,
}: MessagesPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AppShell>
        <div className="messages-page">
          <header className="messages-header">
            <div>
              <span className="messages-eyebrow">
                <span className="live-dot" aria-hidden="true" />
                PRIVATE CONVERSATIONS
              </span>
              <h1>Messages</h1>
              <p>
                Sign in to message your connections and collaborate across
                SALIYO AI.
              </p>
            </div>
          </header>

          <section className="messages-guest-card">
            <div className="messages-guest-icon" aria-hidden="true">
              <Lock size={20} />
            </div>
            <h2>Sign in to open your inbox</h2>
            <p>
              Direct conversations are protected for connected SALIYO members.
              Create an account to connect and start chatting.
            </p>
            <div className="messages-guest-actions">
              <Link href="/register" className="btn btn-primary">
                Create account
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/login?next=/messages" className="btn btn-subtle">
                Sign in
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  // Optional deep-link: /messages?with=<userId>
  let requestedConversationId =
    params.c && UUID_REGEX.test(params.c) ? params.c : null;

  if (!requestedConversationId && params.with && UUID_REGEX.test(params.with)) {
    const { data: createdId } = await supabase.rpc(
      "get_or_create_direct_conversation",
      { other_user_id: params.with },
    );
    if (typeof createdId === "string") {
      requestedConversationId = createdId;
    }
  }

  const [myMembershipsRes, connectionsRes] = await Promise.all([
    supabase
      .from("conversation_members")
      .select("conversation_id, last_read_at")
      .eq("user_id", user.id),
    supabase
      .from("connections")
      .select("requester_id, recipient_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
  ]);

  const myMemberships = (myMembershipsRes.data ?? []) as {
    conversation_id: string;
    last_read_at: string | null;
  }[];

  const myReadMap = new Map(
    myMemberships.map((row) => [row.conversation_id, row.last_read_at]),
  );

  const conversationIds = myMemberships.map((row) => row.conversation_id);

  const connectedPeerIds = Array.from(
    new Set(
      (
        (connectionsRes.data ?? []) as {
          requester_id: string;
          recipient_id: string;
        }[]
      ).map((row) =>
        row.requester_id === user.id ? row.recipient_id : row.requester_id,
      ),
    ),
  );

  let directConversations: { id: string; created_at: string }[] = [];
  let allMembers: { conversation_id: string; user_id: string }[] = [];
  let recentMessages: ChatMessage[] = [];

  if (conversationIds.length > 0) {
    const [convRes, membersRes, msgsRes] = await Promise.all([
      supabase
        .from("conversations")
        .select("id, created_at")
        .in("id", conversationIds)
        .eq("is_group", false),
      supabase
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", conversationIds),
      supabase
        .from("messages")
        .select("id, conversation_id, sender_id, content, created_at, edited_at")
        .in("conversation_id", conversationIds)
        .order("created_at", { ascending: false })
        .limit(250),
    ]);

    directConversations = (convRes.data ?? []) as {
      id: string;
      created_at: string;
    }[];
    allMembers = (membersRes.data ?? []) as {
      conversation_id: string;
      user_id: string;
    }[];
    recentMessages = (msgsRes.data ?? []) as ChatMessage[];
  }

  const peerIds = new Set<string>(connectedPeerIds);
  for (const row of allMembers) {
    if (row.user_id !== user.id) {
      peerIds.add(row.user_id);
    }
  }

  const profileMap = new Map<string, ChatPeer>();
  if (peerIds.size > 0) {
    const { data: profilesData } = await supabase
      .from("profiles")
      .select(
        "id, username, display_name, avatar_url, is_verified, verified_until, is_founding_member",
      )
      .in("id", Array.from(peerIds));

    for (const profile of (profilesData ?? []) as ChatPeer[]) {
      profileMap.set(profile.id, profile);
    }
  }

  const latestMessageByConv = new Map<string, ChatMessage>();
  const unreadCountByConv = new Map<string, number>();

  for (const msg of recentMessages) {
    if (!latestMessageByConv.has(msg.conversation_id)) {
      latestMessageByConv.set(msg.conversation_id, msg);
    }

    if (msg.sender_id !== user.id) {
      const lastRead = myReadMap.get(msg.conversation_id);
      const isUnread =
        !lastRead ||
        new Date(msg.created_at).getTime() > new Date(lastRead).getTime();
      if (isUnread) {
        unreadCountByConv.set(
          msg.conversation_id,
          (unreadCountByConv.get(msg.conversation_id) ?? 0) + 1,
        );
      }
    }
  }

  const initialThreads: ConversationThread[] = directConversations
    .map((conv) => {
      const otherMember = allMembers.find(
        (member) =>
          member.conversation_id === conv.id && member.user_id !== user.id,
      );
      if (!otherMember) return null;

      const peer = profileMap.get(otherMember.user_id);
      if (!peer) return null;

      return {
        id: conv.id,
        peer,
        lastMessage: latestMessageByConv.get(conv.id) ?? null,
        unreadCount: unreadCountByConv.get(conv.id) ?? 0,
        createdAt: conv.created_at,
      };
    })
    .filter((item): item is ConversationThread => item !== null)
    .sort((a, b) => {
      const aTime = new Date(a.lastMessage?.created_at ?? a.createdAt).getTime();
      const bTime = new Date(b.lastMessage?.created_at ?? b.createdAt).getTime();
      return bTime - aTime;
    });

  const acceptedConnections: ChatPeer[] = connectedPeerIds
    .map((id) => profileMap.get(id))
    .filter((item): item is ChatPeer => Boolean(item))
    .sort((a, b) => a.display_name.localeCompare(b.display_name));

  const initialActiveConversationId =
    requestedConversationId &&
    initialThreads.some((item) => item.id === requestedConversationId)
      ? requestedConversationId
      : (initialThreads[0]?.id ?? null);

  let initialMessages: ChatMessage[] = [];
  if (initialActiveConversationId) {
    const { data: activeMessagesData } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, content, created_at, edited_at")
      .eq("conversation_id", initialActiveConversationId)
      .order("created_at", { ascending: true })
      .limit(100);

    initialMessages = (activeMessagesData ?? []) as ChatMessage[];
  }

  return (
    <AppShell>
      <MessagesView
        currentUserId={user.id}
        initialThreads={initialThreads}
        acceptedConnections={acceptedConnections}
        initialActiveConversationId={initialActiveConversationId}
        initialMessages={initialMessages}
      />
    </AppShell>
  );
}