const test = require("node:test");
const assert = require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore} = require("../src/mocks/validation/validateMockStore");
const {appendPhotos, removePhoto} = require("../src/services/evidence");
const photos = Array.from({length:5}, (_,i)=>({source:"library",localUri:"file:///test-"+i+".jpg"}));
async function ok(call) {
  const r = await call;
  assert.equal(r.ok, true, JSON.stringify(r.error));
  return r.data;
}
async function fail(call, code) { assert.equal((await call).error?.code, code); }
function setup() {
  const store = createMockStore({delay:0,referenceTime:"2026-12-21T09:00:00+07:00"});
  const api = createMockServices(store), db = store.snapshot();
  const b = db.bookings[0], sessionId = db.sessions.find(s=>s.bookingId===b.id).id;
  const owner = db.tutors.find(t=>t.id===b.tutorId).userId;
  const tutor = ()=>store.setSession(owner,"tutor"), learner = ()=>store.setSession(b.learnerId);
  tutor();
  const clock = seconds=>store.setTime(new Date(Date.parse(b.startAt)+seconds*1000));
  const input = {sessionId, expectedMode:"tutor", requestId:"cancel"};
  const cancel = extra=>api.session.cancelSession({...input,...extra});
  const view = ()=>ok(api.session.getSessionDetail(sessionId));
  const enter = ()=>api.attendance.checkIn({sessionId,requestId:"in",position:b.meetingPlace.point});
  const report = (reason="learner_absent",extra={})=>api.appeal.createAppeal({...input,requestId:reason,reason,
    images:photos,description:"  Nhờ kiểm tra  ",...extra});
  const history = async()=> (await ok(api.session.getMySessions({group:"history",mode:"tutor"}))).items.find(s=>s.id===sessionId);
  const check = ()=>assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
  return {store,api,db,b,sessionId,tutor,learner,owner,clock,cancel,view,enter,report,history,check};
}

test("E1 identity, wrong mode, missing and terminal targets", async()=>{
  const x=setup();
  assert.notEqual(x.owner,x.b.tutorId);
  await fail(x.cancel({sessionId:"unknown"}),"NOT_FOUND");
  await fail(x.cancel({sessionId:x.db.bookings.find(b=>b.status==="pending").id}),"NOT_FOUND");
  for(const r of x.db.sessions.filter(s=>["completed","ended_for_absence"].includes(s.state))){
    const b=x.db.bookings.find(b=>b.id===r.bookingId);
    x.store.setSession(x.db.tutors.find(t=>t.id===b.tutorId).userId,"tutor");
    await fail(x.cancel({sessionId:r.id}),"INVALID_STATE");
  }
  for(const user of ["user-003",null,x.b.learnerId]){
    x.store.setSession(user,user===x.b.learnerId?"learner":"tutor");
    for(const call of [x.cancel(),x.report(),x.report("gps_error")]) await fail(call,user?"FORBIDDEN":"UNAUTHORIZED");
  }
  x.tutor(); x.clock(0);
  await fail(x.cancel(),"INVALID_STATE");
  await fail(x.report(),"INVALID_STATE");
  assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
});

test("E2 precise five-hour boundary, availability, races and two schedules", async()=>{
  for(const t of [-18001,-18000,-17999]){
    const x=setup(); x.clock(t);
    const late=t>-18000;
    if(late){
      await fail(x.cancel({expectedLate:false,reason:"bận"}),"INVALID_STATE");
      for(const reason of [undefined,"   "]) await fail(x.cancel({reason}),"VALIDATION_ERROR");
    }
    const results=await Promise.all(["a","b"].map(requestId=>x.cancel({requestId,expectedLate:late,reason:" Bận "})));
    assert.equal(results.filter(r=>r.ok).length,1);
    const row=(await x.history()).cancellation;
    assert.equal(row.late,late);
    assert.equal(row.actorMode,"tutor");
    assert.equal(row.canRespond,false);
    await fail(x.cancel(),"INVALID_STATE");
    x.learner();
    const list=await ok(x.api.booking.getMyBookings({schedule:"history"}));
    assert.equal(list.items.find(r=>r.session?.id===x.sessionId).quotedVnd,x.b.quotedVnd);
    assert.equal((await x.view()).cancellation.canRespond,late);
    const free=await ok(x.api.availability.getAvailableDate({tutorId:x.b.tutorId,date:"2026-12-22"}));
    assert(free.some(s=>s.startAt<=x.b.startAt && s.endAt>=x.b.endAt));
    const after=x.store.snapshot();
    assert.deepEqual(after.bookings,x.db.bookings);
    assert.deepEqual(after.scores,x.db.scores);
    assert.equal(after.cancellations.length,x.db.cancellations.length+1);
    x.check();
  }
});

test("E3 both actors, either decision, one event and isolated score", async()=>{
  for(const actor of ["tutor","learner"]) for(const response of ["forgiven","not_forgiven"]){
    const x=setup(); x.clock(-120);
    x[actor]();
    const row=(await ok(x.cancel({expectedMode:actor,reason:"Ốm"}))).cancellation;
    const decide=(requestId,choice=response)=>x.api.session.respondToCancellation({requestId,cancellationId:row.id,response:choice});
    await fail(decide("self"),"FORBIDDEN");
    x.store.setSession("user-003","tutor"); await fail(decide("other"),"FORBIDDEN");
    if(actor==="learner"){x.tutor();assert((await x.history()).cancellation.canRespond);}
    else x.learner();
    const before=x.store.snapshot();
    const [first,second]=await Promise.all([decide("one"),decide("two",response==="forgiven"?"not_forgiven":"forgiven")]);
    assert(first.ok && !second.ok);
    assert.deepEqual(await ok(decide("one")),first.data);
    assert.equal((await x.view()).cancellation.canRespond,false);
    const after=x.store.snapshot(), e=after.reputationEvents.at(-1);
    assert.equal(after.reputationEvents.length,before.reputationEvents.length+1);
    assert.equal(e.mode,actor);
    assert.equal(e.sourceId,row.id);
    const id=actor==="learner"?x.b.learnerId:x.owner;
    before.scores[actor+"s"].find(s=>s.userId===id).score-=response==="forgiven"?0.5:1;
    assert.deepEqual(after.scores,before.scores);
    x.check();
  }
});

test("E4 no-show boundary and both orders of a competing arrival",async()=>{
  for(const race of [true,false]){
    const x=setup(); x.clock(60); await ok(x.enter());
    for(const t of [959,960]){ x.clock(t); await fail(x.report(),"TOO_EARLY"); }
    x.clock(961); assert((await x.view()).canReportAbsence);
    await fail(x.report(undefined,{images:[]}),"VALIDATION_ERROR");
    if(race){
      x.learner(); await ok(x.enter()); x.tutor();
      await fail(x.report(),"INVALID_STATE");
      assert.equal((await x.view()).state,"in_progress");
      assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
    }else{
      const {appeal}=await ok(x.report());
      assert.equal(appeal.reportedUserId,x.b.learnerId);
      assert.equal(appeal.reporterId,x.owner);
      assert.equal(appeal.evidence.length,5);
      assert.equal((await x.history()).state,"ended_for_absence");
      await fail(x.report(undefined,{requestId:"again"}),"INVALID_STATE");
      x.learner(); await fail(x.enter(),"INVALID_STATE");
      const s=await x.view();
      assert.equal(s.state,"ended_for_absence");
      assert.equal(s.reviewEligibility.canReview,false);
      assert.equal(s.myAppeals.length,0);
      await fail(x.api.appeal.getAppealDetail(appeal.id),"FORBIDDEN");
    }
    assert.deepEqual(x.db.scores,x.store.snapshot().scores);
    x.check();
  }
});

test("E5 appeal reason, failed images, deadline, private result and lost reply",async()=>{
  const x=setup();x.clock(-600);
  await fail(x.report("invalid"),"VALIDATION_ERROR");
  await fail(x.report("gps_error",{description:"  "}),"VALIDATION_ERROR");
  await fail(x.report("gps_error",{sessionId:"wrong"}),"NOT_FOUND");
  await fail(x.report("gps_error",{images:[photos[0],{...photos[1],localUri:"https://invalid"}]}),"VALIDATION_ERROR");
  assert.deepEqual(x.store.snapshot(),x.db);
  x.clock(85799);
  const submit=()=>x.report("gps_error",{status:"approved"});
  const committed=await ok(submit());
  assert.equal((await x.view()).myAppeals[0].status,"pending");
  assert.deepEqual(await ok(submit()),committed);
  assert.equal(x.store.snapshot().appeals.length,x.db.appeals.length+1);
  assert.equal(committed.appeal.description,"Nhờ kiểm tra");
  await fail(x.report("gps_error",{requestId:"dup"}),"INVALID_STATE");
  for(const t of [85800,85801]){x.clock(t);await fail(x.report("missed_check_in"),"INVALID_STATE");}
  assert.deepEqual(x.store.snapshot().scores,x.db.scores);
  x.check();
});

test("E6 review identity, pending and decided cases, unchanged public rating",async()=>{
  const x=setup();
  for(const a of x.db.appeals.filter(a=>a.reason==="incorrect_review"||a.reason==="learner_absent")){
    x.store.setSession(a.reporterId,"tutor");
    const s=await ok(x.api.session.getSessionDetail(a.sessionId,"tutor"));
    assert.equal(s.myAppeals.find(row=>row.id===a.id).status,a.status);
    if(a.reviewId)assert.equal(s.review.canAppeal,false);
  }
  const r=x.db.reviews[0],t=x.db.tutors.find(t=>t.id===r.tutorId);
  const submit=extra=>x.report("incorrect_review",{sessionId:r.sessionId,reviewId:r.id,...extra});
  x.store.setSession(x.db.tutors.find(v=>v.id!==t.id).userId,"tutor");
  await fail(submit(),"FORBIDDEN");
  x.store.setSession(t.userId,"tutor");
  const detail=()=>ok(x.api.session.getSessionDetail(r.sessionId,"tutor"));
  const publicData=()=>ok(x.api.discovery.getTutorDetail(t.id));
  const before=await publicData();
  await fail(submit({reviewId:x.db.reviews[1].id}),"VALIDATION_ERROR");
  await fail(submit({reviewId:"unknown"}),"NOT_FOUND");
  assert.deepEqual((await detail()).review,{...r,canAppeal:true});
  const {appeal}=await ok(submit());
  assert.equal(appeal.reviewId,r.id);
  assert.equal(appeal.reason,"incorrect_review");
  const s=await detail();
  assert.equal(s.myAppeals.find(a=>a.reviewId===r.id).status,"pending");
  assert.deepEqual(s.review,{...r,canAppeal:false});
  await fail(submit({requestId:"again"}),"INVALID_STATE");
  assert.deepEqual(await publicData(),before);
  assert.doesNotMatch(JSON.stringify(before),/localUri|evidence|reputation/i);
  assert.deepEqual(x.store.snapshot().reviews,x.db.reviews);
  assert.deepEqual(x.store.snapshot().scores,x.db.scores);
  x.check();
});

test("E7 delayed mutations cannot cross account, mode or logout",async()=>{
  for(const change of [x=>x.learner(),x=>x.store.setMode("learner"),x=>x.store.setSession(null)]){
    const x=setup();x.clock(-500);x.store.config.delay=5;
    const pending=x.report("gps_error"); change(x);
    await fail(pending,"UNAUTHORIZED");
    assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
  }
});

test("E8 camera, library, cancellation, counts and unreadable assets",async()=>{
  const file=require.resolve("../src/shared/hooks/usePhotoPicker.ts");
  const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  let grant=false, result={canceled:true}, accessible=true;
  const permission=async()=>({granted:grant,canAskAgain:false});
  const deps={react:{useState:()=>[undefined,()=>{}],useRef:current=>({current})},
    "expo-image-picker":{requestCameraPermissionsAsync:permission,requestMediaLibraryPermissionsAsync:permission,
      launchCameraAsync:async()=>result,launchImageLibraryAsync:async()=>result},
    "react-native":{Platform:{OS:"ios"},Image:{getSize:async()=>{if(!accessible)throw Error();return {width:12,height:14}}}}};
  const hooks={};new Function("require","exports",js)(k=>deps[k],hooks);
  const {pick}=hooks.usePhotoPicker();
  for(const source of ["camera","library"])assert.equal(await pick(source,5),undefined);
  grant=true;assert.equal(await pick("library",5),undefined);
  result={assets:[{uri:photos[0].localUri}]};
  const one=await pick("camera",5);assert.equal(one.length,1);
  result={assets:photos.slice(1).map(p=>({uri:p.localUri}))};
  const five=appendPhotos(one,await pick("library",4));
  assert.equal(five.length,5);assert.throws(()=>appendPhotos(five,one));
  assert.equal(removePhoto(five,0).length,4);
  accessible=false;assert.equal(await hooks.canReadPhotos(five),false);
});

test("E9 zero score restricts discovery and acceptance, late response uses current month", async()=>{
  for(const nextMonth of [false,true]){
    const x=setup(); x.clock(-60);
    await ok(x.store.run("session.getSessionDetail",c=>{
      c.db.scores.tutors.find(t=>t.userId===x.owner).score=0.5;
      return true;
    }));
    const {cancellation}=await ok(x.cancel({reason:"Bận"}));
    x.learner();
    if(nextMonth)x.store.setTime("2027-01-01T00:00:01+07:00");
    await ok(x.api.session.respondToCancellation({requestId:"choice",response:"not_forgiven",cancellationId:cancellation.id}));
    const current=x.store.snapshot();
    assert.equal(current.reputationEvents.at(-1).month,nextMonth?"2027-01":"2026-12");
    if(!nextMonth)await fail(x.api.discovery.getTutorDetail(x.b.tutorId),"FORBIDDEN");
    x.tutor();
    const score=await ok(x.api.reputation.getMyReputation("tutor"));
    assert.equal(score.score,nextMonth?4:0);
    const page=await ok(x.api.booking.getIncomingRequests());
    assert.equal(page.restricted,!nextMonth);
    if(!nextMonth)assert(page.items.every(item=>!item.canAccept));
    assert.equal((await x.view()).state,"cancelled");
    assert.deepEqual(current.sessions.filter(s=>s.id!==x.sessionId),x.db.sessions.filter(s=>s.id!==x.sessionId));
  }
});

test("E10 concurrent cancellations and review changed during draft",async()=>{
  const x=setup();x.clock(-3600);x.store.config.delay=5;
  const stale=x.cancel({reason:"Bận"});
  x.learner();
  const fresh=x.cancel({expectedMode:"learner",reason:"Bận"});
  await fail(stale,"UNAUTHORIZED");await ok(fresh);
  assert.equal(x.store.snapshot().cancellations.length,x.db.cancellations.length+1);
  x.tutor();assert((await x.view()).cancellation.canRespond);
  const r=x.db.reviews[0];
  x.store.setSession(x.db.tutors.find(t=>t.id===r.tutorId).userId,"tutor");
  const draft=await ok(x.api.session.getSessionDetail(r.sessionId,"tutor"));
  assert(draft.review.canAppeal);
  await ok(x.store.run("review.getReview",c=>{
    const row=c.db.reviews.find(v=>v.id===r.id);
    row.version=String(Number(row.version)+1);
    return true;
  }));
  await fail(x.report("incorrect_review",{sessionId:r.sessionId,reviewId:r.id,expectedReviewVersion:draft.review.version}),"INVALID_STATE");
  assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
});

test("E11 lost reply refreshes the actual hook without false success or duplicate",async()=>{
  const x=setup();x.clock(-600);
  const file=require.resolve("../src/features/session/hooks/useLessonMutation.ts");
  const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  let reads=0, toasts=0, writes=0, done=0;
  const deps={
    react:{useState:()=>[undefined,()=>{}],useRef:current=>({current}),useCallback:fn=>fn},
    "expo-router":{useFocusEffect:fn=>fn()},
    "react-native":{Keyboard:{dismiss(){}}},
    "@/shared/components":{useToast:()=>({showToast:()=>toasts++})},
  };
  const hooks={};
  new Function("require","exports",js)(k=>deps[k],hooks);
  let latest;
  const {send}=hooks.useLessonMutation(async()=>{reads++;latest=await x.view();});
  const ids=[];
  const operation=async requestId=>{
    ids.push(requestId);
    const response=await x.report("gps_error",{requestId});
    if(++writes===1)throw Error("connection lost");
    return response;
  };
  const press=()=>send("same draft",operation,"ok",()=>done++);
  await Promise.all([press(),press()]);
  assert.equal(writes,1);
  assert.equal(reads,1);
  assert.equal(latest.myAppeals[0].status,"pending");
  assert.equal(toasts+done,0);
  await press();
  assert.equal(ids[0],ids[1]);
  assert.equal(done,1);
  assert.equal(x.store.snapshot().appeals.length,x.db.appeals.length+1);
});
