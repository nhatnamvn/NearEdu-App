const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"), fs = require("fs");
require.extensions[".ts"] = (mod,path) => mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"),
  {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {appendPhotos,removePhoto}=require("../src/services/evidence");
async function ok(call) {
  const r=await call;
  assert.equal(r.ok,true,JSON.stringify(r.error));
  return r.data;
}
async function fail(call,code) { assert.equal((await call).error?.code,code); }
const images=Array.from({length:5},(_,i)=>({localUri:"file:///fixture-"+i+".png",source:"library"}));
function setup(){
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime:"2026-12-21T09:00:00+07:00"});
  const api=createMockServices(store),db=store.snapshot(),b=db.bookings[0],id="session-001";
  const base={sessionId:id,requestId:"op"};
  const tutor=()=>store.setSession("user-002","tutor"), learner=()=>store.setSession("user-001");
  const time=sec=>store.setTime(new Date(Date.parse(b.startAt)+1000*sec));
  const view=()=>ok(api.session.getSessionDetail(id));
  const cancel=(extra={})=>api.session.cancelSession({...base,...extra});
  const enter=()=>api.attendance.checkIn({...base,position:b.meetingPlace.point});
  const leave=()=>api.attendance.checkOut({...base,position:b.meetingPlace.point});
  const appeal=(reason="tutor_absent",extra={})=>api.appeal.createAppeal({...base,requestId:reason,reason,
    description:"  Cần kiểm tra buổi học  ",images,...extra});
  const review=(stars,extra={})=>api.review.createReview({...base,stars,...extra});
  const schedule=async schedule=>ok(api.booking.getMyBookings({schedule}));
  const verify=()=>assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
  return {api,db,b,id,store,tutor,learner,time,view,cancel,enter,leave,appeal,review,schedule,verify};
}

test("G1 TC01–05,11–15,66–67,70 · boundaries, stale confirmation, availability and history",async()=>{
  for(const sec of [-18001,-18000,-17999]){
    const x=setup(); x.time(-18000);
    const current=await x.view();
    const free=async()=>(await ok(x.api.availability.getAvailableDate({tutorId:x.b.tutorId,date:"2026-12-22"})))
      .some(s=>s.startAt<=x.b.startAt && s.endAt>=x.b.endAt);
    assert.equal(await free(),false);
    const before=await x.schedule("upcoming");
    x.time(sec);
    const late=sec>-18000;
    if(late){
      await fail(x.cancel({reason:"cũ",expectedLate:current.lateCancellation}),"INVALID_STATE");
      await fail(x.cancel(),"VALIDATION_ERROR");
      await fail(x.cancel({reason:"   "}),"VALIDATION_ERROR");
      assert.equal((await x.view()).lateCancellation,true);
    }
    const s=await ok(x.cancel({expectedLate:late,reason:late?"  Bận  ":undefined}));
    assert.equal(s.state,"cancelled");
    assert.equal(s.canCancel||s.canCheckIn||s.canCheckOut||s.reviewEligibility.canReview,false);
    assert.equal(s.cancellation.reason,late?"Bận":undefined);
    assert.equal(s.cancellation.late,late);
    assert.equal(await free(),true);
    const after=await x.schedule("history");
    assert.equal(after.counts.upcoming,before.counts.upcoming-1);
    assert.equal(after.items.find(r=>r.session?.id===x.id).quotedVnd,x.b.quotedVnd);
    const d=x.store.snapshot();
    assert.deepEqual(d.bookings,x.db.bookings);
    assert.deepEqual(d.scores,x.db.scores);
    assert.deepEqual(Object.keys(d),Object.keys(x.db));
    x.verify();
  }
});

test("G2 TC06–10,56,59–60 · invalid targets, mode, self and state",async()=>{
  const x=setup();
  x.store.setSession("user-003");
  await fail(x.cancel(),"FORBIDDEN");await fail(x.review(5),"FORBIDDEN");
  x.store.setSession("user-001","tutor");await fail(x.cancel(),"FORBIDDEN");
  x.learner();
  await fail(x.cancel({sessionId:"session-031"}),"INVALID_STATE");
  await fail(x.cancel({sessionId:x.db.bookings.find(b=>b.status==="pending").id}),"NOT_FOUND");
  await ok(x.cancel());
  await fail(x.cancel({requestId:"other"}),"INVALID_STATE");
  await fail(x.review(2),"INVALID_STATE");
  const y=setup();
  await ok(y.store.run("session.getSessionDetail",c=>{
    const b=c.db.bookings.find(b=>b.id===c.db.sessions.find(s=>s.id==="session-031").bookingId);
    b.tutorId="tutor-001";return true;
  }));
  await fail(y.review(5,{sessionId:"session-031"}),"FORBIDDEN");
  y.time(0);await fail(y.cancel({reason:"Bận"}),"INVALID_STATE");
});

test("G3 TC16–25 · independent private scores, decision ledger, floor and duplicate",async()=>{
  for(const mode of ["learner","tutor"]) for(const response of ["forgiven","not_forgiven"]){
    const x=setup();x.time(-60);
    const actor=mode==="learner"?"user-001":"user-002";
    const floor=mode==="tutor" && response==="not_forgiven";
    if(floor)await ok(x.store.run("session.getSessionDetail",c=>{c.db.scores.tutors[1].score=0.5;return true;}));
    const before=x.store.snapshot();
    if(mode==="tutor")x.tutor();
    const s=await ok(x.cancel({reason:"Sức khỏe"}));
    const decide=(requestId="r")=>x.api.session.respondToCancellation({requestId,response,cancellationId:s.cancellation.id});
    await fail(decide(),"FORBIDDEN");
    assert.deepEqual(before.scores,x.store.snapshot().scores);
    x.store.setSession("user-003");await fail(decide(),"FORBIDDEN");
    (mode==="learner"?x.tutor:x.learner)();
    assert.equal((await x.view()).cancellation.canRespond,true);
    await ok(decide());await ok(decide());await fail(decide("again"),"INVALID_STATE");
    const after=x.store.snapshot(),e=after.reputationEvents.at(-1);
    assert.equal(after.reputationEvents.length,before.reputationEvents.length+1);
    assert.equal(e.subjectUserId,actor);assert.equal(e.mode,mode);assert.equal(e.sessionId,x.id);
    const expected=before.scores,score=expected[mode+"s"].find(s=>s.userId===actor);
    score.score=Math.max(0,score.score-(response==="forgiven"?0.5:1));
    if(floor)Object.assign(score,{status:"restricted",canAccept:false});
    assert.deepEqual(after.scores,expected);
    x.learner();
    if(!floor)assert.doesNotMatch(JSON.stringify(await ok(x.api.discovery.getTutorDetail("tutor-002"))),/Reputation|"score"/);
    x.verify();
  }
});

test("G4 TC26–37,57 · wait from later arrival, simultaneous tutor, evidence and closure",async()=>{
  for(const race of [true,false]){
    const x=setup(); x.time(0);
    await fail(x.appeal(),"INVALID_STATE");
    x.time(60);await ok(x.enter());
    for(const t of [658,659]){x.time(t);await fail(x.appeal(),"TOO_EARLY");}
    x.time(660);assert.equal((await x.view()).canReportAbsence,true);
    await fail(x.appeal(undefined,{images:[]}),"VALIDATION_ERROR");
    if(race){
      x.tutor();await ok(x.enter());x.learner();
      await fail(x.appeal(),"INVALID_STATE");
      assert.equal((await x.view()).state,"in_progress");
      assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
    }else{
      const {appeal,session}=await ok(x.appeal());
      assert.equal(session.state,"ended_for_absence");
      assert.equal(appeal.reportedUserId,"user-002");assert.equal(appeal.status,"pending");
      await fail(x.appeal(undefined,{requestId:"again"}),"INVALID_STATE");
      await fail(x.review(4),"INVALID_STATE");
      assert.equal((await x.schedule("history")).items[0].session.id,x.id);
    }
    assert.deepEqual(x.db.scores,x.store.snapshot().scores);x.verify();
  }
});

test("G5 TC38–50 · reason-specific opening, deadline, private photos and ownership",async()=>{
  const x=setup(); x.time(-600);
  const s=await x.view(); assert.ok(s.canAppeal);
  assert.equal(Date.parse(s.submitDeadlineAt)-Date.parse(s.serverNow),86400000);
  x.store.setSession("user-003");await fail(x.appeal("gps_error"),"FORBIDDEN");
  x.store.setSession("user-001","tutor");await fail(x.appeal("gps_error"),"FORBIDDEN");
  x.learner();
  await fail(x.appeal("invalid"),"VALIDATION_ERROR");
  await fail(x.appeal("gps_error",{description:"   "}),"VALIDATION_ERROR");
  await fail(x.appeal("gps_error",{images:[...images,images[0]]}),"VALIDATION_ERROR");
  await fail(x.appeal("gps_error",{images:[{source:"camera",localUri:"data:image/png;base64,FAKE"}]}),"VALIDATION_ERROR");
  assert.equal(removePhoto(appendPhotos([],images),2).length,4);
  assert.throws(()=>appendPhotos(images,[images[0]]));
  x.time(85800-1);
  const {appeal}=await ok(x.appeal("missed_check_in"));
  assert.equal(appeal.status,"pending");assert.equal(appeal.description,"Cần kiểm tra buổi học");
  assert.equal(appeal.evidence.length,5);assert.ok(appeal.evidence.every(e=>e.localUri&&!e.authorizedUri));
  await fail(x.appeal("missed_check_in",{requestId:"again"}),"INVALID_STATE");
  for(const t of [85800,85801]){
    x.time(t);assert.equal((await x.view()).canAppeal,false);
    await fail(x.appeal("gps_error"),"INVALID_STATE");
  }
  assert.deepEqual(x.db.scores,x.store.snapshot().scores);
  x.tutor();await fail(x.api.appeal.getAppealDetail(appeal.id),"FORBIDDEN");
  x.verify();
});

test("G6 TC51–55,58,61–65,68–69 · global completion only, rating, lists and public tutor",async()=>{
  for(const stars of [1,5]){
    const x=setup();x.time(3600);
    await fail(x.review(5),"INVALID_STATE");
    await ok(x.enter());await ok(x.leave());
    assert.equal((await x.view()).reviewEligibility.canReview,true);
    x.tutor();await ok(x.enter());await ok(x.leave());x.learner();
    for(const n of [0,-1,6,2.5])await fail(x.review(n),"VALIDATION_ERROR");
    const get=()=>ok(x.api.discovery.getTutorDetail(x.b.tutorId));
    const before=await get();
    const {review}=await ok(x.review(stars,{comment:"  Tốt  ",tutorId:"tutor-006"}));
    assert.equal(review.tutorId,x.b.tutorId);assert.equal(review.comment,"Tốt");
    assert.equal((await ok(x.api.review.getReview(review.id))).stars,stars);
    await fail(x.review(4,{requestId:"dup"}),"ALREADY_REVIEWED");
    const rows=(await ok(x.api.review.listTutorReviews(x.b.tutorId))).items;
    const p=await get();
    assert.equal(rows.filter(r=>r.id===review.id).length,1);
    assert.equal(p.ratingCount,before.ratingCount+1);
    assert.equal(p.ratingAverage,rows.reduce((n,r)=>n+r.stars,0)/rows.length);
    const search=await ok(x.api.discovery.searchTutors({center:x.store.developmentAreas[1].approximatePoint,
      radiusM:10000,verifiedOnly:false,subjectIds:[],sort:"rating"}));
    const match=search.items.find(t=>t.tutorId===x.b.tutorId);
    assert.equal(match.ratingAverage,p.ratingAverage);assert.equal(match.ratingCount,p.ratingCount);
    assert.equal((await x.view()).reviewEligibility.canReview,false);
    assert.deepEqual(x.db.scores,x.store.snapshot().scores);x.verify();
  }
});

test("G7 TC71–75 · same store, failed writes, duplicate requests, stale screen and account switch",async()=>{
  const x=setup(); x.store.config.delay=5;
  x.store.config.offline=true;await fail(x.cancel(),"OFFLINE");x.store.config.offline=false;
  const stale=x.cancel();x.tutor();await fail(stale,"UNAUTHORIZED");x.learner();
  await fail(x.cancel({expectedVersion:"999"}),"INVALID_STATE");
  assert.deepEqual(x.store.snapshot(),x.db);
  const [a,b,c]=await Promise.all([x.cancel(),x.cancel(),x.cancel({requestId:"two"})]);
  assert.ok(a.ok);assert.deepEqual(a,b);assert.equal(c.error.code,"INVALID_STATE");
  assert.equal(x.store.snapshot().cancellations.length,x.db.cancellations.length+1);
  assert.equal((await x.view()).state,"cancelled");
  assert.equal((await x.schedule("history")).items[0].session.id,x.id);
  x.verify();
});

test("G8 · checkout appeal window, stale reporter, retry and rejection while submitting",async()=>{
  const x=setup();
  x.time(0);
  await ok(x.enter());
  await fail(x.cancel({reason:"Muộn"}),"INVALID_STATE");
  x.time(3599);
  await fail(x.appeal("missed_check_out"),"TOO_EARLY");
  x.time(3600);
  const eligible=await x.view();
  assert.equal(Date.parse(eligible.submitDeadlineAt)-Date.parse(x.b.endAt),86400000);
  assert.deepEqual(eligible.appealReasons,["missed_check_out","gps_error"]);
  const technical=()=>x.appeal("missed_check_out",{expectedReporterId:x.b.learnerId,images:[]});
  x.tutor();
  await fail(technical(),"FORBIDDEN");
  x.learner();
  x.store.config.networkError=true;
  await fail(technical(),"NETWORK_ERROR");
  x.store.config.networkError=false;
  assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
  const saved=await ok(technical());
  assert.deepEqual(await ok(technical()),saved);
  assert.equal(saved.appeal.submitDeadlineAt,eligible.submitDeadlineAt);
  assert.equal((await x.view()).myAppeals.length,1);
  x.time(3600+86400);
  await fail(x.appeal("gps_error"),"INVALID_STATE");
  x.verify();
});

test("G9 · learner floor, two competing responses, no repeated deduction, independent month",async()=>{
  const x=setup();x.time(-120);
  await ok(x.store.run("session.getSessionDetail",c=>{c.db.scores.learners[0].score=0.5;return true;}));
  const row=(await ok(x.cancel({reason:"Việc gia đình"}))).cancellation;
  x.tutor();
  const respond=(response)=>x.api.session.respondToCancellation({cancellationId:row.id,
    expectedVersion:row.version,requestId:response,response});
  const results=await Promise.all([respond("forgiven"),respond("not_forgiven")]);
  assert.equal(results.filter(r=>r.ok).length,1);
  const db=x.store.snapshot();
  assert.equal(db.scores.learners[0].score,0);
  assert.equal(db.scores.learners[0].canBook,false);
  assert.equal(db.reputationEvents.filter(e=>e.sourceId===row.id).length,1);
  assert.deepEqual(db.scores.tutors,x.db.scores.tutors);
  x.learner();
  assert.equal((await ok(x.api.discovery.getTutorDetail("tutor-002"))).canBook,false);
  x.store.setTime("2027-01-01T00:00:00+07:00");
  assert.equal((await ok(x.api.reputation.getMyReputation("learner"))).score,5);
  assert.equal(x.store.snapshot().reputationEvents.length,db.reputationEvents.length);
  x.verify();
});

test("G10 · concurrent reviews with optional comment, photo validation and review eligibility",async()=>{
  const x=setup();
  const submit=requestId=>x.review(3,{sessionId:"session-031",requestId,comment:"   "});
  x.store.config.delay=4;
  const results=await Promise.all([submit("a"),submit("a"),submit("b")]);
  assert.deepEqual(results[0],results[1]);
  assert.equal(results[2].error.code,"ALREADY_REVIEWED");
  assert.equal(results[0].data.review.comment,undefined);
  assert.equal(x.store.snapshot().reviews.length,x.db.reviews.length+1);
  assert.equal((await ok(x.api.review.getReviewEligibility("session-031"))).isReviewed,true);
  x.time(1200);
  for(const localUri of ["","file:///sample.mp4","https://invalid.test/upload","file:///sample.pdf"]){
    await fail(x.appeal("gps_error",{images:[{localUri,source:"library"}]}),"VALIDATION_ERROR");
  }
  await fail(x.appeal("gps_error",{images:[images[0],images[0]]}),"VALIDATION_ERROR");
  assert.deepEqual(x.store.snapshot().appeals,x.db.appeals);
  x.verify();
});
