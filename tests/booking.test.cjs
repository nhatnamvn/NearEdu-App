// node --test tests/booking.test.cjs
const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
require.extensions[".ts"] = (mod,path) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path,"utf8"), {
    compilerOptions: { target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS },
  });
  mod._compile(outputText,path);
};

const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {mockClock,shift}=require("../src/mocks/utils/mockClock");
const {bookingQuote}=require("../src/services/bookingRules");
const {starts,interval,lessonDate,validateDraft}=require("../src/features/booking/utils/booking");
const {overlaps}=require("../src/mocks/store/availability");
const referenceTime="2026-12-16T14:00:00+07:00";
const at=m=>mockClock(referenceTime).at(12,m);
async function ok(call){
  const r=await call;
  assert.equal(r.ok,true,JSON.stringify(r.error));
  return r.data;
}
async function fails(call,code){assert.equal((await call).error?.code,code);}
function fixture(){
  const store=createMockStore({startAsDemo:true,referenceTime,delay:0});
  const db=store.snapshot(),api=createMockServices(store);
  const tutor=id=>db.tutors.find(t=>t.id===id);
  let seq=0;
  function input(changes={}){
    const tutorId=changes.tutorId??"tutor-010";
    return {requestId:"book"+(++seq),tutorId,subjectId:tutor(tutorId)?.subjectIds[0],
      durationMinutes:90,startAt:at(1110),meetingPlace:db.bookings[0].meetingPlace,...changes};
  }
  const create=changes=>api.booking.createBooking(input(changes));
  async function accept(b){
    store.setSession(tutor(b.tutorId).userId,"tutor");
    const result=await ok(api.booking.acceptBooking({bookingId:b.id,requestId:"accept"+seq}));
    store.resetSession();
    return result;
  }
  return {store,db,tutor,input,create,accept,...api};
}
for(const [durationMinutes,amount] of [[60,150000],[90,225000],[120,300000],[150,375000]]){
  test("07D | pending "+durationMinutes+" minutes, price, owner, notification, history and no session",async()=>{
    const x=fixture(),before=x.db;
    const b=await ok(x.create({durationMinutes,quotedVnd:1,rateSnapshotVnd:1,learnerId:"user-025",
      endAt:at(1390),note:"  Ôn tập  ",expectedRateVnd:150000}));
    assert.equal(b.status,"pending");
    assert.equal(b.learnerId,x.store.currentUserId);
    assert.equal(b.tutorId,"tutor-010");
    assert.equal(b.endAt,at(1110+durationMinutes));
    assert.equal(b.note,"Ôn tập");
    assert.equal(b.rateSnapshotVnd,150000);
    assert.equal(b.quotedVnd,amount);
    const list=await ok(x.booking.getMyBookings({status:"pending"}));
    assert.deepEqual(list.items.filter(v=>v.id===b.id),[b]);
    const after=x.store.snapshot();
    assert.deepEqual(after.sessions,before.sessions);
    assert.deepEqual(after.bookings.slice(1),before.bookings);
    assert.equal(after.notifications.length,before.notifications.length+1);
    assert.equal(after.notifications[0].recipientId,x.tutor(b.tutorId).userId);
    assert.equal(after.notifications[0].target.bookingId,b.id);
    assert.deepEqual(validateMockStore(after).errors,[]);
  });
}
test("07D | logged in learner, owner, restricted role, unavailable, pending verification",async()=>{
  const x=fixture();
  x.store.setSession(null);
  await fails(x.create(),"UNAUTHORIZED");
  x.store.setSession("user-001","tutor");
  await fails(x.create(),"FORBIDDEN");
  x.store.resetSession();
  await fails(x.create({tutorId:"tutor-001"}),"FORBIDDEN");
  await fails(x.create({tutorId:"tutor-024"}),"REPUTATION_BLOCKED");
  x.store.setSession("user-010","tutor");
  await ok(x.profile.saveTutorProfile({...x.tutor("tutor-010"),accepting:false,requestId:"pause"}));
  x.store.resetSession();
  await fails(x.create(),"INVALID_STATE");
  await fails(x.create({tutorId:"tutor-555"}),"NOT_FOUND");
  x.store.setSession("user-023");
  await fails(x.create(),"REPUTATION_BLOCKED");
  x.store.resetSession();
  assert.equal((await ok(x.create({tutorId:"tutor-015",startAt:at(480)}))).status,"pending");
});
test("07D | subject, duration, date validation, containment and split windows",async()=>{
  const x=fixture();
  for(const durationMinutes of [-90,0,30,75,180,NaN]) await fails(x.create({durationMinutes}),"VALIDATION_ERROR");
  await fails(x.create({subjectId:"subject-030"}),"VALIDATION_ERROR");
  for (const startAt of ["2027-02-30T15:00:00Z", "2026-12-28T18:30:00", [at(1110)]])
    await fails(x.create({startAt}),"VALIDATION_ERROR");
  await fails(x.create({startAt:mockClock(referenceTime).at(-1)}),"INVALID_STATE");
  await fails(x.create({startAt:at(1240)}),"SLOT_CONFLICT");
  x.store.setSession("user-010","tutor");
  await ok(x.availability.saveWeekly({requestId:"split",slots:[
    {weekday:1,startMinute:480,endMinute:600},{weekday:1,startMinute:630,endMinute:780}]}));
  x.store.resetSession();
  await fails(x.create({startAt:at(570)}),"SLOT_CONFLICT");
  await fails(x.create({startAt:at(450)}),"SLOT_CONFLICT");
  await ok(x.create({startAt:at(630),durationMinutes:150}));
});
test("07D | both accounts in either role, stale availability and adjacent boundaries",async()=>{
  for(const [learner,tutorId] of [["user-001","tutor-003"],["user-003","tutor-001"],
    ["user-003","tutor-002"],["user-002","tutor-003"]]){
    const x=fixture();
    const target={tutorId:"tutor-002",startAt:at(540),durationMinutes:60};
    const available=()=>ok(x.availability.getAvailableDate({date:"2026-12-28",tutorId:target.tutorId}));
    assert.ok(starts(await available(),60,Date.parse(referenceTime)).includes(at(540)));
    x.store.setSession(learner);
    await x.accept(await ok(x.create({...target,tutorId})));
    assert.ok(!starts(await available(),60,Date.parse(referenceTime)).includes(at(540)));
    const before=x.store.snapshot();
    for(const [m,d] of [[510,60],[540,60],[570,60],[480,120]]) await fails(x.create({...target,startAt:at(m),durationMinutes:d}),"SLOT_CONFLICT");
    assert.deepEqual(x.store.snapshot(),before);
    await ok(x.create({...target,startAt:at(480)}));
    await ok(x.create({tutorId:"tutor-003",startAt:at(600),durationMinutes:60}));
    assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
  }
});
test("07D | semi-open intervals, half hour step, midnight and gaps",()=>{
  const span=(a,b)=>({startAt:at(a),endAt:at(b)});
  for(const [a,b,busy] of [[480,540,false],[600,660,false],[510,570,true],[540,600,true],[570,630,true],[480,660,true]])
    assert.equal(overlaps(span(a,b),span(540,600)),busy);
  assert.deepEqual(starts([span(480,660)],150,0),[at(480),at(510)]);
  assert.deepEqual(starts([span(480,660)],120,Date.parse(at(481))),[at(510),at(540)]);
  assert.deepEqual(starts([span(480,600),span(840,1020)],120,0),[480,840,870,900].map(at));
  assert.equal(lessonDate(at(1439)),"Thứ 2, 28/12/2026");
  assert.equal(lessonDate(at(1440)),"Thứ 3, 29/12/2026");
  assert.equal(interval(at(1350),90),"22:30–24:00");
  assert.equal(bookingQuote(150001,90),undefined);
  assert.equal(bookingQuote(-1,90),undefined);
});
test("07D | Vietnam and UTC inputs refer to the same pending request and time slot",async()=>{
  const x=fixture();
  const b=await ok(x.create({startAt:"2026-12-28T18:30:00+07:00"}));
  assert.equal(b.startAt,"2026-12-28T11:30:00.000Z");
  assert.equal(b.endAt,"2026-12-28T13:00:00.000Z");
  await fails(x.create({startAt:b.startAt}),"DUPLICATE_BOOKING");
  assert.deepEqual((await ok(x.booking.getBookingDetail(b.id))).meetingPlace,b.meetingPlace);
  assert.deepEqual(x.store.snapshot().sessions,x.db.sessions);
});
test("07D | pending does not reserve time, reject or withdraw releases duplicate guard",async()=>{
  for(const reject of [true,false]){
    const x=fixture();
    const slots=()=>ok(x.availability.getAvailableDate({tutorId:"tutor-010",date:"2026-12-28"}));
    const before=await slots();
    const b=await ok(x.create());
    await fails(x.create(),"DUPLICATE_BOOKING");
    assert.deepEqual(await slots(),before);
    const action={requestId:"close",bookingId:b.id};
    if(reject){
      x.store.setSession("user-010","tutor");
      await ok(x.booking.rejectBooking({...action,reason:"Bận"}));
      x.store.resetSession();
    }else await ok(x.booking.withdrawBooking(action));
    assert.deepEqual(await slots(),before);
    await ok(x.create());
    assert.deepEqual(x.store.snapshot().sessions,x.db.sessions);
  }
});
test("07D | cancelled session no longer blocks",async()=>{
  const x=fixture();
  const b=await ok(x.create());
  const {session}=await x.accept(b);
  await fails(x.create(),"SLOT_CONFLICT");
  await ok(x.session.cancelSession({sessionId:session.id,requestId:"cancel",reason:"Đổi giờ"}));
  await ok(x.create());
});
test("07D | stale quote rejected and historical price retained",async()=>{
  const x=fixture();
  const b=await ok(x.create());
  x.store.setSession("user-010","tutor");
  await ok(x.profile.saveTutorProfile({...x.tutor(b.tutorId),hourlyRateVnd:200000,requestId:"rate"}));
  x.store.resetSession();
  const startAt=shift(b.startAt,30);
  await fails(x.create({expectedRateVnd:150000,startAt}),"PRICE_CHANGED");
  assert.equal(x.store.snapshot().bookings.length,x.db.bookings.length+1);
  const updated=await ok(x.create({expectedRateVnd:200000,startAt}));
  assert.equal(updated.quotedVnd,300000);
  assert.equal((await ok(x.booking.getBookingDetail(b.id))).quotedVnd,225000);
});
test("07D | meeting point and description are required, directions optional",async()=>{
  const x=fixture();
  for(const meetingPlace of [undefined,{}, {label:""}, {label:"   ",point:{latitude:0,longitude:0}},
    ...[[NaN,0],[0,Infinity],[91,0],[0,-181],[-91,0],[0,181]].map(([latitude,longitude])=>({label:"A",point:{latitude,longitude}}))])
    await fails(x.create({meetingPlace}),"VALIDATION_ERROR");
  const point={latitude:-90,longitude:180};
  const b=await ok(x.create({meetingPlace:{label:" A ",point,directionsNote:" B "}}));
  assert.deepEqual(b.meetingPlace,{label:"A",point,directionsNote:"B"});
});
test("07D | simultaneous clicks and safe retry after network error",async()=>{
  const x=fixture(),input=x.input();
  x.store.config.networkError=true;
  await fails(x.booking.createBooking(input),"NETWORK_ERROR");
  assert.deepEqual(x.store.snapshot(),x.db);
  x.store.config.networkError=false;
  x.store.config.delay=2;
  const [a,b]=await Promise.all([ok(x.booking.createBooking(input)),ok(x.booking.createBooking(input))]);
  assert.deepEqual(a,b);
  await fails(x.create(),"DUPLICATE_BOOKING");
  assert.equal(x.store.snapshot().bookings.length,x.db.bookings.length+1);
  assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
});
test("07D | form requires selected valid point, time and subject",async()=>{
  const x=fixture(),p=await ok(x.discovery.getTutorDetail("tutor-010"));
  const d={date:"2026-12-28",subjectId:p.subjects[0].id,startAt:at(1110),duration:90,label:" A ",point:x.db.bookings[0].meetingPlace.point,directions:" ",note:" Nhờ hỗ trợ "};
  const read=(patch={})=>validateDraft(p,{...d,...patch},[d.startAt]).input;
  assert.equal(read().note,"Nhờ hỗ trợ");
  for(const patch of [{point:undefined},{label:" "},{subjectId:"bad"},{startAt:at(1140)},{date:""},{duration:20}]) assert.equal(read(patch),undefined);
});
