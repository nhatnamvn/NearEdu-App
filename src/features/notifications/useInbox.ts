import { useCallback,useRef,useState } from "react";
import { AppState } from "react-native";
import { router,useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { requestId } from "@/features/auth/utils/validation";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { useToast } from "@/shared/components";
import type { AppNotification,CancellationResponse } from "@/types/domain";
import { canInteract,resolveNotification } from "./navigation";

const pageSize=8;
const failure="Không tải được thông báo. Vui lòng thử lại.";
export function useInbox(){
  const {mode}=useActiveMode();
  const {notification,session,auth}=useServices();
  const {showToast}=useToast();
  const [items,set]=useState<AppNotification[]>([]);
  const [count,total]=useState(0);
  const [more,next]=useState(false);
  const [error,warn]=useState("");
  const [loading,spin]=useState(true);
  const [busy,working]=useState("");
  const gate=useRef({live:false,seq:0,limit:pageSize,locked:false,fetching:false,owner:""}).current;

  const load=useCallback(async(extend=false)=>{
    if(!canInteract(gate)) return;
    const seq=gate.seq;
    gate.fetching=true;spin(true);warn("");
    // Reload the visible prefix so concurrent inserts cannot shift a page boundary.
    const limit=gate.limit+(extend?pageSize:0);
    try {
      const [rows,unread]=await Promise.all([notification.listNotifications({mode,limit}),notification.getUnreadCount(mode)]);
      if(seq!==gate.seq) return;
      const me=await auth.getCurrentAccount();
      if(seq!==gate.seq) return;
      if(!me.ok || (gate.owner && gate.owner!==me.data.id) ||
         (rows.ok && rows.data.items.some(n=>n.recipientId!==me.data.id || n.mode!==mode))){
        gate.owner="";set([]);total(0);next(false);warn(failure);
        return;
      }
      gate.owner=me.data.id;
      if(!rows.ok || !unread.ok){
        warn(!rows.ok && rows.error.code==="OFFLINE"?"Bạn đang ngoại tuyến. Hãy kiểm tra kết nối.":failure);
        return;
      }
      gate.limit=limit;
      set([...rows.data.items]);next(!!rows.data.nextCursor);total(unread.data);
    } catch { if(seq===gate.seq) warn(failure); }
    finally { if(seq===gate.seq){gate.fetching=false;spin(false);} }
  },[auth,gate,notification,mode]);

  useFocusEffect(useCallback(()=>{
    gate.live=true;working("");void load();
    const sub=AppState.addEventListener("change",s=>{if(s==="active"&&!gate.locked)void load();});
    return ()=>{sub.remove();gate.seq++;gate.live=gate.locked=gate.fetching=false;};
  },[gate,load]));

  async function act(row?:AppNotification,response?:CancellationResponse){
    if(!canInteract(gate) || (!row&&!count)) return;
    const seq=gate.seq;
    gate.locked=true;working(row?.id??"all");
    let navigated=false;
    try {
      const me=await auth.getCurrentAccount();
      if(seq!==gate.seq) return;
      if(!me.ok || me.data.id!==gate.owner || row && (row.recipientId!==me.data.id || row.mode!==mode)) throw Error();
      if(!row){
        const r=await notification.markAllRead({mode,requestId:requestId()});
        if(!r.ok) throw Error();
      } else if(response){
        const c=row.cancellation;
        if(!c?.canRespond || c.actorMode===mode || c.response) throw Error();
        const r=await session.respondToCancellation({cancellationId:c.id,response,expectedVersion:c.version,
          expectedMode:mode,requestId:requestId()});
        if(!r.ok) throw Error();
      } else {
        const current=await (row.readStatus==="read" ?
          notification.listNotifications({mode,notificationId:row.id}) :
          notification.markRead({notificationId:row.id,mode,requestId:requestId()}));
        if(seq!==gate.seq) return;
        const active=await auth.getCurrentAccount();
        if(seq!==gate.seq) return;
        if(!active.ok) throw Error();
        if(active.data.id!==me.data.id) return;
        if(!current.ok) throw Error();
        const fresh="items" in current.data ? current.data.items.find(n=>n.id===row.id) : current.data;
        if(!fresh || fresh.id!==row.id || fresh.recipientId!==me.data.id || fresh.mode!==mode) throw Error();
        if(fresh.kind==="booking" && fresh.destination==="result"){
          showToast({type:"info",title:fresh.body || "Yêu cầu đã kết thúc",message:fresh.summary});
          return;
        }
        const target=resolveNotification(fresh,me.data.id,mode);
        if(target){router.push(target);navigated=true;return;}
        showToast({type:"info",title:"Nội dung không còn khả dụng."});
      }
    } catch {
      if(seq===gate.seq) showToast({type:"error",title:"Chưa thể thực hiện. Kiểm tra trạng thái rồi thử lại."});
    } finally {
      if(seq===gate.seq && !navigated){gate.locked=false;working("");void load();}
    }
  }
  return {items,mode,count,busy,loading,more,error,act,load};
}
