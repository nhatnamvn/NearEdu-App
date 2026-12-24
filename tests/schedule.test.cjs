// node --test tests/schedule.test.cjs
const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
require.extensions[".ts"] = (mod,path) => mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText,path);

const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {shift}=require("../src/mocks/utils/mockClock");
const {actions,status,when,mergePage,requestGate,scheduleTab}=require("../src/features/schedule/utils/schedule");
const {suggestedSubject,validateDraft}=require("../src/features/booking/utils/booking");

const referenceTime="2026-12-21T14:00:00+07:00";
async function ok(call) {
  const r=await call;
  assert.equal(r.ok,true,JSON.stringify(r.error));
  return r.data;
}
async function fails(call,code) { assert.equal((await call).error?.code,code); }
function setup() {
  const store=createMockStore({startAsDemo:true,referenceTime,delay:0});
  const api=createMockServices(store), db=store.snapshot();
  const list=(schedule,params={})=>ok(api.booking.getMyBookings({schedule,...params}));
  const pending=()=>list("pending"), upcoming=()=>list("upcoming"), history=()=>list("history");
  const tutor=db.tutors.find(t=>t.id==="tutor-010");
  const create=()=>ok(api.booking.createBooking({requestId:"new",tutorId:tutor.id,subjectId:tutor.subjectIds[0],
    startAt:"2027-01-04T18:30:00+07:00",durationMinutes:150,
    meetingPlace:{point:db.bookings[0].meetingPlace.point,label:"Thư viện ".repeat(18).trim()},note:"Luyện tập"}));
  const withdraw=(b,requestId="withdraw")=>api.booking.withdrawBooking({bookingId:b.id,expectedVersion:b.version,requestId});
  async function resolve(b,accept=true) {
    store.setSession(tutor.userId,"tutor");
    const request={bookingId:b.id,requestId:"resolve",reason:"Trùng lịch"};
    const result=await ok(accept?api.booking.acceptBooking(request):api.booking.rejectBooking(request));
    store.resetSession();
    return result;
  }
  return {store,db,list,pending,upcoming,history,create,withdraw,resolve,tutor,...api};
}

test("E1 TC01–10 · one owner, one card per request including accepted sessions",async()=>{
  const x=setup();
  const p=await x.pending(),u=await x.upcoming(),h=await x.history();
  assert.deepEqual(p.counts,{pending:3,upcoming:4,history:12});
  const all=[...p.items,...u.items,...h.items],mine=x.db.bookings.filter(b=>b.learnerId==="user-001");
  assert.deepEqual(all.map(r=>r.id).sort(),mine.map(b=>b.id).sort());
  assert.ok(all.every(r=>r.learnerId==="user-001" && r.tutorId!=="tutor-001" && !("email" in r.tutor)));
  assert.ok(p.items.every(r=>actions(r).withdraw && !r.session && !actions(r).review));
  assert.ok(u.items.every(r=>r.status==="accepted" && r.session.myStatus==="upcoming"));
  for(const state of ["completed","cancelled","ended_for_absence"]) assert.ok(h.items.some(r=>r.session?.state===state));
  for(const state of ["rejected","withdrawn"]) assert.ok(h.items.some(r=>r.status===state && !r.session));
  for(const r of all) if(r.session?.appealStatus) assert.ok(x.db.appeals.some(a=>a.reporterId===p.learnerId && a.sessionId===r.session.id));
  const another=x.db.bookings.find(b=>b.learnerId!=="user-001");
  x.store.setSession(another.learnerId);
  const others=(await Promise.all([x.pending(),x.upcoming(),x.history()])).flatMap(p=>p.items);
  assert.ok(others.length && others.every(r=>r.learnerId===another.learnerId && !mine.some(b=>b.id===r.id)));
  x.store.setMode("tutor");
  await fails(x.booking.getMyBookings({schedule:"history"}),"FORBIDDEN");
  x.store.setSession(null);
  await fails(x.booking.getMyBookings({schedule:"pending"}),"UNAUTHORIZED");
});

test("E2 TC07,11–12,33 · clock, check-in window, learner checkout, no global close",async()=>{
  const x=setup(),r=(await x.upcoming()).items[0];
  assert.match(when(r,Date.parse(referenceTime)).day,/Ngày mai/);
  const first=async()=> (await x.upcoming()).items[0];
  x.store.setTime(shift(r.startAt,-11));
  assert.equal((await first()).session.canCheckIn,false);
  x.store.setTime(shift(r.startAt,-10));
  assert.equal((await first()).session.canCheckIn,true);
  assert.match(when(r,Date.parse(x.store.now())).day,/Hôm nay/);
  const payload={sessionId:r.session.id,position:r.meetingPlace.point};
  await ok(x.attendance.checkIn({...payload,requestId:"in"}));
  x.store.setTime(shift(r.endAt,45));
  const active=await first();
  assert.equal(active.id,r.id);
  assert.equal(active.session.myStatus,"in_progress");
  assert.equal(status(active,Date.parse(x.store.now())).label,"Chờ hoàn tất");
  await ok(x.attendance.checkOut({...payload,requestId:"out"}));
  assert.ok(!(await x.upcoming()).items.some(a=>a.id===r.id));
  const mine=(await x.history()).items.find(a=>a.id===r.id);
  assert.equal(mine.session.myStatus,"completed");
  assert.equal(mine.session.state,"in_progress");
  assert.equal(actions(mine).review,undefined);
  const teacher=x.db.tutors.find(t=>t.id===r.tutorId);
  x.store.setSession(teacher.userId,"tutor");
  assert.equal((await ok(x.session.getSessionDetail(r.session.id))).myStatus,"in_progress");
});

test("E3 TC13–19,32 · new request, location, quote, stale pending",async()=>{
  const x=setup(), before=await x.pending(),b=await x.create(), after=await x.pending();
  assert.equal(after.counts.pending,before.counts.pending+1);
  assert.equal(after.items[0].id,b.id);
  assert.equal(after.items[0].note,"Luyện tập");
  assert.deepEqual(after.items[0].meetingPlace,b.meetingPlace);
  assert.deepEqual(x.store.snapshot().sessions,x.db.sessions);
  x.store.setSession(x.tutor.userId,"tutor");
  await ok(x.profile.saveTutorProfile({...x.tutor,hourlyRateVnd:210000,requestId:"price"}));
  x.store.resetSession();
  x.store.setTime(shift(b.startAt,1));
  const r=(await x.pending()).items[0];
  assert.equal(r.quotedVnd,375000);
  assert.match(status(r,Date.parse(x.store.now())).hint,/qua giờ/);
  assert.ok(actions(r).withdraw);
});

test("E4 TC20–22,25–29,31 · ownership, mode, offline, idempotency and no other writes",async()=>{
  const x=setup(),b=await x.create(),before=x.store.snapshot();
  x.store.setSession("user-002");
  await fails(x.withdraw(b),"FORBIDDEN");
  x.store.setSession("user-001","tutor");
  await fails(x.withdraw(b),"FORBIDDEN");
  x.store.resetSession();
  x.store.config.offline=true;
  await fails(x.withdraw(b),"OFFLINE");
  x.store.config.offline=false;
  assert.deepEqual(x.store.snapshot(),before);
  const result=await ok(x.withdraw(b));
  assert.equal(result.status,"withdrawn");
  assert.deepEqual(await ok(x.withdraw(b)),result);
  await fails(x.withdraw(b,"another"),"INVALID_STATE");
  assert.equal((await x.pending()).counts.pending,3);
  assert.equal((await x.history()).items[0].id,b.id);
  const {notifications,bookings,...rest}=x.store.snapshot();
  const {notifications:old,bookings:prev,...original}=before;
  assert.equal(notifications.length,old.length+1);
  assert.equal(bookings.length,prev.length);
  assert.deepEqual(rest,{...original,serial:original.serial+1}); // notification ID
  assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
});

test("E5 TC05–06,23–24,30 · acceptance or rejection wins over stale withdrawal",async()=>{
  for(const accept of [true,false]) {
    const x=setup(),b=await x.create();
    await x.resolve(b,accept);
    const snapshot=x.store.snapshot();
    await fails(x.withdraw(b),"INVALID_STATE");
    assert.deepEqual(x.store.snapshot(),snapshot);
    assert.ok(!(await x.pending()).items.some(r=>r.id===b.id));
    const row=(await (accept?x.upcoming():x.history())).items.find(r=>r.id===b.id);
    assert.equal(!!row.session,accept);
    assert.equal(row.status,accept?"accepted":"rejected");
    if(!accept) assert.equal(row.rejectionReason,"Trùng lịch");
  }
});

test("E6 TC32–36 · sorting, tie breakers, pagination, totals and stable merge",async()=>{
  const x=setup();
  for(const tab of ["pending","upcoming","history"]) {
    const all=await x.list(tab);
    let page;
    do {
      const part=await x.list(tab,{cursor:page?.nextCursor,limit:2});
      assert.equal(part.counts[tab],all.items.length);
      page=mergePage(page,part);
      assert.deepEqual(mergePage(page,part),page);
    } while(page.nextCursor);
    assert.deepEqual(page,all);
    const value=r=>Date.parse(tab==="pending"?r.createdAt:tab==="upcoming"?r.startAt:
      r.session?.attendance.checkedOutAt??r.session?.closedAt??(r.session?r.endAt:r.createdAt));
    for(let i=1;i<all.items.length;i++) {
      const a=all.items[i-1],b=all.items[i];
      assert.ok((value(a)-value(b))*(tab==="upcoming"?1:-1)<0 || (value(a)===value(b)&&a.id<b.id));
    }
  }
});

test("E7 TC37–39 · late response, viewer change, UTC+7 midnight and route fallback",async()=>{
  const gate=requestGate(), old=gate.start(), latest=gate.start();
  const reader=setup();
  let visible;
  reader.store.config.delay=30;
  const slow=reader.pending().then(p=>{ if(old()) visible=p; });
  reader.store.config.delay=0;
  const fast=await reader.history();
  if(latest()) visible=fast;
  await slow;
  assert.equal(visible,fast);
  assert.equal(old(),false); assert.equal(latest(),true); gate.invalidate(); assert.equal(latest(),false);
  const x=setup(),p=await x.pending(),row=p.items[0];
  assert.match(when(row,Date.parse(row.startAt.slice(0,10)+"T00:00:00+07:00")-1).day,/Ngày mai/);
  assert.match(when(row,Date.parse(row.startAt.slice(0,10)+"T00:00:00+07:00")).day,/Hôm nay/);
  assert.equal(scheduleTab("garbage"),"pending");
  x.store.setSession("user-002");
  for(const tab of ["pending","history","upcoming"]) {
    const empty=await x.list(tab);
    assert.equal(empty.items.length,0);
    assert.deepEqual(mergePage(p,empty),empty);
  }
});

test("E8 TC40–42 · no duplicate reviews and no reviews on cancelled, absent or rejected rows",async()=>{
  const x=setup(),rows=(await x.history()).items;
  const available=rows.filter(r=>actions(r).review);
  assert.equal(available.length,1);
  assert.equal(rows.filter(r=>actions(r).reviewed).length,4);
  const b=available[0];
  assert.equal(b.session.state,"completed");
  await ok(x.review.createReview({sessionId:b.session.id,stars:4,requestId:"review"}));
  const after=(await x.history()).items;
  assert.ok(after.every(r=>!actions(r).review));
  assert.equal(actions(after.find(r=>r.id===b.id)).reviewed,4);
});

test("E10 · failed page retry and last withdrawal on an otherwise empty account",async()=>{
  const x=setup();
  x.store.setSession("user-002");
  const b=await x.create();
  assert.equal((await x.pending()).counts.pending,1);
  await ok(x.withdraw(b));
  const empty=await x.pending();
  assert.deepEqual(empty.counts,{pending:0,upcoming:0,history:1});
  assert.deepEqual(empty.items,[]);
  x.store.resetSession();
  const first=await x.list("history",{limit:5});
  const params={schedule:"history",limit:5,cursor:first.nextCursor};
  x.store.config.networkError=true;
  await fails(x.booking.getMyBookings(params),"NETWORK_ERROR");
  assert.equal(first.items.length,5);
  x.store.config.networkError=false;
  const next=await ok(x.booking.getMyBookings(params));
  assert.equal(mergePage(first,next).items.length,10);
});

test("E9 TC43–48 · rebook uses a fresh profile, no old time or point, blocked subject and schedule",async()=>{
  const x=setup(),old=(await x.history()).items.find(r=>actions(r).rebook);
  const params=actions(old).rebook;
  assert.deepEqual(params,{tutorId:old.tutorId,subjectId:old.subjectId});
  const tutor=x.db.tutors.find(t=>t.id===params.tutorId);
  x.store.setSession(tutor.userId,"tutor");
  await ok(x.profile.saveTutorProfile({...tutor,hourlyRateVnd:240000,requestId:"price"}));
  x.store.resetSession();
  const profile=await ok(x.discovery.getTutorDetail(params.tutorId));
  const subjectId=suggestedSubject(profile,params.subjectId);
  assert.equal(subjectId,old.subjectId);
  assert.equal(suggestedSubject({...profile,subjects:[]},subjectId),undefined);
  assert.equal(suggestedSubject({...profile,canBook:false},subjectId),undefined);
  const draft=validateDraft(profile,{subjectId,duration:90,startAt:"",date:"",label:"",directions:"",note:""},[]);
  assert.equal(draft.total,360000);
  assert.equal(draft.input,undefined);
  assert.deepEqual(x.store.snapshot().bookings,x.db.bookings);
  const busy=(await x.upcoming()).items[0];
  await fails(x.booking.createBooking({...params,meetingPlace:busy.meetingPlace,startAt:busy.startAt,
    durationMinutes:60,requestId:"busy"}),"SLOT_CONFLICT");
});
