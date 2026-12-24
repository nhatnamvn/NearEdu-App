const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"), fs = require("fs");
require.extensions[".ts"] = (mod,path) => mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText,path);

const {createMockStore, createMockServices} = require("../src/services/mock");
const {validateMockStore} = require("../src/mocks/validation/validateMockStore");
const {runOnce} = require("../src/features/auth/utils/runOnce");
const {shift} = require("../src/mocks/utils/mockClock");
const clock = "2026-12-21T09:00:00+07:00";
const monday = shift(clock,14*1440);
const ok = async promise => {
  const r = await promise;
  assert.equal(r.ok,true,r.error?.code);
  return r.data;
};
const fails = async (promise,code) => assert.equal((await promise).error?.code,code);
const user = n => "user-"+String(n).padStart(3,"0");

async function fixture() {
  const store = createMockStore({delay:0,referenceTime:clock});
  const api = createMockServices(store);
  const db = store.snapshot();
  const act = (id=1,mode="tutor") => store.setSession(user(id),mode);
  let n=0;
  const next=()=> "req-"+ ++n;
  for(const id of [1,2,3]) {
    act(id);
    await ok(api.availability.saveWeekly({requestId:next(),slots:[{weekday:1,startMinute:360,endMinute:960}]}));
  }
  act();
  const list = p => ok(api.booking.getIncomingRequests(p));
  const send = (learner=2,teacher=1,offset=0,durationMinutes=90) => {
    act(learner,"learner");
    const t=db.tutors[teacher-1];
    return api.booking.createBooking({requestId:next(),tutorId:t.id,subjectId:t.subjectIds[0],durationMinutes,
      startAt:shift(monday,offset),meetingPlace:{point:db.center,label:"Thư viện",directionsNote:"Cổng sau"},note:"Ôn thi"});
  };
  const action = (b,requestId=next()) => ({requestId,bookingId:b.id,expectedVersion:b.version});
  const accept = (b,id) => api.booking.acceptBooking(action(b,id));
  const reject = (b,reason="  Bận việc  ") => api.booking.rejectBooking({...action(b),reason});
  const toggle = (page,accepting,id=next()) => api.profile.saveTutorProfile({requestId:id,tutorId:page.tutorId,
    expectedVersion:page.profileVersion,accepting});
  const verify = () => assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
  const schedule = async schedule => (await ok(api.booking.getMyBookings({schedule}))).items;
  return {api,db,act,store,list,send,action,accept,reject,toggle,verify,schedule};
}

test("B1 TC01–09,27,79 · owner, eligibility and verification",async()=>{
  const x=await fixture(),page=await x.list(),b=page.items[0];
  assert.ok(page.items.length && page.items.every(r=>r.tutorId===page.tutorId && r.learnerId!==page.ownerId));
  assert.doesNotMatch(JSON.stringify(page),/email|phone|learnerReputation|documents|accessToken|password|student_card/);
  assert.equal((await ok(x.api.verification.getLatest())).status,"approved");
  x.act(1,"learner");
  await fails(x.api.booking.getIncomingRequests(),"FORBIDDEN");
  await fails(x.accept(b),"FORBIDDEN");
  await fails(x.reject(b),"FORBIDDEN");
  await fails(x.toggle(page,false),"FORBIDDEN");
  x.act(2);
  assert.ok(!(await x.list()).items.some(r=>r.id===b.id));
  await fails(x.accept(b),"FORBIDDEN");
  await fails(x.reject(b),"FORBIDDEN");
  await fails(x.toggle(page,false),"FORBIDDEN");
  x.act(25);
  await fails(x.api.booking.getIncomingRequests(),"FORBIDDEN");
  x.act(15);
  assert.equal((await ok(x.api.verification.getLatest())).status,"pending");
  await ok(x.accept((await x.list()).items[0]));
  x.act(24);
  const restricted=await x.list();
  assert.equal(restricted.restricted,true);
  await fails(x.toggle(restricted,true),"REPUTATION_BLOCKED");
  x.verify();
  x.act();
  await ok(x.store.run("profile.getTutorProfile",c=>{c.db.bookings.find(r=>r.id===b.id).learnerId=c.userId;}));
  assert.ok(!(await x.list()).items.some(r=>r.id===b.id));
  await fails(x.accept(b),"FORBIDDEN");
  await fails(x.reject(b),"FORBIDDEN");
  await ok(x.store.run("profile.getTutorProfile",c=>{delete c.db.tutors[0].activatedAt;}));
  await fails(x.api.booking.getIncomingRequests(),"INVALID_STATE");
  await fails(x.toggle(page,true),"INVALID_STATE");
  x.store.setSession(null);
  await fails(x.api.booking.getIncomingRequests(),"UNAUTHORIZED");
});

test("B2 TC10–18,78 · controlled switch and paused requests",async()=>{
  const x=await fixture(),p=await x.list(),before=x.store.snapshot(),b=p.items[0];
  x.store.config.offline=true;
  await fails(x.toggle(p,false),"OFFLINE");
  assert.deepEqual(x.store.snapshot(),before);
  x.store.config.offline=false;
  let calls=0;
  const lock={current:false};
  const press=()=>runOnce(lock,async()=>{ calls++; await ok(x.toggle(p,false)); });
  await Promise.all([press(),press()]);
  assert.equal(calls,1);
  const paused=await x.list();
  assert.equal(paused.accepting,false);
  assert.equal(paused.counts.pending,p.counts.pending);
  assert.ok(paused.items.every(r=>r.canReject && !r.canAccept));
  await fails(x.toggle(p,true),"INVALID_STATE");
  await fails(x.accept(b),"INVALID_STATE");
  for(const k of ["weekly","bookings","sessions","attendance","scores","reputationEvents"])assert.deepEqual(x.store.snapshot()[k],before[k]);
  const visible=async()=> (await ok(x.api.discovery.searchTutors({center:x.db.locations[1].approximatePoint,
    radiusM:10000,subjectIds:[]}))).items.some(r=>r.tutorId===p.tutorId);
  await fails(x.send(),"INVALID_STATE");
  assert.equal(await visible(),false);
  x.act();
  await ok(x.reject(b));
  await ok(x.toggle(paused,true));
  assert.equal((await x.list()).accepting,true);
  await ok(x.send());
  assert.equal(await visible(),true);
  x.verify();
});

test("B3 TC19–27,71 · all pages, totals, tie-break and snapshots",async()=>{
  const x=await fixture(),base=await x.list();
  for(const id of [2,3,4])await ok(x.send(id));
  x.act();
  const got=[];
  let cursor;
  do {
    const p=await x.list({cursor,limit:2});
    assert.equal(p.counts.pending,base.counts.pending+3);
    got.push(...p.items);
    cursor=p.nextCursor;
  }while(cursor);
  const db=x.store.snapshot();
  const mine=db.bookings.filter(b=>b.tutorId===base.tutorId);
  const rows=mine.filter(b=>b.status==="pending").sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
  assert.deepEqual(got.map(r=>r.id),rows.map(b=>b.id));
  assert.equal(got.length,new Set(got.map(r=>r.id)).size);
  assert.equal(base.counts.taught,db.sessions.filter(s=>s.state==="completed" && !s.absentMode &&
    mine.some(b=>b.id===s.bookingId)).length);
  for(const row of got){
    const b=rows.find(b=>b.id===row.id);
    assert.equal(row.quotedVnd,b.quotedVnd);
    assert.equal(row.rateSnapshotVnd,b.rateSnapshotVnd);
    assert.equal(row.learner.displayName,db.accounts.find(a=>a.id===b.learnerId).fullName);
    assert.equal(row.subjectName,db.subjects.find(s=>s.id===b.subjectId).name);
  }
});

test("B4 TC28–41,44–45,66,71–73,76–78,80 · accept, lost reply, both calendars",async()=>{
  const x=await fixture(),b=await ok(x.send());
  assert.ok((await x.schedule("pending")).some(r=>r.id===b.id && !r.session));
  x.act();
  const p=await x.list(),t=x.db.tutors[0];
  await ok(x.api.profile.saveTutorProfile({...t,requestId:"new-rate",hourlyRateVnd:200000}));
  const before=x.store.snapshot();
  const [a,retry]=await Promise.all([ok(x.accept(b,"same")),ok(x.accept(b,"same"))]);
  assert.deepEqual(retry,a);
  assert.equal(a.booking.status,"accepted");
  assert.equal(a.session.state,"confirmed");
  assert.equal(a.session.bookingId,b.id);
  const after=x.store.snapshot();
  assert.equal(after.sessions.length,before.sessions.length+1);
  assert.equal(after.sessions.filter(s=>s.bookingId===b.id).length,1);
  const records=after.attendance.filter(v=>v.sessionId===a.session.id);
  assert.deepEqual(records.map(v=>v.userId).sort(),[user(1),user(2)]);
  assert.ok(records.every(v=>v.status==="not_checked_in" && !v.checkedInAt && !v.checkedOutAt));
  for(const key of ["reviews","scores","reputationEvents"])assert.deepEqual(after[key],before[key]);
  assert.doesNotMatch(JSON.stringify(a),/transaction|payment|wallet/);
  assert.equal((await x.list()).counts.pending,p.counts.pending-1);
  assert.equal((await x.list()).counts.taught,p.counts.taught);
  await fails(x.accept(b),"INVALID_STATE");
  await fails(x.reject(b),"INVALID_STATE");
  assert.deepEqual(await ok(x.accept(b,"same")),a);
  assert.deepEqual(x.store.snapshot(),after);
  const sessions=await ok(x.api.session.getMySessions({mode:"tutor",group:"upcoming"}));
  assert.ok(sessions.items.some(s=>s.id===a.session.id));
  x.act(2,"learner");
  assert.ok(!(await x.schedule("pending")).some(r=>r.id===b.id));
  assert.ok((await x.schedule("upcoming")).some(r=>r.session?.id===a.session.id));
  const detail=await ok(x.api.session.getSessionDetail(a.session.id));
  for(const k of ["learnerId","tutorId","subjectId","durationMinutes","startAt","endAt","meetingPlace","note","rateSnapshotVnd","quotedVnd"])
    assert.deepEqual(detail.booking[k],b[k]);
  const slots=await ok(x.api.availability.getAvailableDate({tutorId:t.id,date:"2027-01-04"}));
  assert.ok(slots.every(s=>s.endAt<=b.startAt || s.startAt>=b.endAt));
  x.verify();
});

test("B5 TC42–43,62–70,74–75 · withdrawal and rejection keep history and release time",async()=>{
  for(const withdraw of [false,true]){
    const x=await fixture(),b=await ok(x.send());
    x.act();
    const p=await x.list(),before=x.store.snapshot();
    await fails(x.reject(b,"  "),"VALIDATION_ERROR");
    if(withdraw) {
      x.act(2,"learner");
      await ok(x.api.booking.withdrawBooking(x.action(b)));
      x.act();
    } else await ok(x.reject(b));
    const after=await x.list();
    assert.equal(after.counts.pending,p.counts.pending-1);
    assert.ok(!after.items.some(r=>r.id===b.id));
    await fails(x.accept(b),"INVALID_STATE");
    await fails(x.reject(b),"INVALID_STATE");
    x.act(2,"learner");
    const row=(await x.schedule("history")).find(r=>r.id===b.id);
    assert.equal(row.status,withdraw?"withdrawn":"rejected");
    if(!withdraw)assert.equal(row.rejectionReason,"Bận việc");
    assert.ok(row.resolvedAt && !row.session);
    const db=x.store.snapshot();
    for(const k of ["sessions","scores","reputationEvents","attendance"])assert.deepEqual(db[k],before[k]);
    assert.equal(db.bookings.length,before.bookings.length);
    await ok(x.send());
    x.verify();
  }
});

test("B6 TC46,56,61 · changed or invalid data at decision time",async()=>{
  for(const [kind,code] of Object.entries({past:"INVALID_STATE",slots:"SLOT_CONFLICT",subject:"VALIDATION_ERROR",
    meeting:"VALIDATION_ERROR",quote:"VALIDATION_ERROR",duration:"VALIDATION_ERROR",end:"VALIDATION_ERROR",
    learner:"REPUTATION_BLOCKED",tutor:"REPUTATION_BLOCKED",duplicate:"INVALID_STATE"})){
    const x=await fixture(),b=await ok(x.send());
    x.act();
    assert.equal((await x.list()).items.find(v=>v.id===b.id).canAccept,true);
    if(kind==="past")x.store.setTime(b.startAt);
    else if(kind==="slots")await ok(x.api.availability.saveWeekly({requestId:"clear",slots:[]}));
    else await ok(x.store.run("profile.getTutorProfile",({db})=>{
      const r=db.bookings.find(v=>v.id===b.id);
      if(kind==="subject")db.tutors[0].subjectIds=[];
      if(kind==="meeting")r.meetingPlace.point.latitude=95;
      if(kind==="quote")r.quotedVnd++;
      if(kind==="duration")r.durationMinutes=59;
      if(kind==="end")r.endAt=shift(r.endAt,10);
      if(kind==="learner")db.scores.learners.find(v=>v.userId===user(2)).canBook=false;
      if(kind==="tutor")db.scores.tutors.find(v=>v.userId===user(1)).canAccept=false;
      if(kind==="duplicate")db.sessions.push({...db.sessions[0],bookingId:r.id});
    }));
    const snapshot=x.store.snapshot();
    assert.equal((await x.list()).items.find(v=>v.id===b.id).canAccept,false,kind);
    await fails(x.accept(b),code);
    assert.deepEqual(x.store.snapshot(),snapshot);
  }
});

test("B7 TC47–55,57–58,60 · conflicting sessions across four role combinations",async()=>{
  for(const [student,teacher,delta,duration,allowed] of [
    [3,1,0,90,false],[1,3,0,90,false],[2,3,0,90,false],[3,2,0,90,false],
    [3,1,-60,60,true],[3,1,90,60,true],[3,1,-30,60,false],[3,1,60,60,false],[3,1,-30,150,false],
  ]) {
    const x=await fixture(),b=await ok(x.send()),other=await ok(x.send(student,teacher,delta,duration));
    x.act(teacher);
    const {session}=await ok(x.accept(other));
    x.act();
    const card=(await x.list()).items.find(r=>r.id===b.id);
    assert.equal(card.canAccept,allowed);
    assert.ok(card.canReject);
    if(allowed)await ok(x.accept(b));
    else {
      assert.equal(card.blockedBy,"conflict");
      await fails(x.accept(b),"SLOT_CONFLICT");
      if(student===3 && teacher===1 && delta===0){
        await ok(x.api.session.cancelSession({sessionId:session.id,requestId:"cancel",reason:"Bận việc"}));
        await ok(x.accept(b));
      }
    }
    x.verify();
  }
});

test("B8 TC45,57–59,61,80 · concurrent decisions, rollback after partial write",async()=>{
  const x=await fixture(),a=await ok(x.send()),b=await ok(x.send(3,1,30));
  x.act();
  x.store.config.delay=2;
  const initial=x.store.snapshot();
  const results=await Promise.all([x.accept(a),x.accept(b)]);
  assert.equal(results.filter(v=>v.ok).length,1);
  assert.equal(results.find(v=>!v.ok).error.code,"SLOT_CONFLICT");
  assert.equal(x.store.snapshot().sessions.length,initial.sessions.length+1);
  const pending=(await x.list()).items.find(v=>[a.id,b.id].includes(v.id));
  assert.equal(pending.blockedBy,"conflict");
  x.verify();
  const y=await fixture(),c=await ok(y.send());
  y.act();
  // Fault in notification insertion, after the new session and attendance have been written to the copy.
  const {bookingHandlers}=require("../src/mocks/handlers/booking");
  const broken=bookingHandlers({run:(op,handler,input)=>y.store.run(op,ctx=>{
    Object.freeze(ctx.db.notifications);
    return handler(ctx);
  },input)});
  const before=y.store.snapshot();
  await fails(broken.acceptBooking(y.action(c,"retry")),"UNKNOWN_ERROR");
  assert.deepEqual(y.store.snapshot(),before);
  await ok(y.accept(c,"retry"));
  y.verify();
});

test("B9 TC17,19,23,25,46,70,79 · slow reads, offline, long names and response reconciliation",async()=>{
  const {requestGate}=require("../src/features/schedule/utils/schedule");
  const {afterDecision,blockMessage,requestError}=require("../src/features/tutor/utils/requests");
  const x=await fixture();
  const gate=requestGate(),old=gate.start();
  x.store.config.delay=5;
  const pending=x.api.booking.getIncomingRequests();
  x.act(2);
  const current=gate.start();
  await fails(pending,"UNAUTHORIZED");
  assert.ok(!old() && current());
  const empty=await x.list();
  assert.deepEqual(empty.items,[]);
  assert.equal(empty.counts.pending,0);
  const name="Nguyễn Thị Minh Anh ".repeat(8).trim();
  await ok(x.api.profile.updateAccount({fullName:name,requestId:"long"}));
  const b=await ok(x.send());
  x.act();
  const page=await x.list();
  const row=page.items.find(r=>r.id===b.id);
  assert.equal(row.learner.displayName,name);
  assert.ok(blockMessage(row,Date.parse(b.startAt)).includes("qua giờ"));
  const updated=afterDecision(page,row.id);
  assert.equal(afterDecision(updated,row.id),updated);
  assert.equal(updated.counts.pending,page.counts.pending-1);
  assert.equal(updated.counts.taught,page.counts.taught);
  const before=x.store.snapshot();
  x.store.config.offline=true;
  const unavailable=await x.api.booking.getIncomingRequests();
  assert.equal(unavailable.error.code,"OFFLINE");
  assert.match(requestError(unavailable.error),/ngoại tuyến/);
  await fails(x.accept(b),"OFFLINE");
  await fails(x.reject(b),"OFFLINE");
  assert.deepEqual(x.store.snapshot(),before);
  x.store.config.offline=false;
  assert.deepEqual(await x.list(),page);
  x.verify();
});
