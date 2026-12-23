// node --test tests/mock-integration.test.cjs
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

const { createMockStore, createMockServices } = require("../src/services/mock");
const { createMockDataset, mockClock } = require("../src/mocks");
const { validateMockStore } = require("../src/mocks/validation/validateMockStore");
const { demoOtp, demoPhone, invalidDemoPassword } = require("../src/mocks/fixtures/credentials");
const { shift, local } = require("../src/mocks/utils/mockClock");
const { north } = require("../src/mocks/data/locations");

const referenceTime = "2026-12-16T14:00:00+07:00";
const seed = createMockDataset(referenceTime);
const demo = seed.demoAccount;
const first = seed.bookings[0];
const firstId = seed.sessions[0].id;
const instructor = id => seed.tutorProfiles.find(t => t.id === id).userId;
const peer = instructor(first.tutorId);
const other = seed.accounts.at(-1).id;
const monday = mockClock(referenceTime).at(12,480);
const filter = { center:seed.currentLocation.point, radiusM:5000, verifiedOnly:false, subjectIds:[] };
const mode = (x,role) => x.store.setSession(role === "learner" ? demo.id : peer,role);
const opposite = role => role === "learner" ? "tutor" : "learner";
const login = account => ({email:account.email,password:"fixture-input"});
function integrity(x) {
  assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
}
function setup(t) {
  const store = createMockStore({ referenceTime, delay:0, startAsDemo:true });
  const x = { store, ...createMockServices(store) };
  t.after(() => integrity(x));
  return x;
}
async function ok(call) {
  const r = await call;
  assert.equal(r.ok,true,r.error?.code);
  return r.data;
}
async function fails(call,code) {
  const r = await call;
  assert.equal(r.ok,false);
  assert.equal(r.error.code,code);
  return r.error;
}
const request = (id="create",overrides={}) => ({
  requestId:id,tutorId:first.tutorId,subjectId:first.subjectId,meetingPlace:first.meetingPlace,
  startAt:monday,durationMinutes:90,...overrides,
});
const submit = (x,...args) => ok(x.booking.createBooking(request(...args)));
const action = b => ({bookingId:b.id,expectedVersion:b.version,requestId:"accept-"+b.id});
const slots = (x,b) => ok(x.availability.getAvailableDate({tutorId:b.tutorId,date:local(b.startAt).date}));
const inbox = async x => (await ok(x.notification.listNotifications({mode:x.store.activeMode}))).items;
const sessions = async (x,group) => (await ok(x.session.getMySessions({mode:x.store.activeMode,group}))).items;
const present = (x,action,sessionId,meters=0,b=first,key=action) =>
  x.attendance[action]({sessionId,requestId:key,position:north(b.meetingPlace.point,meters)});
const secondBefore = instant => new Date(Date.parse(instant)-1000);
const cancel = (x,reason) => x.session.cancelSession({sessionId:firstId,requestId:"cancel",reason});
const report = (reason,fields={}) => ({sessionId:firstId,requestId:reason,reason,
  description:"Nhờ kiểm tra buổi học",evidenceIds:["mock-photo"],...fields});

test("SEARCH | Vietnamese name normalization, combined filters and public projection",async t => {
  const x=setup(t);
  const search=async params=>(await ok(x.discovery.searchTutors({...filter,...params}))).items;
  const all=await search({});
  for (const query of ["","   "]) assert.deepEqual(await search({query}),all);
  for (const query of ["Nguyễn Minh Quân","nguyen minh quan"," NGUYỄN MINH QUÂN ","NGUYEN minh QUAN"]) {
    const rows=await search({query,subjectIds:[first.subjectId],priceRange:{minVnd:first.rateSnapshotVnd,maxVnd:first.rateSnapshotVnd}});
    assert.deepEqual(rows.map(r=>r.tutorId),[first.tutorId]);
  }
  for (const params of [{query:"không có tên này"},{query:"quân",subjectIds:["subject-030"]},
    {query:"QUÂN",priceRange:{maxVnd:first.rateSnapshotVnd-1}}]) assert.deepEqual(await search(params),[]);
  const verified=await search({verifiedOnly:true});
  assert.deepEqual(verified.map(v=>v.tutorId),all.filter(v=>v.verified).map(v=>v.tutorId));
  for (const row of verified) {
    const p=await ok(x.discovery.getTutorDetail(row.tutorId,filter.center));
    assert.equal(p.tutorId,row.tutorId);
    assert.equal(p.verified,true);
    assert.deepEqual(p.location,row.location);
    assert.doesNotMatch(JSON.stringify([p,row]),/"(phone|email|documents|authorizedUri|tutorReputation|address|point|userId)":/);
  }
});

test("AUTH | account switching, incorrect credentials, duplicates and network",async t => {
  const x=setup(t);
  await ok(x.auth.logout());
  await fails(x.auth.login({...login(demo),password:invalidDemoPassword}),"UNAUTHORIZED");
  await fails(x.auth.login({...login(demo),email:"missing@example.com"}),"NOT_FOUND");
  const form={...login(demo),requestId:"reg",fullName:"An",phone:"0000000099"};
  const emailError=await fails(x.auth.register(form),"VALIDATION_ERROR");
  const phoneError=await fails(x.auth.register({...form,email:"unused@example.com",phone:demoPhone}),"VALIDATION_ERROR");
  assert.notEqual(emailError.message,phoneError.message);
  x.store.config.networkError=true;
  await fails(x.auth.login(login(demo)),"NETWORK_ERROR");
  await fails(x.auth.getCurrentAccount(),"NETWORK_ERROR");
  x.store.config.networkError=false;
  await fails(x.auth.getCurrentAccount(),"UNAUTHORIZED");
  assert.equal((await ok(x.auth.login(login(demo)))).userId,demo.id);
  await ok(x.auth.logout());
  await fails(x.session.getMySessions({mode:"learner"}),"UNAUTHORIZED");
  await ok(x.auth.login(login(seed.accounts.at(-1))));
  assert.equal((await ok(x.auth.getCurrentAccount())).id,other);
  assert((await inbox(x)).every(n=>n.recipientId===other));
  assert((await sessions(x,"history")).every(s=>s.booking.learnerId===other));
  await fails(x.session.getSessionDetail(firstId),"FORBIDDEN");
});

test("AUTH | expired OTP, resend, recovery and one-use reset",async t=>{
  const x=setup(t);
  await ok(x.auth.logout());
  const challenge=await ok(x.auth.forgotPassword({requestId:"forgot",phone:demoPhone}));
  const verify={challengeId:challenge.id,requestId:"verify",otp:demoOtp};
  await fails(x.auth.verifyOtp({...verify,otp:"bad"}),"VALIDATION_ERROR");
  x.store.setTime(challenge.expiresAt);
  await fails(x.auth.verifyOtp(verify),"INVALID_STATE");
  const next=await ok(x.auth.resendOtp({challengeId:challenge.id,requestId:"resend"}));
  assert.notEqual(next.id,challenge.id);
  await fails(x.auth.verifyOtp(verify),"NOT_FOUND");
  const proof=await ok(x.auth.verifyOtp({...verify,challengeId:next.id}));
  const input={challengeId:next.id,resetProof:proof.resetProof,newPassword:"demo-only",requestId:"reset"};
  await ok(x.auth.resetPassword(input));
  await fails(x.auth.resetPassword({...input,requestId:"second"}),"INVALID_STATE");
  await fails(x.auth.getCurrentAccount(),"UNAUTHORIZED");
});

test("F01 | discovery to both schedules, notifications, conversation, free time",async t=>{
  const x=setup(t);
  await ok(x.auth.login(login(demo)));
  const thread=seed.threads.find(r=>r.viewerId===demo.id && r.mode==="learner" && !r.conversation.upcomingSession).conversation;
  const person=thread.participants[1];
  const [card]=(await ok(x.discovery.searchTutors({...filter,query:person.displayName}))).items;
  const tutor=await ok(x.discovery.getTutorDetail(card.tutorId));
  assert(tutor.canBook);
  const weekly=await ok(x.availability.listWeekly(card.tutorId));
  assert(weekly.slots.length);
  const [slot]=await slots(x,{tutorId:card.tutorId,startAt:monday});
  const b=await submit(x,"flow1",{tutorId:card.tutorId,subjectId:card.subjects[0].id,startAt:slot.startAt});
  x.store.setSession(person.userId,"tutor");
  assert((await inbox(x)).some(n=>n.target.bookingId===b.id && n.recipientId===person.userId));
  assert((await ok(x.booking.getIncomingRequests())).items.some(v=>v.id===b.id && v.canAccept));
  const {session}=await ok(x.booking.acceptBooking(action(b)));
  assert(!(await ok(x.booking.getIncomingRequests())).items.some(v=>v.id===b.id));
  const db=x.store.snapshot();
  assert.equal(db.sessions.filter(s=>s.bookingId===b.id).length,1);
  assert.equal(db.bookings.find(r=>r.id===b.id).status,"accepted");
  for(const role of ["tutor","learner"]) {
    if(role==="learner") x.store.resetSession();
    const s=(await sessions(x,"upcoming")).find(s=>s.id===session.id);
    assert.equal(s.bookingId,b.id);
    assert.equal(s.booking.quotedVnd,card.hourlyRateVnd*1.5);
    assert.deepEqual(s.booking.meetingPlace,b.meetingPlace);
    assert.equal((await ok(x.booking.getBookingDetail(b.id))).status,"accepted");
    assert.equal((await ok(x.chat.getConversation(thread.id,role))).upcomingSession.sessionId,s.id);
    assert(!(await slots(x,b)).some(r=>r.startAt<b.endAt && b.startAt<r.endAt));
  }
  assert(!(await ok(x.booking.getMyBookings({status:"pending"}))).items.some(v=>v.id===b.id));
  assert((await inbox(x)).some(n=>n.target.sessionId===session.id && n.recipientId===demo.id));
});

for(const reject of [true,false]) test(reject?"F02 | rejected":"F03 | withdrawn",async t=>{
  const x=setup(t);
  const before=x.store.snapshot();
  const free=await slots(x,request());
  const b=await submit(x);
  const reason="Trùng lịch thi";
  if(reject){
    mode(x,"tutor");
    await ok(x.booking.rejectBooking({...action(b),reason}));
  }else{
    await ok(x.booking.withdrawBooking(action(b)));
    mode(x,"tutor");
  }
  await fails(x.booking.acceptBooking({...action(b),requestId:"late"}),"INVALID_STATE");
  const status=reject?"rejected":"withdrawn";
  assert(!(await ok(x.booking.getIncomingRequests())).items.some(r=>r.id===b.id));
  assert((await ok(x.booking.getIncomingRequests({status}))).items.some(r=>r.id===b.id));
  mode(x,"learner");
  const row=(await ok(x.booking.getMyBookings({status}))).items.find(r=>r.id===b.id);
  assert.equal(row.status,status);
  if(reject){
    assert.equal(row.rejectionReason,reason);
    assert((await inbox(x)).some(n=>n.target.bookingId===b.id && n.recipientId===demo.id));
  }
  assert.deepEqual(await slots(x,b),free);
  assert.deepEqual(x.store.snapshot().scores,before.scores);
  assert.deepEqual(x.store.snapshot().sessions,before.sessions);
});

test("F04 | two learners, concurrent accepts, retry and stale pending capability",async t=>{
  const x=setup(t);
  const a=await submit(x);
  x.store.setSession(other);
  const b=await submit(x);
  mode(x,"tutor");
  x.store.config.delay=2;
  const results=await Promise.all([a,b].map(r=>x.booking.acceptBooking(action(r))));
  const success=results.filter(r=>r.ok);
  assert.equal(success.length,1);
  assert.equal(results.find(r=>!r.ok).error.code,"SLOT_CONFLICT");
  const win=success[0].data.booking.id===a.id?a:b;
  const lose=win===a?b:a;
  const before=x.store.snapshot();
  await ok(x.booking.acceptBooking(action(win)));
  assert.deepEqual(x.store.snapshot(),before);
  assert.equal((await ok(x.booking.getBookingDetail(lose.id))).canAccept,false);
  assert.equal(before.notifications.filter(n=>n.target.sessionId===success[0].data.session.id).length,1);
});

test("F04 | one learner, two tutors, dual role and exact 09:29/09:30 boundaries",async t=>{
  const x=setup(t);
  const t1=seed.tutorProfiles[0];
  const t2=seed.tutorProfiles[1];
  const t3=seed.tutorProfiles[2];
  const slot={weekday:1,startMinute:420,endMinute:600};
  x.store.setMode("tutor");
  await ok(x.availability.saveWeekly({requestId:"week",slots:[slot]}));
  x.store.setSession(t2.userId);
  const b=await submit(x,"math",{tutorId:t1.id,subjectId:t1.subjectIds[0]});
  assert.equal(b.quotedVnd,180000);
  assert(!("payment" in b));
  const alt={tutorId:t3.id,subjectId:t3.subjectIds[0],durationMinutes:60};
  const rival=await submit(x,"alternative",alt);
  x.store.setSession(t1.userId,"tutor");
  await ok(x.booking.acceptBooking(action(b)));
  x.store.setSession(t3.userId,"tutor");
  await fails(x.booking.acceptBooking(action(rival)),"SLOT_CONFLICT");
  integrity(x);
  for(const id of [t1.userId,t2.userId]){
    x.store.setSession(id);
    await fails(x.booking.createBooking(request("overlap",{...alt,startAt:shift(monday,89)})),"SLOT_CONFLICT");
    integrity(x);
  }
  const adjacent=await submit(x,"adjacent",{...alt,startAt:shift(monday,90)});
  x.store.setSession(t3.userId,"tutor");
  await ok(x.booking.acceptBooking(action(adjacent)));
  integrity(x);
  x.store.setSession(t1.userId);
  const self=request("self",{tutorId:t1.id,subjectId:t1.subjectIds[0]});
  const before=x.store.snapshot();
  await fails(x.booking.createBooking(self),"FORBIDDEN");
  await fails(x.booking.createBooking(request("subject",{subjectId:"subject-030"})),"VALIDATION_ERROR");
  await fails(x.booking.createBooking(request("too-long",{startAt:shift(monday,110)})),"SLOT_CONFLICT");
  assert.deepEqual(x.store.snapshot(),before);
});

for (const role of ["learner","tutor"]) {
  for (const minutes of [300,301]) test("F05 | "+role+" cancels "+minutes+" minutes early",async t=>{
    const x=setup(t);
    const scores=x.store.snapshot().scores;
    x.store.setTime(shift(first.startAt,-minutes));
    mode(x,role);
    assert.equal((await ok(cancel(x))).state,"cancelled");
    for(const view of [role,opposite(role)]){
      mode(x,view);
      const detail=await ok(x.session.getSessionDetail(firstId));
      assert.equal(detail.cancellation.canRespond,false);
      assert((await sessions(x,"history")).some(s=>s.id===firstId && s.state==="cancelled"));
      assert(!(await sessions(x,"upcoming")).some(s=>s.id===firstId));
      assert.equal((await ok(x.chat.getConversation(seed.threads[0].conversation.id,view))).upcomingSession,null);
    }
    assert.deepEqual(x.store.snapshot().scores,scores);
  });
}

// Two accounts at 5/5 in the affected modes. Use a real booking to get the 14:00 boundary.
async function afternoon(x) {
  const tutor=seed.tutorProfiles[3];
  x.store.setSession(peer);
  const b=await submit(x,"pm",{tutorId:tutor.id,subjectId:tutor.subjectIds[0],startAt:mockClock(referenceTime).at(7,840)});
  x.store.setSession(tutor.userId,"tutor");
  const {session}=await ok(x.booking.acceptBooking(action(b)));
  const users={learner:peer,tutor:tutor.userId};
  return {sessionId:session.id,users,as:role=>x.store.setSession(users[role],role)};
}
test("F05 | 14:00 start, exactly 09:00:00",async t=>{
  const x=setup(t);
  const row=await afternoon(x);
  x.store.setTime(mockClock(referenceTime).at(7,540));
  await ok(x.session.cancelSession({requestId:"early",sessionId:row.sessionId}));
  row.as("learner");
  assert.equal((await ok(x.session.getSessionDetail(row.sessionId))).cancellation.canRespond,false);
});
for (const role of ["learner","tutor"]) for (const response of ["forgiven","not_forgiven"]) {
  test("F06 | late "+role+" cancellation, "+response+", exactly once",async t=>{
    const x=setup(t);
    const row=await afternoon(x);
    const side=opposite(role);
    row.as(role);
    x.store.setTime("2026-12-23T09:00:01+07:00");
    const before=x.store.snapshot().scores;
    const input={requestId:"late",sessionId:row.sessionId};
    await fails(x.session.cancelSession(input),"VALIDATION_ERROR");
    const cancelled=await ok(x.session.cancelSession({...input,reason:"Có việc đột xuất"}));
    assert.equal(cancelled.cancellation.canRespond,false);
    const cancellationId=cancelled.cancellation.id;
    const op={requestId:"answer",cancellationId,response};
    await fails(x.session.respondToCancellation(op),"FORBIDDEN");
    x.store.setSession(other,side);
    await fails(x.session.respondToCancellation(op),"FORBIDDEN");
    row.as(side);
    const card=async()=> (await inbox(x)).find(n=>n.target.cancellationId===cancellationId);
    assert.deepEqual((await card()).actions,["forgiven","not_forgiven"]);
    assert.equal((await ok(x.session.getSessionDetail(row.sessionId))).cancellation.canRespond,true);
    assert.deepEqual(x.store.snapshot().scores,before);
    await ok(x.session.respondToCancellation(op));
    const after=x.store.snapshot();
    await ok(x.session.respondToCancellation(op));
    await fails(x.session.respondToCancellation({...op,requestId:"duplicate"}),"INVALID_STATE");
    assert.deepEqual(x.store.snapshot(),after);
    assert.deepEqual((await card()).actions,["open"]);
    const expected=before[role+"s"].find(r=>r.userId===row.users[role]);
    assert.equal(expected.score,5);
    expected.score=response==="forgiven"?4.5:4;
    assert.deepEqual(after.scores,before);
    row.as(role);
    assert.equal((await ok(x.reputation.getMyReputation(role))).score,expected.score);
    assert.equal((await card()).target.sessionId,row.sessionId);
  });
}

test("F06 | monthly reset by role, no automatic reactivation, history preserved",async t=>{
  const x=setup(t);
  const before=x.store.snapshot();
  const learner=seed.scenarios.restrictedLearner;
  const teacher=seed.scenarios.restrictedTutor;
  x.store.setSession(learner.userId);
  await fails(x.booking.createBooking(request()),"REPUTATION_BLOCKED");
  x.store.setMode("tutor");
  assert((await ok(x.reputation.getMyReputation("tutor"))).canAccept);
  x.store.setSession(teacher.userId,"tutor");
  const p=await ok(x.profile.getTutorProfile());
  await fails(x.profile.saveTutorProfile({...p,requestId:"blocked",accepting:true}),"REPUTATION_BLOCKED");
  x.store.setTime("2027-01-01T00:00:00+07:00");
  assert.equal((await ok(x.reputation.getMyReputation("tutor"))).score,5);
  assert.equal((await ok(x.profile.getTutorProfile())).accepting,false);
  x.store.setSession(learner.userId);
  const current=await ok(x.reputation.getMyReputation("learner"));
  assert.equal(current.month,"2027-01");
  assert.equal(current.score,5);
  assert.deepEqual(x.store.snapshot().sessions,before.sessions);
  x.store.setTime(referenceTime);
  assert.deepEqual(x.store.snapshot().scores,before.scores);
});

test("F07 | 08:00–09:30, independent attendance and personal history",async t=>{
  const x=setup(t);
  const b=seed.bookings.find(r=>r.durationMinutes===90 && r.tutorId==="tutor-001" && r.startAt>seed.referenceTime && r.status==="accepted");
  const sid=seed.sessions.find(s=>s.bookingId===b.id).id;
  assert.equal(local(b.startAt).minute,480);
  const attempt=(action,m,key)=>present(x,action,sid,m,b,key);
  x.store.setSession(b.learnerId);
  x.store.setTime(secondBefore(shift(b.startAt,-10)));
  await fails(attempt("checkIn"),"TOO_EARLY");
  x.store.setTime(shift(b.startAt,-10));
  for (const m of [200,200.01]) await fails(attempt("checkIn",m),"OUT_OF_RANGE");
  await ok(attempt("checkIn",199.99));
  await fails(attempt("checkIn",0,"duplicate"),"INVALID_STATE");
  x.store.setTime(secondBefore(shift(b.endAt,-10)));
  await fails(attempt("checkOut"),"TOO_EARLY");
  x.store.setTime(shift(b.endAt,-10));
  x.store.setSession(demo.id,"tutor");
  await fails(attempt("checkOut"),"INVALID_STATE");
  await ok(attempt("checkIn",199.99));
  x.store.setSession(b.learnerId);
  for(const m of [200.01,200]) await fails(attempt("checkOut",m),"OUT_OF_RANGE");
  const completed=await ok(attempt("checkOut",199.99));
  assert(completed.showCompletion);
  const reopened=createMockServices(x.store);
  const history=await ok(reopened.session.getMySessions({mode:"learner",group:"history"}));
  assert(history.items.some(s=>s.id===sid && s.myStatus==="completed"));
  x.store.setSession(demo.id,"tutor");
  const view=await ok(x.session.getSessionDetail(sid));
  assert.equal(view.attendance.length,2);
  assert.equal(view.attendance.find(a=>a.userId===demo.id).status,"checked_in");
  assert.equal(view.myStatus,"in_progress");
  x.store.setTime(shift(b.endAt,1));
  await ok(attempt("checkOut",199.99));
  assert.equal((await ok(x.session.getSessionDetail(sid))).state,"completed");
});

test("F08 | completion and history share one review, ratings and tutor notification",async t=>{
  const x=setup(t);
  for (const [operation,at] of [["checkIn",first.startAt],["checkOut",first.endAt]]) {
    x.store.setTime(at);
    for (const role of ["tutor","learner"]) {
      mode(x,role);
      await ok(present(x,operation,firstId));
    }
  }
  const key=first.tutorId;
  const previous=(await ok(x.review.listTutorReviews(key))).items;
  assert((await ok(x.review.getReviewEligibility(firstId))).canReview);
  const op={requestId:"success",sessionId:firstId,stars:3,comment:"Mình muốn thêm ví dụ."};
  const {review}=await ok(x.review.createReview(op));
  const inHistory=(await sessions(x,"history")).find(s=>s.id===firstId);
  assert.equal(inHistory.reviewEligibility.reviewId,review.id);
  assert((await ok(x.review.getReviewEligibility(firstId))).isReviewed);
  await fails(x.review.createReview({...op,requestId:"history"}),"ALREADY_REVIEWED");
  const rows=(await ok(x.review.listTutorReviews(key))).items;
  assert.equal(rows.length,previous.length+1);
  assert.equal(rows.filter(r=>r.sessionId===firstId).length,1);
  const avg=rows.reduce((sum,r)=>sum+r.stars,0)/rows.length;
  const summary=(await ok(x.discovery.searchTutors(filter))).items.find(v=>v.tutorId===key);
  const publicProfile=await ok(x.discovery.getTutorDetail(key));
  mode(x,"tutor");
  for (const r of [summary,publicProfile,await ok(x.profile.getTutorProfile())]){
    assert.equal(r.ratingAverage,avg);
    assert.equal(r.ratingCount,rows.length);
  }
  assert.equal((await inbox(x)).filter(n=>n.target.reviewId===review.id && n.target.sessionId===firstId).length,1);
});

for(const role of ["learner","tutor"]) test("F09 | "+role+" reports absence, no immediate penalty",async t=>{
  const x=setup(t);
  mode(x,role);
  const op=report(opposite(role)+"_absent");
  const scores=x.store.snapshot().scores;
  x.store.setTime(first.startAt);
  await fails(x.appeal.createAppeal(op),"INVALID_STATE");
  await ok(present(x,"checkIn",firstId));
  x.store.setTime(shift(first.startAt,15));
  await fails(x.appeal.createAppeal(op),"TOO_EARLY");
  x.store.setTime(shift(first.startAt,16));
  const {appeal,session}=await ok(x.appeal.createAppeal(op));
  assert.equal(session.state,"ended_for_absence");
  assert.equal(session.absentMode,opposite(role));
  assert.equal(appeal.status,"pending");
  await fails(present(x,"checkOut",firstId),"INVALID_STATE");
  mode(x,opposite(role));
  await fails(x.appeal.getAppealDetail(appeal.id),"FORBIDDEN");
  assert.equal((await ok(x.session.getSessionDetail(firstId))).state,"ended_for_absence");
  mode(x,"learner");
  assert(!(await ok(x.review.getReviewEligibility(firstId))).canReview);
  await fails(x.review.createReview({requestId:"absent",sessionId:firstId,stars:5}),"INVALID_STATE");
  assert.deepEqual(x.store.snapshot().scores,scores);
});

test("F09 | technical incidents and incorrect review never apply absence policy",async t=>{
  const x=setup(t);
  x.store.setTime(first.endAt);
  const initial=x.store.snapshot();
  const gps=report("gps_error");
  await fails(x.appeal.createAppeal({...gps,evidenceIds:["1","2","3","4","5","6"]}),"VALIDATION_ERROR");
  x.store.config.errors["appeal.createAppeal"]="NETWORK_ERROR";
  await fails(x.appeal.createAppeal(gps),"NETWORK_ERROR");
  delete x.store.config.errors["appeal.createAppeal"];
  assert.deepEqual(x.store.snapshot(),initial);
  const result=await ok(x.appeal.createAppeal(gps));
  assert.deepEqual(await ok(x.appeal.createAppeal(gps)),result);
  assert.equal(x.store.snapshot().appeals.length,initial.appeals.length+1);
  await ok(x.appeal.createAppeal(report("missed_check_in")));
  mode(x,"tutor");
  await ok(present(x,"checkIn",firstId));
  await ok(x.appeal.createAppeal(report("missed_check_out")));
  assert.equal((await ok(x.session.getSessionDetail(firstId))).state,"in_progress");
  x.store.setSession(demo.id,"tutor");
  const r=seed.reviews[0];
  const dispute=await ok(x.appeal.createAppeal(report("incorrect_review",{reviewId:r.id,sessionId:r.sessionId})));
  assert.equal(dispute.appeal.status,"pending");
  assert.equal(dispute.session.state,"completed");
  assert.deepEqual(x.store.snapshot().scores,initial.scores);
});

test("F10 | shared identity, teaching activation, availability and verification privacy",async t=>{
  const x=setup(t);
  const student=seed.accounts[24];
  x.store.setSession(student.id);
  const shared=await ok(x.profile.updateAccount({requestId:"name",fullName:"Minh An",avatarUrl:"mock://ava/new"}));
  assert.equal(await ok(x.profile.getTutorProfile()),null);
  x.store.setMode("tutor");
  const { school,major,bio,hourlyRateVnd,subjectIds,areaId }=seed.tutorProfiles[0];
  const form={school,major,bio,hourlyRateVnd,subjectIds,areaId,accepting:true};
  const tutor=await ok(x.profile.saveTutorProfile({...form,requestId:"activate"}));
  assert.equal(tutor.userId,student.id);
  const edit=await ok(x.profile.saveTutorProfile({...form,requestId:"edit",hourlyRateVnd:140000,expectedVersion:tutor.version}));
  assert.equal(tutor.id,edit.id);
  const weekly=await ok(x.availability.saveWeekly({requestId:"weekly",slots:[{weekday:1,startMinute:420,endMinute:600}]}));
  assert.deepEqual(await ok(x.availability.listWeekly(tutor.id)),weekly);
  assert.equal(await ok(x.verification.getLatest()),null);
  await ok(x.verification.submitVerification({requestId:"card",assetIds:["private-card"]}));
  assert.equal((await ok(x.verification.getLatest())).status,"pending");
  assert.equal((await ok(x.profile.getTutorProfile())).accepting,true);
  x.store.setMode("learner");
  assert.deepEqual((await ok(x.profile.getMyProfile())).account,shared);
  assert.equal(x.store.snapshot().accounts.length,seed.accounts.length);
  assert.equal(x.store.snapshot().tutors.filter(t=>t.userId===student.id).length,1);
  x.store.resetSession();
  const publicProfile=await ok(x.discovery.getTutorDetail(tutor.id));
  assert.equal(publicProfile.displayName,shared.fullName);
  assert.equal(publicProfile.avatarUrl,shared.avatarUrl);
  assert.equal(publicProfile.hourlyRateVnd,140000);
  assert.equal(publicProfile.verified,false);
  assert.doesNotMatch(JSON.stringify(publicProfile),/documents|private-card|authorizedUri|phone|email/);
  assert((await slots(x,{tutorId:tutor.id,startAt:monday})).length);
  const incoming=await submit(x,"pending-tutor",{tutorId:tutor.id,subjectId:subjectIds[0]});
  x.store.setSession(student.id,"tutor");
  assert((await ok(x.booking.getIncomingRequests())).items.some(b=>b.id===incoming.id && b.canAccept));
  const rejected=seed.verifications.find(v=>v.status==="rejected");
  x.store.setSession(instructor(rejected.tutorId),"tutor");
  const resubmitted=await ok(x.verification.submitVerification({requestId:"again",assetIds:["new-private-card"]}));
  assert.equal(resubmitted.status,"pending");
  x.store.resetSession();
  assert.equal((await ok(x.discovery.getTutorDetail(rejected.tutorId))).verified,false);
});

test("F11 | two-sided chat, read receipts, saved-only search, cancellation and privacy",async t=>{
  const x=setup(t);
  const id=seed.threads[0].conversation.id;
  const open=()=>ok(x.chat.getConversation(id,x.store.activeMode));
  const saved=async query=>(await ok(x.chat.listSaved({mode:x.store.activeMode,query}))).items;
  assert.equal((await open()).upcomingSession.sessionId,firstId);
  assert((await saved("")).some(c=>!c.upcomingSession));
  assert((await saved("  nguyen minh quan ")).some(c=>c.id===id));
  assert.deepEqual(await saved(seed.accounts.at(-1).fullName),[]);
  const send=(text,key)=>x.chat.sendText({conversationId:id,text,requestId:key});
  await fails(send("  ","blank"),"VALIDATION_ERROR");
  const sent=await ok(send("Mình đã tới.","here"));
  mode(x,"tutor");
  const view=await open();
  assert.equal(view.lastMessageText,sent.text);
  assert.equal(view.lastMessageAt,sent.sentAt);
  assert.equal(view.unreadCount,1);
  await ok(x.chat.markRead({requestId:"read",conversationId:id,throughMessageId:sent.id}));
  assert.equal((await open()).unreadCount,0);
  const reply=await ok(send("Mình ra ngay.","reply"));
  await ok(cancel(x));
  mode(x,"learner");
  const latest=await open();
  assert.equal(latest.lastMessageText,reply.text);
  assert.equal(latest.upcomingSession,null);
  const messages=(await ok(x.chat.listMessages(id))).items;
  assert.equal(messages.find(m=>m.id===sent.id).status,"read");
  assert.equal(latest.unreadCount,messages.filter(m=>m.senderId===peer && m.status==="sent").length);
  x.store.setSession(other);
  await fails(x.chat.getConversation(id,"learner"),"FORBIDDEN");
  await fails(x.chat.listMessages(id),"FORBIDDEN");
  await fails(send("Không được phép","outsider"),"FORBIDDEN");
});

test("F12 | counts, targets, role and account isolation, idempotent read",async t=>{
  const x=setup(t);
  const initial=x.store.snapshot().notifications;
  const rows=await inbox(x);
  assert(rows.length && rows.every(n=>n.mode==="learner" && n.recipientId===demo.id));
  const count=()=>ok(x.notification.getUnreadCount("learner"));
  const unread=rows.filter(n=>n.readStatus==="unread");
  assert.equal(await count(),unread.length);
  const read={requestId:"read",notificationId:unread[0].id,mode:"learner"};
  await ok(x.notification.markRead(read));
  await ok(x.notification.markRead(read));
  assert.equal(await count(),unread.length-1);
  const foreign=initial.find(n=>n.mode==="learner" && n.recipientId!==demo.id);
  await fails(x.notification.markRead({...read,requestId:"foreign",notificationId:foreign.id}),"FORBIDDEN");
  for(const requestId of ["all","again"]){
    await ok(x.notification.markAllRead({mode:"learner",requestId}));
    assert.equal(await count(),0);
  }
  const untouched=n=>n.mode==="tutor" || n.recipientId!==demo.id;
  assert.deepEqual(x.store.snapshot().notifications.filter(untouched),initial.filter(untouched));
  const b=await submit(x);
  mode(x,"tutor");
  const card=async()=> (await inbox(x)).find(n=>n.target.bookingId===b.id);
  const pending=await card();
  assert.equal(pending.recipientId,peer);
  await ok(x.booking.acceptBooking(action(b)));
  assert.equal((await card()).id,pending.id);
  assert.notEqual((await card()).body,pending.body);
  integrity(x);
});

test("F13 | failure classes, rollback after partial draft write, retry and versions",async t=>{
  const x=setup(t);
  const before=x.store.snapshot();
  const op=request();
  for(const [option,code] of [["offline","OFFLINE"],["networkError","NETWORK_ERROR"]]){
    x.store.config[option]=true;
    assert((await fails(x.booking.createBooking(op),code)).retryable);
    x.store.config[option]=false;
  }
  await fails(x.booking.getBookingDetail("absent"),"NOT_FOUND");
  await fails(x.booking.getIncomingRequests(),"FORBIDDEN");
  await fails(x.booking.createBooking({...op,durationMinutes:61}),"VALIDATION_ERROR");
  assert.deepEqual(await ok(x.discovery.searchTutors({...filter,query:"unmatched"})),{items:[],nextCursor:null});
  // first slot allocates a draft ID before the second triggers overlap validation
  x.store.setMode("tutor");
  const slot={weekday:1,startMinute:480,endMinute:600};
  await fails(x.availability.saveWeekly({requestId:"draft",slots:[slot,{...slot,startMinute:525}]}),"SLOT_CONFLICT");
  x.store.setMode("learner");
  assert.deepEqual(x.store.snapshot(),before);
  const b=await ok(x.booking.createBooking(op));
  assert.deepEqual(await ok(x.booking.createBooking(op)),b);
  const current=x.store.snapshot();
  assert.equal(current.notifications.length,before.notifications.length+1);
  mode(x,"tutor");
  await fails(x.booking.acceptBooking({...action(b),expectedVersion:"stale"}),"INVALID_STATE");
  assert.deepEqual(x.store.snapshot(),current);
});

for(const change of ["logout","login","switch"]) test("F13 | "+change+" while old reads and writes are pending",async t=>{
  const x=setup(t);
  const before=x.store.snapshot();
  x.store.config.delay=15;
  const write=x.profile.updateAccount({requestId:"inflight",fullName:"Ghi nhầm phiên"});
  const read=x.notification.listNotifications({mode:"learner"});
  if(change==="logout") await ok(x.auth.logout());
  else if(change==="login") await ok(x.auth.login(login(seed.accounts.at(-1))));
  else x.store.setSession(other);
  await fails(write,"UNAUTHORIZED");
  await fails(read,"UNAUTHORIZED");
  assert.deepEqual(x.store.snapshot(),before);
  if(change==="logout") await fails(x.auth.getCurrentAccount(),"UNAUTHORIZED");
  else assert((await inbox(x)).every(n=>n.recipientId===other));
});

test("FACTORY | explicit development only, no production fallback",async()=>{
  const {createServices}=require("../src/services");
  const env={...process.env};
  try {
    process.env.NODE_ENV="development";
    process.env.EXPO_PUBLIC_USE_MOCK="true";
    const services=await createServices();
    await fails(services.auth.getCurrentAccount(),"UNAUTHORIZED");
    await ok(services.auth.login(login(demo)));
    assert.equal((await ok(services.auth.getCurrentAccount())).id,demo.id);
    let role="learner";
    const bound=await createServices({getActiveMode:()=>role});
    await ok(bound.auth.login(login(demo)));
    const saved=await ok(bound.profile.updateAccount({requestId:"bind",fullName:"Kiểm thử vai trò"}));
    role="tutor";
    const rows=await ok(bound.session.getMySessions({mode:"tutor"}));
    assert(rows.items.length && rows.items.every(s=>s.booking.tutorId===seed.tutorProfiles[0].id));
    assert.equal((await ok(bound.auth.getCurrentAccount())).fullName,saved.fullName);
    const pending=bound.notification.listNotifications({mode:"tutor"});
    role="learner";
    await fails(pending,"FORBIDDEN");
    assert.equal((await ok(bound.auth.getCurrentAccount())).id,demo.id);
    process.env.EXPO_PUBLIC_USE_MOCK="false";
    await assert.rejects(createServices(),/API adapter/);
    process.env.NODE_ENV="production";
    process.env.EXPO_PUBLIC_USE_MOCK="true";
    await assert.rejects(createServices(),/API adapter/);
  } finally {
    for(const k of ["NODE_ENV","EXPO_PUBLIC_USE_MOCK"]) {
      if(env[k]===undefined) delete process.env[k];
      else process.env[k]=env[k];
    }
  }
});
