const subscribers = new Set<(operation:string)=>void>();
export function onMutation(operation:string) {
  subscribers.forEach(fn=>fn(operation));
}
export function subscribe(fn:(operation:string)=>void) {
  subscribers.add(fn);
  return ()=>{subscribers.delete(fn);};
}
