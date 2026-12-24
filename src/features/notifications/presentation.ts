import type { CancellationResponse } from "@/types/domain";
const pad=(n:number)=>String(n).padStart(2,"0");
const local=(time:number)=>new Date(time+7*3600000);
export function stamp(value:string,now=Date.now(),full=false){
  const ms=Date.parse(value);
  if(!Number.isFinite(ms)) return "";
  const date=local(ms),today=local(now);
  const days=Math.floor(+today/86400000)-Math.floor(+date/86400000);
  const age=Math.floor((now-ms)/60000);
  if(!full && age>=0){
    if(age<1) return "Vừa xong";
    if(days===1) return "Hôm qua";
    if(days===0) return age<60 ? age+" phút trước" : Math.floor(age/60)+" giờ trước";
  }
  const year=date.getUTCFullYear();
  return (full?pad(date.getUTCHours())+":"+pad(date.getUTCMinutes())+" · ":"")+
    pad(date.getUTCDate())+"/"+pad(date.getUTCMonth()+1)+(today.getUTCFullYear()!==year?"/"+year:"");
}
export function outcome(response?:CancellationResponse){
  if(response==="forgiven") return "Đã đồng ý thông cảm • Trừ nhẹ 0.5 uy tín.";
  if(response==="not_forgiven") return "Đã từ chối thông cảm • Trừ 1 uy tín.";
}
