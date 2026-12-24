export function appealExit(description:string, photos:number, busy:boolean, discard=false) {
  if (busy) return "stay";
  if (!discard && (description.trim() || photos>0)) return "confirm";
  return "leave";
}
