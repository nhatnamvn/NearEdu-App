const test=require("node:test"),assert=require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const id="conversation-001",target={tutorId:"tutor-002"};
async function ok(p){const r=await p;assert.ok(r.ok,r.error?.code);return r.data}
async function fails(p,code){assert.equal((await p).error?.code,code)}
function setup(){
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime:"2026-12-22T08:00:00+07:00"});
  const api=createMockServices(store),chat=api.chat;
  const list=(p={})=>ok(chat.listSaved({mode:store.activeMode,...p}));
  const open=(key=id)=>ok(chat.getConversation(key,store.activeMode));
  const change=fn=>ok(store.run("chat.listSaved",({db})=>fn(db)));
  return {store,chat,list,open,change,api};
}


const mode="learner", owner="user-001";
test("09B 01–10 · every seed reference, account and role, stable pages, stale targets",async()=>{
  const {store,api,change}=setup(),db=store.snapshot();
  const list=p=>ok(api.notification.listNotifications({mode:store.activeMode,...p}));
  for(const key of new Set(db.notifications.map(n=>n.recipientId+" "+n.mode))){
    const [user,role]=key.split(" ");
    store.setSession(user,role);
    const all=(await list()).items;
    assert.equal(all.length,db.notifications.filter(n=>n.recipientId===user&&n.mode===role).length);
    for(const [i,n] of all.entries()){
      assert.ok(n.destination,n.id);
      assert.ok(n.recipientId===user&&n.mode===role);
      if(i)assert.ok(all[i-1].createdAt>=n.createdAt);
    }
    assert.deepEqual((await list({cursor:"999"})).items,[]);
    if(all.length>1)assert.deepEqual([...(await list({limit:1})).items,...(await list({cursor:"1"})).items],all);
  }
  store.resetSession();
  await change(db=>{db.notifications[0].target={};db.notifications[1].kind="unknown";});
  assert.ok((await list()).items.filter(n=>!n.destination).length>=2);
});
test("09B 11–20,36,46–50 · read transaction, failures, concurrent arrival and independent response",async()=>{
  const {api:{notification:n,session},store,change}=setup();
  const all=async()=> (await ok(n.listNotifications({mode}))).items;
  const card=async()=> (await all()).find(r=>r.cancellation?.id==="cancellation-004");
  const row=await card(),c=row.cancellation;
  assert.ok(c.canRespond);
  const input={mode,requestId:"read",notificationId:row.id};
  store.config.offline=true;
  await fails(n.markRead(input),"OFFLINE");await fails(n.markAllRead(input),"OFFLINE");
  store.config.offline=false;
  const once=await ok(n.markRead(input));
  assert.deepEqual(await ok(n.markRead({...input,requestId:"again"})),once);
  store.config.delay=30;
  const pending=n.markAllRead({mode,requestId:"bulk"});
  store.config.delay=0;
  await change(db=>db.notifications.unshift({...db.notifications.find(x=>x.id===row.id),id:"new",readStatus:"unread"}));
  assert.equal((await ok(pending)).unreadCount,1);
  assert.equal(await ok(n.getUnreadCount(mode)),1);
  assert.ok((await card()).cancellation.canRespond);
  const response={cancellationId:c.id,expectedVersion:c.version,response:"forgiven",requestId:"act"};
  await ok(session.respondToCancellation(response));
  assert.equal((await card()).cancellation.response,"forgiven");
  assert.equal((await ok(session.getSessionDetail(c.sessionId))).cancellation.canRespond,false);
});
test("09B 33–35,55,104 · message event retry and separate chat unread",async()=>{
  const {chat,store,api}=setup(),before=store.snapshot();
  const input={conversationId:id,requestId:"one",text:"private line"};
  await fails(chat.sendText({...input,text:" "}),"VALIDATION_ERROR");
  await ok(chat.sendText(input));await ok(chat.sendText(input));
  const after=store.snapshot();
  assert.equal(after.notifications.length,before.notifications.length+1);
  const n=after.notifications[0];assert.ok(!JSON.stringify(n).includes(input.text));
  assert.equal(n.recipientId,before.threads.find(t=>t.id===id).teacherId);
  store.setSession(n.recipientId,n.mode);
  assert.equal((await ok(api.notification.markRead({notificationId:n.id,mode:n.mode,requestId:"read"}))).destination.conversationId,id);
  assert.deepEqual(store.snapshot().messages,after.messages);
  assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
});
test("09B 66–70,75 · only own open accepted sessions in both modes",async()=>{
  const {store,api}=setup(),plan=()=>ok(api.settings.getReminderPlan());
  const p=await plan(),db=store.snapshot();
  assert.equal(p.reminders.filter(r=>r.sessionId==="session-001").length,2);
  for(const r of p.reminders){
    const s=db.sessions.find(s=>s.id===r.sessionId);
    assert.ok(!s.closedAt&&!s.absentMode&&s.state!=="cancelled"&&r.userId===owner);
    const b=db.bookings.find(b=>b.id===s.bookingId);
    assert.equal(b.status,"accepted");
    assert.equal(Date.parse(r.at),Date.parse(r.kind==="check-in"?b.startAt:b.endAt)-600000);
  }
  store.setMode("tutor");assert.deepEqual(await plan(),p);
});
const {reconcile,keyOf,matches,prefix}=require("../src/features/notifications/reminders");
const {resolveNotification}=require("../src/features/notifications/navigation");
const {stamp,outcome}=require("../src/features/notifications/presentation");
test("09B 50 · Vietnamese copy, midnight, years and invalid dates",()=>{
  assert.equal(outcome("forgiven"),"Đã đồng ý thông cảm • Trừ nhẹ 0.5 uy tín.");
  assert.equal(outcome("not_forgiven"),"Đã từ chối thông cảm • Trừ 1 uy tín.");
  const now=Date.parse("2026-12-22T00:05:00+07:00");
  assert.equal(stamp("2026-12-21T17:00:00Z",now),"5 phút trước");
  assert.equal(stamp("2026-12-21T16:59:00Z",now),"Hôm qua");
  assert.equal(stamp("2025-12-21T17:00:00Z",now),"22/12/2025");
  assert.equal(stamp("invalid"),"");
});
test("09B 51–63 · resolver whitelist and ownership",async()=>{
  const {store,api}=setup();
  const seen=new Set();
  for(const row of store.snapshot().notifications){
    const {recipientId:user,mode}=row;
    store.setSession(user,mode);
    const [n]=(await ok(api.notification.listNotifications({mode,notificationId:row.id}))).items;
    const target=resolveNotification(n,user,mode);
    const path=target.pathname??target;
    seen.add(path);
    if(n.kind==="booking")assert.equal(path,mode==="tutor"?"/tutor":"/learner/schedule");
    if(n.kind==="verification")assert.equal(path,"/tutor/profile");
    if(n.target.sessionId)assert.equal(target.params.sessionId,n.target.sessionId);
    assert.equal(resolveNotification(n,"",mode),undefined);
    assert.equal(resolveNotification(n,"wrong",mode),undefined);
    assert.equal(resolveNotification(n,user,"wrong"),undefined);
    assert.equal(resolveNotification({...n,destination:"/admin"},user,mode),undefined);
  }
  assert.equal(seen.size,5);
});

function fake(){
 const ids=new Set(["calendar","unrelated"]),calls=[];
 return {ids,calls,list:async()=>[...ids],schedule:async r=>{const k=keyOf(r);ids.add(k);calls.push(k);return k},
 cancel:async k=>{assert.ok(k.startsWith(prefix));ids.delete(k);calls.push(k)}};
}
test("09B 66–83,90,91,95 · OS inventory reconciliation across restarts, offline clock and account switch",async()=>{
 const {api}=setup(),p=await ok(api.settings.getReminderPlan()),device=fake();
 const reminders=p.reminders.filter(r=>r.sessionId==="session-001");
 const plan={...p,reminders};
 const [start,end]=reminders.map(r=>Date.parse(r.at));
 const sync=(rows=reminders,t=start-1)=>reconcile({...device},{...p,reminders:rows},t);
 await sync();await sync();await sync();
 assert.equal(device.calls.length,2);
 assert.ok(matches(plan,keyOf(reminders[0]),mode));
 assert.ok(!matches(plan,keyOf(reminders[0]),"tutor"));
 assert.ok(!matches(plan,"invalid",mode));
 await sync(reminders,start);
 assert.equal(device.ids.size,3);
 await sync([reminders[1]]);assert.equal(device.calls.length,3);
 await sync([],end);assert.equal(device.ids.size,2);
 await sync(reminders,end+1);assert.equal(device.ids.size,2);
 await sync();
 const shifted=reminders.map(r=>({...r,at:new Date(Date.parse(r.at)+60000).toISOString()}));
 await sync(shifted);assert.equal(device.ids.size,4);
 assert.ok(shifted.every(r=>device.ids.has(keyOf(r))));
 await reconcile(device,{...plan,settings:{...p.settings,reminders:{remindersEnabled:false}}},start-1);
 assert.equal(device.ids.size,2);
 await sync();
 await reconcile(device,{...plan,settings:{...p.settings,userId:"different"}},start-1);
 assert.equal(device.ids.size,2);
 await sync();await reconcile(device);
 assert.deepEqual([...device.ids],["calendar","unrelated"]);
});
test("09B 84–85 · native failures surface and heal on retry",async()=>{
 const {api}=setup(),p=await ok(api.settings.getReminderPlan()),device=fake();
 const fail=async()=>{throw Error("os")};
 await assert.rejects(reconcile({...device,schedule:fail},p,0));
 await reconcile(device,p,0);
 await assert.rejects(reconcile({...device,cancel:fail}));
 await assert.rejects(reconcile({...device,cancel:async()=>{}}));
 await reconcile(device);
 assert.equal(device.ids.size,2);
});
test("09B 86–94 · permission, initial response, listener and cleanup at native boundary",async()=>{
 const Module=require("module"),load=Module._load;
 let state={granted:false,canAskAgain:true,status:"undetermined"},asks=0,clears=0,removed=0,listener;
 const response={notification:{request:{identifier:prefix+"sample",content:{data:{source:"attendance"}}}}};
 const native={
  AndroidImportance:{HIGH:4,NONE:0},setNotificationChannelAsync:async()=>({importance:4}),
  getPermissionsAsync:async()=>state,requestPermissionsAsync:async()=>{asks++;return state={granted:false,status:"denied",canAskAgain:false}},
  setNotificationHandler(){},getLastNotificationResponse:()=>response,clearLastNotificationResponse:()=>{clears++},
  addNotificationResponseReceivedListener:fn=>{listener=fn;return {remove:()=>{removed++}}}
 };
 Module._load=function(id,...args){return id==="react-native"?{Platform:{OS:"android"}}:id==="expo-notifications"?native:load.call(this,id,...args)};
 try {
 const {permission,listen}=require("../src/features/notifications/device");
 assert.equal(await permission(),"undetermined");assert.equal(asks,0);
 assert.equal(await permission(true),"blocked");assert.equal(await permission(true),"blocked");assert.equal(asks,1);
 state={granted:true};assert.equal(await permission(),"granted");
 state={granted:false,status:"denied",canAskAgain:true};assert.equal(await permission(),"denied");
 const opened=[];const stop=listen(id=>opened.push(id));
 listener({notification:{request:{identifier:"foreign"}}});
 assert.equal(opened.length,1);assert.equal(clears,1);stop();assert.equal(removed,1);
 }finally{Module._load=load}
});
for(const action of ["acceptBooking","withdrawBooking","rejectBooking"])test("09B 21–24 · "+action+" two accounts",async()=>{
 const referenceTime="2026-12-16T14:00:00+07:00";
 const store=createMockStore({startAsDemo:true,referenceTime,delay:0}),api=createMockServices(store);
 const db=store.snapshot(),t=db.tutors.find(t=>t.id==="tutor-010");
 const startAt=require("../src/mocks/utils/mockClock").mockClock(referenceTime).at(12,1110);
 const b=await ok(api.booking.createBooking({requestId:"new",tutorId:t.id,subjectId:t.subjectIds[0],durationMinutes:90,startAt,meetingPlace:db.bookings[0].meetingPlace}));
 store.setSession(t.userId,"tutor");
 const inbox=async()=> (await ok(api.notification.listNotifications({mode:store.activeMode}))).items;
 const row=(await inbox()).find(n=>n.target.bookingId===b.id);
 assert.equal(row.destination,"requests");
 if(action==="withdrawBooking")store.resetSession();
 const input={bookingId:b.id,requestId:action,reason:"Bận thi"};
 const reply=await ok(api.booking[action](input));await ok(api.booking[action](input));
 assert.equal(store.snapshot().notifications.length,db.notifications.length+2);
 if(action==="withdrawBooking")store.setSession(t.userId,"tutor");else store.resetSession();
 const message=(await inbox()).find(n=>n.id===store.snapshot().notifications[0].id);
 if(action==="acceptBooking"){
   assert.equal(message.destination.sessionId,reply.session.id);
   assert.equal((await ok(api.settings.getReminderPlan())).reminders.filter(r=>r.sessionId===reply.session.id).length,2);
 }else assert.equal(message.target.bookingId,b.id);
});
for(const actor of ["learner","tutor"])for(const response of ["forgiven","not_forgiven"])test("09B 25–28,36–49 · "+actor+" "+response,async()=>{
 const {store,api}=setup(),db=store.snapshot(),sessionId="session-001";
 const other=actor==="learner"?"tutor":"learner",login=m=>store.setSession(m==="learner"?owner:"user-002",m);
 store.setTime(new Date(Date.parse(db.bookings.find(b=>b.id==="booking-001").startAt)-3600000));
 login(actor);
 const score=async m=>(await ok(api.reputation.getMyReputation(m))).score;
 const before=await score(actor);
 const reason="Lý do hủy rất dài. ".repeat(45).trim();
 const {cancellation:c}=await ok(api.session.cancelSession({sessionId,reason,requestId:"late"}));
 assert.equal(store.snapshot().notifications.length,51);
 const input={requestId:"reply",response,cancellationId:c.id};
 await fails(api.session.respondToCancellation(input),"FORBIDDEN");
 login(other);
 const row=async()=> (await ok(api.notification.listNotifications({mode:store.activeMode}))).items.find(n=>n.target.cancellationId===c.id);
 const prior=await score(other);
 assert.equal((await row()).cancellation.reason,reason);
 assert.ok((await row()).cancellation.canRespond);
 const results=await Promise.all([api.session.respondToCancellation(input),api.session.respondToCancellation({...input,requestId:"second"})]);
 assert.equal(results.filter(r=>r.ok).length,1);
 assert.equal((await row()).cancellation.response,response);
 assert.equal(await score(other),prior);
 login(actor);
 assert.equal(await score(actor),before-(response==="forgiven"?0.5:1));
 assert.equal((await row()).cancellation.response,response);
 assert.ok(!(await ok(api.settings.getReminderPlan())).reminders.some(r=>r.sessionId===sessionId));
 assert.equal(store.snapshot().notifications.length,52);
});
for(const absent of [true,false])test("09B 29,70,78,79 · check-in then "+(absent?"absence":"check-out"),async()=>{
 const {store,api}=setup(),sessionId="session-001",db=store.snapshot(),b=db.bookings.find(b=>b.id==="booking-001");
 const rows=async()=> (await ok(api.settings.getReminderPlan())).reminders.filter(r=>r.sessionId===sessionId);
 store.setTime(b.startAt);
 await ok(api.attendance.checkIn({sessionId,position:b.meetingPlace.point,requestId:"in"}));
 assert.deepEqual((await rows()).map(r=>r.kind),["check-out"]);
 if(absent){
   const input={sessionId,requestId:"absent",reason:"tutor_absent",description:"Không liên hệ được",evidenceIds:["img"]};
   await fails(api.appeal.createAppeal(input),"TOO_EARLY");
   store.setTime(new Date(Date.parse(b.startAt)+16*60000));
   await ok(api.appeal.createAppeal(input));await ok(api.appeal.createAppeal(input));
   const after=store.snapshot();
   assert.equal(after.notifications.length,51);
   const n=after.notifications[0];
   assert.equal(n.recipientId,"user-002");assert.equal(n.target.sessionId,sessionId);
   assert.equal(n.mode,"tutor");
 }else{
   store.setTime(b.endAt);
   await ok(api.attendance.checkOut({sessionId,position:b.meetingPlace.point,requestId:"out"}));
 }
 assert.deepEqual(await rows(),[]);
});
test("09B 06–08,96–101 · cursor ties, retry, empty, stale requests and repeated refresh",async()=>{
 const {api,store,change}=setup(),list=p=>api.notification.listNotifications({mode,limit:2,...p});
 await change(db=>{for(const n of db.notifications)n.createdAt="2026-12-21T15:00:00Z"});
 const first=await ok(list());
 store.config.networkError=true;
 await fails(list({cursor:first.nextCursor}),"NETWORK_ERROR");
 store.config.networkError=false;
 const next=await ok(list({cursor:first.nextCursor}));
 assert.equal(new Set([...first.items,...next.items].map(n=>n.id)).size,4);
 assert.deepEqual(await ok(list()),first);
 store.config.delay=10;
 const late=list();store.setSession("user-002","learner");
 await fails(late,"UNAUTHORIZED");
 assert.equal((await ok(list())).items.length,0);
 store.setSession(null);
 await fails(list(),"UNAUTHORIZED");
});
test("09B 30–32 · projection hides unauthorized or mismatched references",async()=>{
 const {store,api,change}=setup();
 store.setMode("tutor");
 const list=()=>ok(api.notification.listNotifications({mode:"tutor"}));
 const rows=(await list()).items;
 for(const kind of ["review","appeal","verification"])assert.ok(rows.find(n=>n.kind===kind&&n.destination));
 await change(db=>{
   for(const n of db.notifications.filter(n=>n.recipientId===owner&&n.mode==="tutor")){
     if(n.kind==="appeal")n.target.appealId="appeal-007";
     if(n.kind==="review")n.target.sessionId="session-001";
     if(n.kind==="verification")n.target.verificationId="verification-002";
   }
 });
 assert.ok((await list()).items.filter(n=>["review","appeal","verification"].includes(n.kind)).every(n=>!n.destination&&!n.summary));
});
