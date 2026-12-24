import { Platform } from "react-native";
import type { Services } from "@/services";
import { keyOf, prefix, reconcile, type ReminderDevice } from "./reminders";

type Native = typeof import("expo-notifications");
const channelId = "nearedu-attendance";
function load():Native | undefined {
  if (Platform.OS === "web") return;
  try { return require("expo-notifications") as Native; } catch { return; }
}
const native = load();

export async function permission(ask=false) {
  if (!native) return "unavailable";
  try {
    if (Platform.OS==="android") {
      const channel=await native.setNotificationChannelAsync(channelId,{
        name:"Nhắc lịch học và dạy",importance:native.AndroidImportance.HIGH,
      });
      if (channel?.importance===native.AndroidImportance.NONE) return "blocked";
    }
    let p=await native.getPermissionsAsync();
    if (ask && !p.granted && p.canAskAgain) p=await native.requestPermissionsAsync();
    return p.granted ? "granted" : !p.canAskAgain ? "blocked" :
      p.status==="undetermined" ? "undetermined" : "denied";
  } catch { return "error"; }
}

function device(n:Native):ReminderDevice {
  return {
    list:async()=> (await n.getAllScheduledNotificationsAsync()).map(r=>r.identifier),
    cancel:id=>n.cancelScheduledNotificationAsync(id),
    schedule:r=>{
      const start=r.kind==="check-in", role=r.mode==="learner"?"học":"dạy";
      return n.scheduleNotificationAsync({
        identifier:keyOf(r),
        content:{
          title:start?"Sắp đến giờ "+role:"Sắp kết thúc buổi "+role,
          body:(r.subjectName ? r.subjectName+" · " : "")+"Mở NearEdu để "+(start?"Check-in.":"Check-out nếu đã Check-in."),
          data:{source:"attendance",sessionId:r.sessionId,mode:r.mode,kind:r.kind,at:r.at},
        },
        trigger:{type:n.SchedulableTriggerInputTypes.DATE,date:new Date(r.at),channelId},
      });
    },
  };
}

export type SyncResult = "synced" | "permission" | "failed" | "stale";
const observers = new Set<(owner:string, result:SyncResult)=>void>();
export function onSync(listener:(owner:string, result:SyncResult)=>void) {
  observers.add(listener);
  return () => { observers.delete(listener); };
}

// Read inside the queue. Only explicit sign-out submits a cleanup without a service.
let queue: Promise<SyncResult> = Promise.resolve("synced");
export function syncDevice(api?:Services, current:()=>boolean=()=>true):Promise<SyncResult> {
  queue=queue.then(async():Promise<SyncResult>=>{
    if (!native) return "failed";
    const adapter=device(native);
    let owner="";
    let result:SyncResult="failed";
    for(let attempt=0;attempt<2;attempt++) {
      if (api && !current()) return "stale";
      try {
        if (!api) {
          await reconcile(adapter);
          return "synced";
        }
        const snapshot=await api.settings.getReminderPlan();
        if (!snapshot.ok) continue;
        const plan=snapshot.data;
        owner=plan.settings.userId;
        if (!owner || !plan.complete || plan.reminders.some(r=>r.userId!==owner)) continue;
        const access=plan.settings.reminders.remindersEnabled ? await permission() : "granted";
        if (!current()) return "stale";
        if (access==="error" || access==="unavailable") continue;
        if (access!=="granted") {
          result="permission";
          break;
        }
        await reconcile(adapter,plan);
        result="synced";
        break;
      } catch {
        // The next attempt re-reads the OS inventory, including partial writes.
      }
    }
    if (!current()) return "stale";
    if (api && !owner) {
      const account=await api.auth.getCurrentAccount();
      if (account.ok) owner=account.data.id;
    }
    if (owner && current()) observers.forEach(fn=>fn(owner,result));
    return result;
  }).catch(():SyncResult=>"failed");
  return queue;
}

export function listen(open:(id:string)=>void) {
  if (!native) return;
  try {
    native.setNotificationHandler({handleNotification:async()=>({
      shouldShowBanner:true,shouldShowList:true,shouldSetBadge:false,shouldPlaySound:true,
    })});
    const receive=(response:import("expo-notifications").NotificationResponse|null)=>{
      const req=response?.notification.request;
      if (!req?.identifier?.startsWith(prefix) || req.content.data?.source!=="attendance") return;
      // The runtime owns the tap synchronously, including any later manual retry.
      open(req.identifier);
      try { native.clearLastNotificationResponse(); } catch {
        // Keep listening even if native acknowledgement fails.
      }
    };
    const subscription=native.addNotificationResponseReceivedListener(receive);
    try { receive(native.getLastNotificationResponse()); } catch {
      // Cold-start lookup is optional. Live responses still have a subscription.
    }
    return ()=>{ subscription.remove(); native.setNotificationHandler(null); };
  } catch { return; }
}
