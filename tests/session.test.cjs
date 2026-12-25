// node --test tests/session.test.cjs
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

test("F1 TC01–08,15,22 · participants, wrong mode, missing, cancelled and absence",async()=>{
  const x=await setup(),s=await x.detail();
  assert.equal(s.bookingId,x.b.id);
  assert.ok(s.subjectName && s.participants.find(p=>p.mode==="tutor").school);
  const api=x.svc.session;
  await fails(api.getSessionDetail("session-999999"),"NOT_FOUND");
  for(const [account,mode,error] of [["user-002","learner","FORBIDDEN"],["user-001","tutor","FORBIDDEN"],[null,"learner","UNAUTHORIZED"]]){
    x.store.setSession(account,mode);
    await fails(api.getSessionDetail(x.id),error);
    await fails(x.enter("denied"),error);
  }
  x.learner();
  const special=(await ok(api.getMySessions({mode:"learner"}))).items.find(r=>r.state==="ended_for_absence");
  assert.equal(nextAction(special,"learner"),undefined);
  assert.equal(personalCompletion(special,"learner"),false);
  await fails(x.svc.attendance.checkIn({requestId:"abs",position:x.point,sessionId:special.id}),"INVALID_STATE");
  await ok(api.cancelSession({sessionId:x.id,requestId:"cancel"}));
  assert.equal((await x.detail()).state,"cancelled");
  await fails(x.enter("in"),"INVALID_STATE"); await fails(x.leave("out"),"INVALID_STATE");
});

test("F2 TC09–14,16–21 · inclusive opening and 10-minute checkout window",async()=>{
  for(const [start,end] of [["07:50:00","09:30:00"],["08:00:00","09:40:00"],["19:00:00","20:00:00"]]){
    const x=await setup();
    x.clock("07:49:59");
    await fails(x.enter("early",x.point,{now:at(end),userId:x.t.userId}),"TOO_EARLY");
    x.clock(start);
    await fails(x.leave("out"),"INVALID_STATE");
    assert.equal(nextAction(await x.detail(),"learner"),"checkIn");
    const first=await ok(x.enter("in",x.point,{userId:x.t.userId}));
    assert.equal(first.record.userId,"user-001");
    assert.equal(first.record.checkedInAt,x.store.now());
    await fails(x.enter("again"),"INVALID_STATE");
    if(start!=="19:00:00"){
      x.clock("09:29:59");
      await fails(x.leave("earlyOut"),"TOO_EARLY");
      x.clock(end);
      assert.equal(nextAction(await x.detail(),"learner"),"checkOut");
      assert.equal((await ok(x.leave("out"))).record.checkedOutAt,x.store.now());
      await fails(x.leave("againOut"),"INVALID_STATE");
    } else {
      x.clock("09:40:01");
      await fails(x.leave("lateOut"),"INVALID_STATE");
    }
  }
});

test("F3 TC23–33 · raw geographic boundary for both actions and invalid coordinates",async()=>{
  for(const distance of [0,50,150,199.9,199.9999998,200,200.1,500]){
    const x=await setup(); x.clock("09:30:00");
    const point=north(x.point,distance);
    assert.ok(Math.abs(distanceMeters(x.point,point)-distance)<1e-7);
    if(distance>=200){
      await fails(x.enter("far",point,{distanceM:0}),"OUT_OF_RANGE");
      await ok(x.enter("in")); await fails(x.leave("out",point),"OUT_OF_RANGE");
    }else{
      await ok(x.enter("in",point)); await ok(x.leave("out",point));
    }
  }
  const x=await setup(); x.clock("08:00:00");
  for(const position of [null,{latitude:91,longitude:0},{latitude:0,longitude:-181},{latitude:NaN,longitude:0},{latitude:0,longitude:Infinity}])
    await fails(x.enter("wrong",position),"VALIDATION_ERROR");
  await x.store.run("session.getSessionDetail",c=>{c.db.bookings.find(b=>b.id===x.b.id).meetingPlace.point=undefined;});
  await fails(x.enter("missing"),"VALIDATION_ERROR");
});

test("F4 TC34–36,53–55 · device adapter only, no demo or pin fallback, fresh high quality fixes",async()=>{
  const x=await setup(); x.clock("09:30:00");
  const locate=(methods={})=>locateForAttendance(gps(x.point,methods),6,x.point,20);
  for(const [methods,state] of [
    [{hasServicesEnabledAsync:async()=>false},"disabled"],
    [{getForegroundPermissionsAsync:async()=>({status:"denied",canAskAgain:true})},"denied"],
    [{getForegroundPermissionsAsync:async()=>({status:"denied",canAskAgain:false})},"blocked"],
    [{getCurrentPositionAsync:()=>new Promise(()=>{}),pin:x.point,demo:x.point},"failed"],
    [{getCurrentPositionAsync:async()=>({coords:x.point,timestamp:Date.now()-31000})},"stale"],
    [{getCurrentPositionAsync:async()=>({coords:{...x.point,accuracy:150},timestamp:Date.now()})},"imprecise"],
  ])assert.equal((await locate(methods)).state,state);
  let calls=0;
  const current=()=>locate({pin:x.point,center:x.point,demo:x.point,getCurrentPositionAsync:async()=>({
    coords:north(x.point,++calls===1?50:500),timestamp:Date.now()})});
  const submit=async()=>submitAttendance(x.svc,await x.detail(),"learner",current,()=>true,"gps"+calls);
  assert.equal((await submit()).record.status,"checked_in");
  assert.equal((await submit()).position.state,"far");
  assert.equal(calls,2);
  assert.equal(personalCompletion(await x.detail(),"learner"),false);
});

test("F5 TC37–52 · either participant first, schedule, global completion, no side effects",async()=>{
  for(const learnerFirst of [true,false]) for(const learnerOut of [true,false]){
    const x=await setup(), before=x.store.snapshot();
    x.clock("08:00:00");
    const key=()=>x.store.currentUserId;
    (learnerFirst?x.learner:x.tutor)();
    const first=await ok(x.enter("in"));
    (learnerFirst?x.tutor:x.learner)();
    assert.equal((await x.detail()).attendance.find(a=>a.userId===key()).status,"not_checked_in");
    await ok(x.enter("in"));
    x.learner();
    assert.equal((await x.schedule("upcoming")).session.attendance.status,"checked_in");
    x.clock("09:30:00");
    (learnerOut?x.learner:x.tutor)();
    const early=await ok(x.leave("out"));
    x.learner();
    assert.equal(!!await x.schedule("history"),learnerOut);
    assert.equal(!!await x.schedule("upcoming"),!learnerOut);
    (learnerOut?x.tutor:x.learner)();
    const current=await x.detail();
    assert.equal(current.state,"in_progress");
    assert.equal(current.attendance.find(a=>a.userId===key()).status,"checked_in");
    x.clock("09:35:00");
    await ok(x.leave("out"));
    x.learner();
    const final=await x.detail();
    assert.equal(final.state,"completed");
    assert.equal(final.attendance.find(a=>a.userId===early.record.userId).checkedOutAt,early.record.checkedOutAt);
    assert.equal(final.attendance.find(a=>a.userId===first.record.userId).checkedInAt,first.record.checkedInAt);
    assert.equal((await x.schedule("history")).quotedVnd,x.b.quotedVnd);
    const {attendance,sessions,...rest}=x.store.snapshot();
    const {attendance:old,sessions:previous,...unchanged}=before;
    assert.equal(attendance.length,old.length);
    assert.equal(sessions.length,previous.length);
    assert.deepEqual(rest,unchanged);
    assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
  }
});

test("F6 TC56–59 · error, offline and change while locating",async()=>{
  const x=await setup(); x.clock("07:50:00");
  const s=await x.detail(),initial=x.store.snapshot();
  async function submit(onLocate=async()=>{}){
    return submitAttendance(x.svc,s,"learner",async()=>{
      await onLocate();
      return locateForAttendance(gps(x.point),6,x.point);
    },()=>true,"test");
  }
  for(const flag of ["networkError","offline"]){
    x.store.config[flag]=true;
    assert.ok((await submit()).error);
    assert.deepEqual(initial,x.store.snapshot());
    x.store.config[flag]=false;
  }
  const denied=await submit(x.tutor);
  assert.equal(denied.error.code,"FORBIDDEN");
  x.learner();
  assert.deepEqual(initial,x.store.snapshot());
  await submit(()=>ok(x.svc.session.cancelSession({sessionId:x.id,requestId:"cancel",reason:"Đổi lịch"})));
  assert.equal((await x.detail()).state,"cancelled");
  assert.deepEqual(initial.attendance,x.store.snapshot().attendance);
});

test("F7 TC60–61 · concurrent presses, idempotent retry",async()=>{
  const x=await setup(); x.clock("09:30:00"); x.store.config.delay=3;
  for(const action of [x.enter,x.leave]){
    const [a,b,c]=await Promise.all([action("one"),action("one"),action("two")]);
    assert.equal(a.ok,true);assert.deepEqual(a,b);assert.equal(c.error.code,"INVALID_STATE");
  }
  assert.equal((await x.detail()).attendance.length,2);
});

test("F8 TC62 · lost successful reply reconciled without retry",async()=>{
  const x=await setup(); x.clock("09:30:00");
  for(const action of ["checkIn","checkOut"]){
    let calls=0;
    const svc={session:x.svc.session,attendance:{[action]:async input=>{
      calls++;await ok(x.svc.attendance[action](input));throw Error("lost");
    }}};
    const result=await submitAttendance(svc,await x.detail(),"learner",()=>locateForAttendance(gps(x.point),6,x.point),()=>true,action);
    assert.equal(calls,1);
    assert.equal(result.record.status,action==="checkIn"?"checked_in":"checked_out");
  }
});

test("F9 · device calendar fields, single write, persisted key and failed write retry",async()=>{
  const {calendarKey,eventDetails,saveOnce}=require("../src/features/session/utils/calendar");
  const x=await setup(),s=await x.detail(),event=eventDetails(s);
  assert.equal(event.title,s.subjectName+" · "+s.participants.find(p=>p.mode==="tutor").displayName);
  assert.equal(+event.startDate,Date.parse(at("08:00:00")));
  assert.equal(+event.endDate,Date.parse(at("09:30:00")));
  assert.equal(event.location,"Thư viện");
  const key=calendarKey(s,s.booking.learnerId);
  assert.notEqual(key,calendarKey(s,x.t.userId));
  let saved=null,writes=0;
  const save=()=>saveOnce(key,async()=>saved,async()=>{writes++; return "event-1";},async id=>{saved=id;});
  await assert.rejects(saveOnce(key,async()=>null,async()=>{throw Error("permission");},async()=>assert.fail()));
  assert.deepEqual(await Promise.all([save(),save()]),["event-1","event-1"]);
  assert.equal(await save(),"event-1");
  assert.equal(writes,1);
});

test("F10 · learner alone, absence threshold, history counts, tutor unchanged",async()=>{
  const x=await setup();
  const history=()=>ok(x.svc.booking.getMyBookings({schedule:"history"}));
  const before=await history();
  const tutorRecord=async()=>(await x.detail()).attendance.find(a=>a.userId===x.t.userId);
  const other=await tutorRecord();
  x.clock("07:50:00");
  await ok(x.enter("in"));
  x.clock("08:09:59");
  assert.equal((await x.detail()).canReportAbsence,false);
  x.clock("08:10:00");
  assert.equal((await x.detail()).canReportAbsence,true);
  x.clock("09:30:00");
  await ok(x.leave("out"));
  const s=await x.detail(),after=await history();
  assert.equal(personalCompletion(s,"learner"),true);
  assert.equal(personalCompletion(s,"tutor"),false);
  assert.equal(s.state,"in_progress");
  assert.equal(s.reviewEligibility.canReview,true);
  assert.equal(s.canReportAbsence,false);
  assert.deepEqual(await tutorRecord(),other);
  assert.deepEqual(after.counts,{...before.counts,upcoming:before.counts.upcoming-1,history:before.counts.history+1});
  assert.equal(after.items[0].session.id,x.id);
  assert.equal(after.items.filter(row=>row.session?.id===x.id).length,1);
  assert.equal(await x.schedule("upcoming"),undefined);
});
