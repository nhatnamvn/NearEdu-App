const test=require("node:test");
const assert=require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);

const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {north}=require("../src/mocks/data/locations");
const {distanceMeters}=require("../src/services/geography");
const {locateForAttendance,submitAttendance,personalCompletion,nextAction}=require("../src/features/session/utils/attendance");
const referenceTime="2026-12-16T14:00:00+07:00";
const at=time=>"2026-12-28T"+time+"+07:00";
async function ok(call){
  const result=await call;
  assert.equal(result.ok,true,JSON.stringify(result.error));
  return result.data;
}
async function fails(call,code){assert.equal((await call).error?.code,code);}
async function setup(){
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime});
  const svc=createMockServices(store),db=store.snapshot();
  const t=db.tutors.find(t=>t.id==="tutor-015");
  const point=db.bookings[0].meetingPlace.point;
  const b=await ok(svc.booking.createBooking({requestId:"new",tutorId:t.id,subjectId:t.subjectIds[0],
    startAt:at("08:00:00"),durationMinutes:90,meetingPlace:{point,label:"Thư viện"}}));
  await fails(svc.session.getSessionDetail(b.id),"NOT_FOUND");
  const tutor=()=>store.setSession(t.userId,"tutor");
  tutor();
  const {session:{id}}=await ok(svc.booking.acceptBooking({requestId:"accept",bookingId:b.id}));
  const learner=()=>store.resetSession();
  learner();
  const clock=time=>store.setTime(at(time));
  const detail=()=>ok(svc.session.getSessionDetail(id));
  const call=(action,requestId,position=point,extras={})=>svc.attendance[action]({requestId,sessionId:id,position,...extras});
  const enter=(...args)=>call("checkIn",...args),leave=(...args)=>call("checkOut",...args);
  const schedule=async tab=>(await ok(svc.booking.getMyBookings({schedule:tab}))).items.find(r=>r.session?.id===id);
  return {store,svc,t,point,b,id,tutor,learner,clock,detail,enter,leave,schedule};
}
function gps(point,options={}) {
  return {
    hasServicesEnabledAsync:async()=>true,
    getForegroundPermissionsAsync:async()=>({granted:true}),
    getCurrentPositionAsync:async()=>({timestamp:Date.now(),coords:{...point,accuracy:8}}),
    ...options,
  };
}
const {calendarKey,eventDetails}=require("../src/features/session/utils/calendar");
const schedule=async(x,group)=>(await ok(x.svc.session.getMySessions({mode:"tutor",group}))).items.filter(r=>r.id===x.id);
const attempt=async(x,locate,key)=>submitAttendance(x.svc,await x.detail(),"tutor",locate,()=>true,key);

test("D1 detail ownership, missing profile, paused tutor and calendar",async()=>{
  const x=await setup(),get=(id=x.id)=>x.svc.session.getSessionDetail(id,"tutor");
  await fails(get(),"FORBIDDEN");
  x.store.setSession(null);
  await fails(get(),"UNAUTHORIZED");
  x.store.setSession("user-025","tutor");
  await fails(get(),"FORBIDDEN");
  x.store.setSession("user-001","tutor");
  await fails(get(),"FORBIDDEN");
  x.tutor();
  await fails(get(""),"NOT_FOUND");
  await fails(get("session-99999"),"NOT_FOUND");
  await fails(get(x.store.snapshot().bookings.find(b=>b.status==="pending").id),"NOT_FOUND");
  await ok(x.svc.profile.saveTutorProfile({requestId:"pause",tutorId:x.t.id,accepting:false,expectedVersion:x.t.version}));
  const row=await ok(get());
  assert.equal(row.booking.tutorId,x.t.id);
  assert.notEqual(x.t.id,x.t.userId);
  const learner=row.participants.find(p=>p.mode==="learner");
  assert.equal(eventDetails(row,"tutor").title,row.subjectName+" · "+learner.displayName);
  assert.notEqual(calendarKey(row,learner.userId),calendarKey(row,x.t.userId));
  x.clock("08:00:00");
  await ok(x.enter("entry"));
  await ok(x.store.run("profile.getTutorProfile",c=>{delete c.db.tutors.find(t=>t.id===x.t.id).activatedAt}));
  await fails(get(),"INVALID_STATE");
  x.clock("09:30:00");
  await fails(x.leave("denied"),"INVALID_STATE");
});

test("D2 exact windows, strict unrounded radius and concurrent writes",async()=>{
  const x=await setup();
  x.tutor();
  x.clock("07:49:59");
  await fails(x.enter("early"),"TOO_EARLY");
  x.clock("07:50:00");
  await fails(x.leave("before"),"INVALID_STATE");
  for(const [i,p] of [{latitude:91,longitude:0},{latitude:0,longitude:181},{latitude:NaN,longitude:Infinity}].entries())
    await fails(x.enter("invalid"+i,p),"VALIDATION_ERROR");
  for(const method of [x.enter,x.leave]){
    if(method===x.leave){
      x.clock("09:29:59");
      await fails(method("early-out"),"TOO_EARLY");
      x.clock("09:30:00");
    }
    const prefix=method===x.enter?"in":"out";
    for(const meters of [0,50,150,199.9,199.999,200,200.1,500]){
      const p=north(x.point,meters);
      assert.equal(distanceMeters(x.point,p)<200,meters<200);
      if(meters>=200) await fails(method(prefix+meters,p),"OUT_OF_RANGE");
    }
    const results=await Promise.all(["a","b"].map(id=>method(prefix+id,north(x.point,199.9))));
    assert.equal(results.filter(r=>r.ok).length,1);
    const record=results.find(r=>r.ok).data.record;
    assert.equal(record.userId,x.t.userId);
    assert.equal(Date.parse(record.checkedOutAt??record.checkedInAt),Date.parse(at(prefix==="in"?"07:50:00":"09:30:00")));
    await fails(method(prefix+"repeat"),"INVALID_STATE");
  }
});

for(const first of ["learner","tutor"])test("D3 independent attendance, counts and history "+first,async()=>{
  const x=await setup(),second=first==="tutor"?"learner":"tutor";
  x.tutor();
  async function counts(){
    const requests=await ok(x.svc.booking.getIncomingRequests());
    const profile=await ok(x.svc.discovery.getTutorDetail(x.t.id));
    assert.equal(requests.counts.taught,profile.completedSessionCount);
    return requests.counts.taught;
  }
  const initial=await counts(),before=x.store.snapshot();
  x.clock("09:30:00");
  x[first]();
  await ok(x.enter("first"));
  x[second]();
  await ok(x.enter("second"));
  x.tutor();
  assert.equal((await schedule(x,"upcoming")).length,1);
  x[first]();
  const saved=await ok(x.leave("one"));
  x.tutor();
  assert.equal(await counts(),initial);
  assert.equal((await schedule(x,first==="tutor"?"history":"upcoming")).length,1);
  x.learner();
  assert(await x.schedule(first==="learner"?"history":"upcoming"));
  x.clock("09:39:00");
  x[second]();
  await ok(x.leave("two"));
  x.tutor();
  const row=await x.detail();
  assert.equal(row.state,"completed");
  assert(personalCompletion(row,"tutor"));
  assert.deepEqual(row.attendance.find(a=>a.userId===saved.record.userId),saved.record);
  assert.equal(nextAction(row,"tutor"),undefined);
  assert.deepEqual(await schedule(x,"upcoming"),[]);
  for(let i=0;i<2;i++){
    assert.equal(await counts(),initial+1);
    assert.deepEqual((await schedule(x,"history")).map(s=>s.attendance),[row.attendance]);
  }
  const after=x.store.snapshot();
  for(const key of ["reviews","scores","bookings","reputationEvents"]) assert.deepEqual(after[key],before[key]);
  for(const key of ["attendance","sessions"]) assert.equal(after[key].length,before[key].length);
  assert.deepEqual(validateMockStore(after).errors,[]);
});

test("D4 fresh GPS on each submission, lost checkout reply reconciled",async()=>{
  const x=await setup();
  x.tutor();x.clock("09:35:00");
  let reads=0;
  const locate=()=>locateForAttendance(gps(north(x.point,++reads===2?500:50)),6,x.point);
  assert.equal((await attempt(x,locate,"a")).record.status,"checked_in");
  assert.equal((await attempt(x,locate,"b")).position.state,"far");
  const checkout=x.svc.attendance.checkOut;
  const svc={session:x.svc.session,attendance:{checkOut:async input=>{await ok(checkout(input));throw Error("lost")}}};
  const result=await submitAttendance(svc,await x.detail(),"tutor",locate,()=>true,"retry");
  assert.equal(result.record.status,"checked_out");
  assert.equal(reads,3);
  assert.equal(await attempt(x,locate,"repeat"),undefined);
  assert.equal(reads,3);
});

test("D5 cancellation, mode, logout and offline during GPS acquisition",async()=>{
  for(const change of ["cancel","mode","logout","offline"]){
    const x=await setup();
    x.tutor();x.clock("07:55:00");
    const before=x.store.snapshot().attendance;
    const result=await attempt(x,async()=>{
      if(change==="cancel"){
        x.learner();
        await ok(x.svc.session.cancelSession({requestId:"cancel",sessionId:x.id,reason:"Bận"}));
        x.tutor();
      }
      if(change==="mode") x.store.setMode("learner");
      if(change==="logout") x.store.setSession(null);
      if(change==="offline") x.store.config.offline=true;
      return locateForAttendance(gps(x.point),6,x.point);
    },"in");
    assert(result.error);
    assert.deepEqual(x.store.snapshot().attendance,before);
    if(change==="cancel") await fails(x.leave("out"),"INVALID_STATE");
  }
});

test("D6 focus, old replies, invalid IDs, foreground and timer cleanup", async () => {
  const slots = [], pending = [], listeners = new Set(), timers = new Map();
  let index, effects;
  const session = {getSessionDetail: (id, mode) => new Promise(resolve => pending.push({id, mode, resolve}))};
  const deps = {
    react: {
      useState(value) {
        const i = index++;
        if (!(i in slots)) slots[i] = value;
        return [slots[i], next => { slots[i] = next; }];
      },
      useRef(value) { return slots[index++] ??= {current: value}; },
      useCallback: fn => fn,
    },
    "react-native": {AppState: {addEventListener(_, fn) {
      listeners.add(fn);
      return {remove: () => listeners.delete(fn)};
    }}},
    "expo-router": {useFocusEffect: fn => effects.push(fn)},
    "@/features/auth/providers/AuthProvider": {useServices: () => ({session})},
  };
  const file = require.resolve("../src/features/session/hooks/useSessionDetail.ts");
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
  }).outputText;
  const hooks = {};
  new Function("require", "exports", "setTimeout", "clearTimeout", js)(
    key => deps[key], hooks, (fn, ms) => {timers.set(fn, ms); return fn;}, fn => timers.delete(fn));
  function render(id = "session-005") {
    index = 0;
    effects = [];
    return hooks.useSessionDetail(id, "tutor");
  }
  render("../wrong");
  const leave = effects[0]();
  assert.equal(render("../wrong").error.code, "VALIDATION_ERROR");
  assert.equal(pending.length, 0);
  leave();
  render();
  const blur = effects[0]();
  for (const fn of listeners) fn("active");
  assert.equal(pending.length, 2);
  assert.equal(pending[1].mode, "tutor");
  const data = {myStatus:"upcoming", serverNow:at("07:49:59"), checkInOpensAt:at("07:50:00"),
    booking:{startAt:at("08:00:00"), endAt:at("09:30:00")}};
  pending[1].resolve({ok:true,data});
  pending[0].resolve({ok:false,error:{code:"FORBIDDEN"}});
  await new Promise(resolve => setImmediate(resolve));
  const result = render();
  assert.equal(result.data, data);
  assert.equal(result.error, undefined);
  const cancel = effects[1]();
  assert.deepEqual([...timers.values()], [1100]);
  const last = result.refresh();
  cancel();
  blur();
  pending[2].resolve({ok:true,data:{}});
  await last;
  assert.equal(render().data, data);
  assert.equal(listeners.size + timers.size, 0);
});

test("D7 overlapping account requests discard stale identity and allow fresh retry", async () => {
  const x = await setup();
  x.clock("09:30:00");
  x.store.config.delay = 5;
  for (const [action, name] of [[x.enter, "in"], [x.leave, "out"]]) {
    x.tutor();
    const stale = action("old-" + name);
    x.learner();
    const current = action("learner-" + name);
    await Promise.all([fails(stale, "UNAUTHORIZED"), ok(current)]);
    x.tutor();
    const before = await x.detail();
    assert.equal(before.state, "in_progress");
    assert.equal(personalCompletion(before, "tutor"), false);
    await ok(action("fresh-" + name));
    const after = await x.detail();
    const learnerId = before.booking.learnerId;
    assert.deepEqual(after.attendance.find(a => a.userId === learnerId), before.attendance.find(a => a.userId === learnerId));
    assert.equal(after.attendance.length, 2);
  }
  assert.equal((await x.detail()).state, "completed");
  assert.deepEqual(validateMockStore(x.store.snapshot()).errors, []);
});
