import type { Services } from "../../services/createServices";
import type { ChatContext, ChatTarget, Conversation, Message } from "../../types/domain";
import { ensure, fold, get, page, revision } from "../store/common";
import { nextId, type Context, type MockStore, type MockState } from "../store/createMockStore";
import { learnerScore, participant, related, requireMode, sessionView, tutorScore } from "../store/mockSelectors";

import { notify } from "./notifications";

type Thread = MockState["threads"][number];
type Pair = Pick<Thread, "learnerId" | "teacherId">;

function mine(c: Context, t: Pair) {
  return t.learnerId !== t.teacherId && (c.mode === "learner" ? t.learnerId : t.teacherId) === c.userId;
}

function thread(c: Context, key: string) {
  const t = get(c.db.threads,key);
  ensure(mine(c,t),"FORBIDDEN");
  return t;
}

function targetPair(c: Context, target: ChatTarget): Pair {
  ensure(target && typeof target === "object");
  if ("bookingId" in target) {
    ensure(!("tutorId" in target));
    const b = get(c.db.bookings, target.bookingId);
    ensure(related(c,b) && (b.status === "pending" || b.status === "accepted"), "FORBIDDEN");
    const pair = { learnerId: b.learnerId, teacherId: participant(c.db,b,"tutor") };
    ensure(mine(c,pair), "FORBIDDEN");
    return pair;
  }
  requireMode(c,"learner");
  const tutor = get(c.db.tutors,target.tutorId);
  ensure(tutor.userId !== c.userId && tutor.activatedAt, "FORBIDDEN");
  const pair = { learnerId: c.userId, teacherId: tutor.userId };
  // Existing participants keep access even if discovery no longer lists the tutor.
  ensure(matches(c,pair).length || (tutor.accepting && tutorScore(c.db,tutor.userId).canAccept), "FORBIDDEN");
  return pair;
}

function matches(c: Context, pair: Pair) {
  return c.db.threads.filter(t => t.learnerId === pair.learnerId && t.teacherId === pair.teacherId);
}

function lines(c: Context, t: Thread) {
  // Stable sort retains store insertion order for equal timestamps.
  return c.db.messages.filter(m => m.conversationId === t.id).sort((a,b) => a.sentAt.localeCompare(b.sentAt));
}

function context(c: Context, pair: Pair): ChatContext {
  const { db, mode } = c;
  const learner = get(db.accounts,pair.learnerId);
  const teacher = get(db.accounts,pair.teacherId);
  const tutor = db.tutors.find(t => t.userId === teacher.id);
  ensure(tutor, "NOT_FOUND");
  const bookings = db.bookings.filter(b => b.learnerId === learner.id && b.tutorId === tutor.id);
  const upcoming = bookings.filter(b => b.status === "accepted" && b.startAt > c.now)
    .sort((a,b) => a.startAt.localeCompare(b.startAt) || a.id.localeCompare(b.id))
    .map(b => db.sessions.find(s => s.bookingId === b.id && s.state === "confirmed" && !s.absentMode && !s.closedAt))
    .find(s => s && sessionView(c,s.id).myStatus === "upcoming");
  const booking = upcoming && get(db.bookings,upcoming.bookingId);
  const subjectId = booking?.subjectId ?? bookings.filter(b => b.status === "accepted" || b.status === "pending")
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0]?.subjectId;
  return {
    participants: [
      { userId: learner.id, displayName: learner.fullName, avatarUrl: learner.avatarUrl,
        learnerReputation: mode === "tutor" ? learnerScore(db,learner.id) : undefined },
      { userId: teacher.id, displayName: teacher.fullName, avatarUrl: teacher.avatarUrl,
        tutorId: tutor.id, verified: db.verifications.findLast(v => v.tutorId === tutor.id)?.status === "approved" },
    ],
    subjectName: db.subjects.find(s => s.id === subjectId)?.name,
    upcomingSession: upcoming && booking ? {
      sessionId: upcoming.id, state: "confirmed", mode, learnerId: learner.id, tutorId: tutor.id,
      subjectId: booking.subjectId, startAt: booking.startAt, endAt: booking.endAt,
      locationLabel: booking.meetingPlace.label,
    } : null,
  };
}

function conversation(c: Context, t: Thread): Conversation {
  const messages = lines(c,t);
  const last = messages.at(-1);
  return {
    id: t.id, version: t.version, ...context(c,t),
    lastMessageAt: last?.sentAt, lastMessageText: last?.text, lastSenderId: last?.senderId,
    unreadCount: messages.filter(m => m.senderId !== c.userId && m.status === "sent").length,
  };
}

export function chatHandlers({run}: MockStore): Services["chat"] {
  return {
    resolve: target => run("chat.resolve", c => {
      const pair = targetPair(c,target);
      return { context: context(c,pair), matches: matches(c,pair).map(t => conversation(c,t)) };
    }),
    listSaved: p => run("chat.listSaved", c => {
      requireMode(c,p.mode);
      const q = fold(p.query ?? "");
      const all = c.db.threads.filter(t => mine(c,t)).map(t => conversation(c,t)).filter(t => t.lastMessageAt);
      // threads are kept in latest-write order, also the tie breaker under a frozen clock.
      const rows = all.filter(t => !q || t.participants.some(a => a.userId !== c.userId && fold(a.displayName).includes(q)) ||
        c.db.messages.some(m => m.conversationId === t.id && fold(m.text).includes(q)))
        .sort((a,b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));
      return { ...page(rows,p), totalUnread: all.reduce((n,t) => n + t.unreadCount,0) };
    }),
    getConversation: (key,mode) => run("chat.getConversation", c => {
      requireMode(c,mode);
      return conversation(c,thread(c,key));
    }),
    listMessages: (key,p) => run("chat.listMessages", c => {
      const rows = lines(c,thread(c,key));
      if (!p?.newestFirst) return page(rows,p);
      // Anchor older history to the last ID, even when a new message arrives.
      const end = p.cursor ? rows.indexOf(get(rows,p.cursor)) : rows.length;
      const result = page(rows.slice(0,end).reverse(),{limit:p.limit});
      return { items:result.items, nextCursor: result.nextCursor ? result.items.at(-1)!.id : null };
    }),
    sendText: input => run("chat.sendText", c => {
      ensure(typeof input.text === "string" && input.text.trim());
      ensure(!("senderId" in input) && (!input.expectedUserId || input.expectedUserId === c.userId),"FORBIDDEN");
      let t: Thread;
      if (input.target) {
        ensure(input.conversationId === undefined);
        const pair = targetPair(c,input.target);
        const existing = matches(c,pair);
        ensure(existing.length <= 1,"INVALID_STATE");
        t = existing[0] ?? { ...pair, id:nextId(c.db,"conversation"), version:"0" };
      } else {
        t = thread(c,input.conversationId);
      }
      t.version = revision(input,t);
      const message: Message = { id: nextId(c.db,"message"), version:"1", conversationId:t.id, senderId:c.userId,
        status:"sent", text:input.text.trim(), sentAt:c.now };
      c.db.messages.push(message);
      const index = c.db.threads.indexOf(t);
      if (index >= 0) c.db.threads.splice(index,1);
      c.db.threads.unshift(t);
      const learner = c.mode === "learner";
      notify(c,learner ? t.teacherId : t.learnerId,learner ? "tutor" : "learner",
        "Tin nhắn mới",{kind:"conversation",target:{conversationId:t.id}});
      return message;
    },input),
    markRead: input => run("chat.markRead", c => {
      ensure(!("userId" in input),"FORBIDDEN");
      const t = thread(c,input.conversationId);
      const rows = lines(c,t);
      const through = input.throughMessageId === undefined ? rows.length - 1 : rows.indexOf(get(rows,input.throughMessageId));
      const unread = rows.slice(0,through+1).filter(m => m.senderId !== c.userId && m.status === "sent");
      if (unread.length) t.version = revision(input,t);
      for (const m of unread) {
        c.db.messages[c.db.messages.indexOf(m)] = { ...m, version:String(Number(m.version)+1), status:"read" };
      }
      return conversation(c,t);
    },input),
  };
}
