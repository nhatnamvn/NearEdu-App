const test=require("node:test"),assert=require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {destination}=require("../src/features/auth/utils/destination");
const {syncIntent,reconcile,keyOf}=require("../src/features/notifications/reminders");
const {perform}=require("../src/features/notifications/settingsAction");
const {saveOnce}=require("../src/features/session/utils/calendar");
const {appealExit}=require("../src/features/appeal/exit");
const {bookingNotice}=require("../src/features/booking/utils/booking");
const {resolveNotification,canInteract}=require("../src/features/notifications/navigation");
const {outcome}=require("../src/features/notifications/presentation");
const {teachingArea}=require("../src/services/tutorRules");
const referenceTime="2026-12-22T08:00:00+07:00";
async function ok(task){const r=await task;assert.ok(r.ok,r.error?.code);return r.data}
function setup(id="user-025"){
  const store=createMockStore({referenceTime,delay:0});
  store.setSession(id,"learner");
  return {store,api:createMockServices(store)};
}

test("10B setup, back, activation and mode changes preserve both learner alarms without re-creating them",async()=>{
  const {api,store}=setup(),before=store.snapshot(),ids=new Set();
  let writes=0;
  const os={list:async()=>[...ids],cancel:async id=>ids.delete(id),
    schedule:async r=>{writes++;ids.add(keyOf(r));return keyOf(r)}};
  const apply=async(status)=>{
    const intent=syncIntent(status);
    if(intent==="wait")return;
    await reconcile(os,intent==="clear"?undefined:await ok(api.settings.getReminderPlan()),Date.parse(referenceTime));
  };
  await apply("signedIn");
  const original=[...ids];
  assert.equal(original.length,2);
  assert.ok(original.every(k=>k.includes("session-005")));
  for(const status of ["booting","authenticating"]) {await apply(status);assert.deepEqual([...ids],original)}
  for(const mode of ["tutor","learner","tutor"]){
    store.setMode(mode);
    assert.equal(destination("signedIn",mode,false),mode==="tutor"?"tutor-setup":"learner");
    await apply("signedIn");
    assert.deepEqual([...ids],original);
  }
  await ok(api.profile.saveTutorProfile({requestId:"activate",expectedUserId:"user-025",expectedTutorId:null,
    school:"Đại học Công nghệ",major:"Toán",bio:"Dạy Toán theo chủ đề.",hourlyRateVnd:150000,
    accepting:true,subjectIds:["subject-016"],slots:[{weekday:2,startMinute:480,endMinute:720}],
    area:teachingArea(before.locations[1].approximatePoint,"Khu đại học")}));
  for(const mode of ["tutor","learner","tutor"]){
    store.setMode(mode);await apply("signedIn");assert.deepEqual([...ids],original);
  }
  assert.equal(writes,2);
  assert.deepEqual(store.snapshot().bookings,before.bookings);
  assert.deepEqual(store.snapshot().sessions,before.sessions);
  store.setSession("user-001","learner");await apply("signedIn");
  assert.ok([...ids].every(k=>k.includes("user-001")));
  await apply("signedOut");assert.equal(ids.size,0);
});

test("10B pending account snapshot, permission failures and partial OS writes recover without duplicate identifiers",async()=>{
  const {api}=setup(),plan=await ok(api.settings.getReminderPlan());
  plan.reminders.forEach((r,i)=>r.at=new Date(Date.now()+600000+i*60000).toISOString());
  const Module=require("module"),original=Module._load;
  const ids=new Set(),writes=[];
  let checks=0,fail="schedule",reads=0;
  const native={
    SchedulableTriggerInputTypes:{DATE:"date"},
    AndroidImportance:{HIGH:4,NONE:0},setNotificationChannelAsync:async()=>({importance:4}),
    getPermissionsAsync:async()=>{checks++;if(fail==="permission")throw Error();return {granted:fail!=="denied",canAskAgain:true}},
    getAllScheduledNotificationsAsync:async()=>{
      if(fail==="list")throw Error();
      return [...ids].map(identifier=>({identifier}));
    },
    cancelScheduledNotificationAsync:async id=>{if(fail==="cancel")throw Error();ids.delete(id)},
    scheduleNotificationAsync:async({identifier})=>{
      writes.push(identifier);ids.add(identifier);
      if(fail==="schedule")throw Error();
      return identifier;
    }
  };
  Module._load=function(id,...args){return id==="react-native"?{Platform:{OS:"android"}}:id==="expo-notifications"?native:original.call(this,id,...args)};
  let mod;
  try {mod=require("../src/features/notifications/device")} finally {Module._load=original}
  const services={auth:api.auth,settings:{getReminderPlan:async()=>{
    reads++;
    if(fail==="fetch")return {ok:false};
    return {ok:true,data:fail==="partial"?{...plan,complete:false,reminders:[]}:plan};
  }}};
  const sync=()=>mod.syncDevice(services);
  const expected=new Set(plan.reminders.map(keyOf));
  assert.equal(await sync(),"failed");
  fail=null;assert.equal(await sync(),"synced");
  assert.deepEqual(ids,expected);assert.equal(writes.length,expected.size);
  for(fail of ["list","permission","fetch","partial","denied"]){
    reads=0;
    assert.equal(await sync(),fail==="denied"?"permission":"failed");
    assert.ok(reads<=2);assert.deepEqual(ids,expected);
  }
  assert.ok(checks>0);
  fail="cancel";assert.equal(await mod.syncDevice(),"failed");
  fail=null;assert.equal(await mod.syncDevice(),"synced");assert.equal(ids.size,0);
  assert.equal(await mod.syncDevice(services,()=>false),"stale");
  assert.equal(ids.size,0);
});

function harness(){
  const ctx={enabled:false,access:"granted",writes:[],error:"",live:true};
  const data=()=>({userId:"me",version:String(ctx.writes.length),reminders:{remindersEnabled:ctx.enabled}});
  ctx.io={id:()=>String(ctx.writes.length),current:()=>ctx.live,permission:async()=>ctx.access,
    sync:async()=>ctx.error==="sync"?"failed":"synced",
    settings:{
      getSettings:async()=>ctx.error==="load"?{ok:false}:{ok:true,data:data()},
      updateReminders:async({remindersEnabled})=>{
        ctx.writes.push(remindersEnabled);
        if(ctx.error==="save")return {ok:false};
        ctx.enabled=remindersEnabled;
        if(ctx.error==="lost")throw Error();
        return {ok:true,data:data()};
      }
    }};
  return ctx;
}
test("10B read failure retries a read, denied permission does not write preferences",async()=>{
  const ctx=harness();ctx.error="load";
  let state=await perform({kind:"load"},{},ctx.io);
  assert.equal(state.retry.kind,"load");
  ctx.error="";state=await perform(state.retry,state,ctx.io);
  assert.equal(state.prefs.reminders.remindersEnabled,false);
  ctx.access="denied";state=await perform({kind:"save",value:true},state,ctx.io);
  assert.equal(state.access,"denied");assert.deepEqual(ctx.writes,[]);
  ctx.access="granted";state=await perform(state.retry,state,ctx.io);
  assert.deepEqual(ctx.writes,[true]);assert.equal(state.retry,undefined);
});
for(const error of ["save","lost","sync"])test("10B retry "+error+" preserves intent and avoids a second committed update",async()=>{
  const ctx=harness();ctx.error=error;
  let state=await perform({kind:"save",value:true},{},ctx.io);
  assert.equal(state.retry.kind,error==="sync"?"sync":"save");
  ctx.error="";state=await perform(state.retry,state,ctx.io);
  assert.equal(state.prefs.reminders.remindersEnabled,true);
  assert.deepEqual(ctx.writes,error==="save"?[true,true]:[true]);
  state=await perform({kind:"save",value:false},state,ctx.io);
  assert.equal(state.prefs.reminders.remindersEnabled,false);
});
test("10B expired preference request cannot write after a change of owner",async()=>{
  const ctx=harness();ctx.live=false;
  await perform({kind:"save",value:true},{},ctx.io);
  assert.deepEqual(ctx.writes,[]);
});

test("10B calendar recovery after restart ignores unrelated events with identical title, location and time",async()=>{
  const {recoverEvent}=require("../src/features/session/utils/calendar");
  const start=new Date(),end=new Date(+start+3600000);
  const shared={title:"Toán",location:"A",startDate:start,endDate:end};
  const calendars=[
    {listEvents:async()=>[{...shared,id:"personal"}]},
    {listEvents:async()=>[{...shared,id:"owned",notes:"NearEdu · example"}]}
  ];
  assert.equal(await recoverEvent(calendars,start,end,"NearEdu · example"),"owned");
  await assert.rejects(recoverEvent(calendars,start,end,"unknown"),/unconfirmed/);
});
test("10B calendar binding retry and double tap preserve native id",async()=>{
  let creates=0,attempts=0,binding=null;
  const save=()=>saveOnce("account.session",async()=>binding,async()=>String(++creates),async id=>{
    if(!attempts++)throw Error("storage");
    binding=id;
  });
  await assert.rejects(save(),/storage/);
  assert.deepEqual(await Promise.all([save(),save()]),["1","1"]);
  assert.equal(await save(),"1");assert.equal(creates,1);assert.equal(attempts,2);
});
test("10B empty, cancelled discard, failed submission, image, busy picker and explicit discard",()=>{
  assert.equal(appealExit(" ",0,false),"leave");
  for(const [text,n] of [["mô tả",0],["",1],["mô tả",2]]){
    assert.equal(appealExit(text,n,false),"confirm");
    assert.equal(appealExit(text,n,true),"stay");
    assert.equal(appealExit(text,n,false),"confirm");
    assert.equal(appealExit(text,n,false,true),"leave");
  }
});
test("10B restriction only describes viewer, no private score, eligible user can book",async()=>{
  const {store,api}=setup("user-023");
  const get=()=>ok(api.discovery.getTutorDetail("tutor-001"));
  const blocked=await get();
  assert.equal(blocked.canBook,false);assert.match(bookingNotice(blocked),/uy tín trong Hồ sơ/);
  assert.doesNotMatch(JSON.stringify(blocked),/learnerReputation|tutorReputation|canAccept/);
  store.setSession("user-025","learner");
  const eligible=await get();assert.equal(eligible.canBook,true);assert.equal(bookingNotice(eligible),undefined);
  store.setSession("user-001","learner");assert.match(bookingNotice(await get()),/chính mình/);
});
test("10B withdrawn booking is an inline result for tutor, never a pending request",async()=>{
  const {store,api}=setup();
  const db=store.snapshot(),b=db.bookings.find(b=>b.learnerId==="user-025" && b.status==="pending");
  await ok(api.booking.withdrawBooking({bookingId:b.id,requestId:"withdraw"}));
  const owner=db.tutors.find(t=>t.id===b.tutorId).userId;
  store.setSession(owner,"tutor");
  const row=(await ok(api.notification.listNotifications({mode:"tutor"}))).items.find(n=>n.target.bookingId===b.id);
  const fresh=await ok(api.notification.markRead({notificationId:row.id,mode:"tutor",requestId:"read"}));
  assert.equal(fresh.destination,"result");assert.match(fresh.body,/rút/);assert.ok(fresh.summary);
  assert.equal(resolveNotification(fresh,owner,"tutor"),undefined);
  assert.equal(store.snapshot().sessions.length,db.sessions.length);
});
test("10B inbox gates, stale targets and exact outcome labels",()=>{
  const gate={live:true,locked:false,fetching:true};
  assert.equal(canInteract(gate),false);gate.fetching=false;assert.ok(canInteract(gate));
  gate.locked=true;assert.equal(canInteract(gate),false);
  gate.locked=false;gate.live=false;assert.equal(canInteract(gate),false);
  const n={recipientId:"a",mode:"tutor",kind:"booking",destination:"requests"};
  assert.equal(resolveNotification(n,"b","tutor"),undefined);
  assert.equal(resolveNotification(n,"a","tutor"),"/tutor");
  assert.equal(outcome("forgiven"),"Đã đồng ý thông cảm • Trừ nhẹ 0.5 uy tín.");
  assert.equal(outcome("not_forgiven"),"Đã từ chối thông cảm • Trừ 1 uy tín.");
});

// Drive the actual hook callbacks without mounting Expo or changing the app store.
test("10B inbox ignores a second tap and invalidates a read when the identity changes in flight",async()=>{
  const Module=require("module"),original=Module._load;
  const row={id:"one",recipientId:"a",mode:"tutor",kind:"booking",destination:"requests",readStatus:"unread"};
  const success=data=>({ok:true,data});
  let owner="a",cleanup,reads=0,finish;
  const routes=[],effects=[];
  const api={
    auth:{getCurrentAccount:async()=>success({id:owner})},
    notification:{
      listNotifications:async()=>success({items:[row]}),getUnreadCount:async()=>success(1),
      markRead:async input=>{
        assert.equal(input.notificationId,row.id);reads++;
        return new Promise(resolve=>{finish=()=>resolve(success(row))});
      }
    }
  };
  const stubs={
    react:{useState:x=>[x,()=>{}],useCallback:f=>f,useRef:current=>({current})},
    "react-native":{AppState:{addEventListener:()=>({remove(){}})}},
    "expo-router":{router:{push:r=>routes.push(r)},useFocusEffect:f=>effects.push(f)},
    "@/features/auth/providers/AuthProvider":{useServices:()=>api},
    "@/shared/providers/ActiveModeProvider":{useActiveMode:()=>({mode:"tutor"})},
    "@/features/auth/utils/validation":{requestId:()=>String(reads)},
    "@/shared/components":{useToast:()=>({showToast:()=>{}})}
  };
  Module._load=function(id,...args){return stubs[id]??original.call(this,id,...args)};
  let inbox;
  try{inbox=require("../src/features/notifications/useInbox").useInbox()}finally{Module._load=original}
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  cleanup=effects[0]();
  await inbox.act(row);await tick();assert.equal(reads,0);
  const first=inbox.act(row);await inbox.act(row);await tick();
  assert.equal(reads,1);owner="b";finish();await first;await tick();assert.deepEqual(routes,[]);
  cleanup();owner="a";cleanup=effects[0]();await tick();
  const second=inbox.act(row);await tick();finish();await second;await inbox.act(row);
  assert.deepEqual(routes,["/tutor"]);assert.equal(reads,2);cleanup();
});
