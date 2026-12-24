import type { ActiveMode } from "../../shared/navigation/types";
import type { Services } from "../../services/createServices";
import type { AppNotification, NotificationTarget } from "../../types/domain";
import { ensure, get, page, revision } from "../store/common";
import { nextId, type Context, type MockStore } from "../store/createMockStore";
import { requireMode, sessionView, participant } from "../store/mockSelectors";

export function notify(c: Context, recipientId: string, mode: ActiveMode, title: string, target: NotificationTarget) {
  c.db.notifications.unshift({ ...target, id: nextId(c.db,"notification"), version: "1", createdAt: c.now,
    recipientId, mode, title, readStatus: "unread" });
}

export function attendanceReminders(c: Context) {
  const reminders: import("../../types/domain").AttendanceReminder[] = [];
  const {db,userId} = c;
  for (const s of db.sessions) {
    if (s.closedAt || s.absentMode || !["confirmed","in_progress"].includes(s.state)) continue;
    const b = db.bookings.find(b => b.id === s.bookingId);
    if (b?.status !== "accepted") continue;
    const mode: ActiveMode = b.learnerId === userId ? "learner" : "tutor";
    if (participant(db,b,mode) !== userId) continue;
    const view = sessionView({...c,mode},s.id);
    const self = view.attendance.find(a => a.userId === userId);
    if (!self || self.checkedOutAt || view.cancellation) continue;
    const base = {userId,mode,sessionId:s.id,subjectName:view.subjectName} as const;
    if (!self.checkedInAt && view.checkInOpensAt) reminders.push({...base,kind:"check-in",at:view.checkInOpensAt});
    if (view.checkOutOpensAt) reminders.push({...base,kind:"check-out",at:view.checkOutOpensAt});
  }
  return reminders;
}

export function notificationView(c: Context, n: AppNotification): AppNotification {
  const {db,userId,mode} = c;
  const unavailable = {...n, title:"Thông báo", body:"Nội dung không còn khả dụng.",
    actions:undefined, destination:undefined, cancellation:undefined, summary:undefined};
  if (!n.target) return unavailable;
  try {
    if (n.kind === "conversation") {
      const t = get(db.threads,n.target.conversationId);
      if ((mode === "learner" ? t.learnerId : t.teacherId) !== userId) return unavailable;
      const other = get(db.accounts,mode === "learner" ? t.teacherId : t.learnerId);
      return {...n,body:other.fullName+" đã gửi cho bạn một tin nhắn.",destination:{conversationId:t.id}};
    }
    if (n.kind === "verification") {
      const v = get(db.verifications,n.target.verificationId);
      if (mode !== "tutor" || get(db.tutors,v.tutorId).userId !== userId) return unavailable;
      return {...n,body:v.status==="rejected" && v.rejectionReason ? v.rejectionReason : "Xem trạng thái giấy tờ trong hồ sơ gia sư.",destination:"profile"};
    }
    if (n.kind === "booking") {
      const b = get(db.bookings,n.target.bookingId);
      if (participant(db,b,mode) !== userId) return unavailable;
      const labels = { pending: "Đang chờ phản hồi", accepted: "Đã nhận lớp", rejected: "Đã từ chối", withdrawn: "Học viên đã rút đơn" };
      const other = participant(db,b,mode === "learner" ? "tutor" : "learner");
      return {...n,body:mode==="learner" && b.status==="rejected" && b.rejectionReason ? "Lý do từ chối: "+b.rejectionReason : labels[b.status],startsAt:b.startAt,destination:mode === "tutor" ? (b.status==="pending" ? "requests" : "result") : "history",
        event:b.status==="rejected" ? "rejected" : undefined, summary:get(db.accounts,other).fullName+" · "+get(db.subjects,b.subjectId).name};
    }
    const appeal = n.kind === "appeal" ? get(db.appeals,n.target.appealId) : undefined;
    if (appeal && (appeal.reporterId !== userId || (appeal.reporterMode && appeal.reporterMode !== mode))) return unavailable;
    const sessionId = appeal?.sessionId ?? ("sessionId" in n.target ? n.target.sessionId : undefined);
    if (!sessionId) return unavailable;
    const view = sessionView(c,sessionId);
    const other = view.participants.find(p => p.mode !== mode);
    const base = {...n,summary:other?.displayName+" · "+view.subjectName, startsAt:view.booking.startAt,destination:{sessionId}};
    switch (n.kind) {
      case "session": return {...base, event:view.absentMode ? "absence" : view.cancellation ? "cancelled" : "accepted"};
      case "appeal": return {...base, body:appeal?.decisionReason};
      case "review":
        return view.review?.id === n.target.reviewId ? {...base,body:view.review.stars+" sao"} : unavailable;
      case "cancellation": {
        const row = view.cancellation;
        if (!row || row.id !== n.target.cancellationId) return unavailable;
        return {...n,summary:base.summary,startsAt:base.startsAt,destination:{sessionId}, cancellation:row,
          title:row.actorMode === mode ? n.title : (mode === "learner" ? "Gia sư" : "Học viên")+" xin hủy sát giờ",
          actions:row.canRespond ? ["forgiven","not_forgiven"] : ["open"],
          body:row.response === "forgiven" ? "Đã thông cảm" : row.response === "not_forgiven" ? "Đã từ chối thông cảm" : row.reason};
      }
      default: return unavailable;
    }
  } catch {
    // An orphaned target must not take the entire inbox down.
    return unavailable;
  }
}

function mine(c: Context, mode: ActiveMode) {
  requireMode(c,mode);
  return c.db.notifications.filter(n => n.recipientId === c.userId && n.mode === mode);
}

function read(c: Context, n: AppNotification): AppNotification {
  if (n.readStatus === "read") return n;
  const updated: AppNotification = { ...n, readStatus: "read", readAt: c.now, version: String(Number(n.version)+1) };
  c.db.notifications[c.db.notifications.indexOf(n)] = updated;
  return updated;
}

export function notificationHandlers({run,snapshot}: MockStore): Services["notification"] {
  return {
    listNotifications: p => run("notification.listNotifications", c => page(mine(c,p.mode)
      .filter(n => !p.notificationId || n.id === p.notificationId)
      .filter(n => !p.readStatus || n.readStatus === p.readStatus)
      .sort((a,b) => Date.parse(b.createdAt)-Date.parse(a.createdAt) || b.id.localeCompare(a.id)).map(n => notificationView(c,n)),p)),
    getUnreadCount: mode => run("notification.getUnreadCount", c => mine(c,mode).filter(n => n.readStatus === "unread").length),
    markRead: input => run("notification.markRead", c => {
      requireMode(c,input.mode);
      const n = get(c.db.notifications,input.notificationId);
      ensure(n.recipientId === c.userId && n.mode === c.mode,"FORBIDDEN");
      if (n.readStatus === "unread") revision(input,n);
      return notificationView(c,read(c,n));
    },input),
    markAllRead: input => {
      const ids = new Set(snapshot().notifications.map(n => n.id));
      return run("notification.markAllRead", c => {
      const rows = mine(c,input.mode);
      const version = String(rows.reduce((sum,n) => sum + Number(n.version),0));
      revision(input,{version});
      const updated = rows.map(n => ids.has(n.id) ? read(c,n) : n);
      return { mode: c.mode, unreadCount: updated.filter(n => n.readStatus === "unread").length, version: String(updated.reduce((sum,n) => sum + Number(n.version),0)) };
      },input);
    },
  };
}
