import type { AppNotification } from "@/types/domain";
export function canInteract(gate:{live:boolean;locked:boolean;fetching:boolean}) {
  return gate.live && !gate.locked && !gate.fetching;
}

export function sessionRoute(mode:string,sessionId:string) {
  return {pathname:mode==="tutor" ? "/tutor-sessions/[sessionId]" as const : "/sessions/[sessionId]" as const,params:{sessionId}};
}
export function resolveNotification(n:AppNotification,userId:string,mode:string) {
  if (!userId || n.recipientId!==userId || mode!==n.mode) return;
  const d=n.destination;
  if (!d) return;
  if (n.kind==="booking") {
    if (d==="requests" && mode==="tutor") return "/tutor" as const;
    if (d==="history" && mode==="learner") return {pathname:"/learner/schedule" as const,params:{tab:"history"}};
  }
  if (n.kind==="verification" && d==="profile" && mode==="tutor") return "/tutor/profile" as const;
  if (typeof d!=="object") return;
  if ("conversationId" in d && n.kind==="conversation" && d.conversationId && d.conversationId===n.target.conversationId)
    return {pathname:"/chat" as const,params:{conversationId:d.conversationId}};
  if ("sessionId" in d && d.sessionId && (n.kind==="appeal" ||
    ((n.kind==="session" || n.kind==="review" || n.kind==="cancellation") && n.target.sessionId===d.sessionId)))
    return sessionRoute(mode,d.sessionId);
}
