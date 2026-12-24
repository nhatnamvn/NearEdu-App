import type { Services } from "@/services";
import type { UserSettings } from "@/types/domain";
import type { permission, SyncResult } from "./device";

type Access=Awaited<ReturnType<typeof permission>>;
export type Task = {kind:"load"|"sync"|"permission"} | {kind:"save"; value:boolean};
export interface State {
  prefs?:UserSettings;
  access?:Access;
  retry?:Task;
}
type Effects = {
  settings:Services["settings"];
  permission:typeof permission;
  sync:()=>Promise<SyncResult>;
  current:()=>boolean;
  id:()=>string;
};

// Re-read before retrying a write. The original request might already have committed.
export async function perform(task:Task, previous:State, io:Effects):Promise<State> {
  let {prefs,access}=previous;
  let retry=task;
  try {
    if(task.kind==="load" || task.kind==="save" || !prefs) {
      const read=await io.settings.getSettings();
      if(!read.ok) return {prefs,access,retry};
      if(prefs && prefs.userId!==read.data.userId) return {retry:{kind:"load"}};
      prefs=read.data;
    }
    if(!io.current()) return {};
    const enabling=task.kind==="save" && task.value;
    access=await io.permission(enabling || task.kind==="permission");
    if(!io.current()) return {};
    if(enabling && access!=="granted") return {prefs,access,retry};
    if(task.kind==="save" && prefs.reminders.remindersEnabled!==task.value) {
      const saved=await io.settings.updateReminders({remindersEnabled:task.value,
        expectedVersion:prefs.version,requestId:io.id()});
      if(!saved.ok) return {prefs,access,retry};
      prefs=saved.data;
    }
    if(!io.current()) return {};
    retry={kind:"sync"};
    const result=await io.sync();
    if(result==="permission") return {prefs,access,retry:{kind:"permission"}};
    return {prefs,access,retry:result==="synced"?undefined:retry};
  } catch {
    return {prefs,access,retry};
  }
}
