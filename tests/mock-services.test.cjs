// Run from NearEdu-App with node --test tests/mock-services.test.cjs.
// Compile in memory with the repo's own TypeScript, independent of Metro.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const test = require("node:test");
const ts = require("typescript");
require.extensions[".ts"] = (mod, path) => {
  const code = ts.transpileModule(fs.readFileSync(path,"utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  mod._compile(code.outputText,path);
};

const { createMockStore, createMockServices } = require("../src/services/mock");
const { createMockDataset, validateMockData } = require("../src/mocks");
const { validateMockStore } = require("../src/mocks/validation/validateMockStore");
const { local, shift } = require("../src/mocks/utils/mockClock");
const { north } = require("../src/mocks/data/locations");
const { demoOtp } = require("../src/mocks/fixtures/credentials");
const referenceTime = "2026-12-16T14:00:00+07:00";
const seed = createMockDataset(referenceTime);
const pristine = JSON.stringify(seed);
const demo = seed.demoAccount.id;
const first = seed.bookings[0];
const tutorUser = key => seed.tutorProfiles.find(t => t.id === key).userId;
const filter = { center: seed.currentLocation.point, radiusM: 5000, verifiedOnly: false, subjectIds: [] };
const check = db => assert.deepEqual(validateMockStore(db).errors,[]);
function setup() {
  const store = createMockStore({ referenceTime, delay: 0, startAsDemo: true });
  const api = createMockServices(store);
  return { store, ...api };
}
async function ok(call) {
  const r = await call;
  assert.equal(r.ok,true,JSON.stringify(r.error));
  return r.data;
}
async function fails(call,code) {
  const r = await call;
  assert.equal(r.ok,false,"unexpected success");
  assert.equal(r.error.code,code);
}
function input(requestId = "create") {
  return { requestId, tutorId: first.tutorId, subjectId: first.subjectId, durationMinutes: 90,
    startAt: first.endAt, meetingPlace: first.meetingPlace };
}
async function request(x) {
  const b = await ok(x.booking.createBooking(input()));
  x.store.setSession(tutorUser(b.tutorId),"tutor");
  return b;
}
async function accept(x) {
  const b = await request(x);
  return ok(x.booking.acceptBooking({ bookingId:b.id, requestId:"accept", expectedVersion:b.version }));
}
const sid = seed.sessions[0].id;
const attempt = (requestId,meters=0) => ({ requestId, sessionId:sid, position:north(first.meetingPlace.point,meters) });
const review = { requestId:"review", sessionId:"session-031", stars:4, comment:"Bài tập vừa sức." };

test("T01 demo account",async () => {
  const x = setup();
  assert.deepEqual(await ok(x.auth.getCurrentAccount()),seed.demoAccount);
  assert.equal((await ok(x.profile.getMyProfile())).learnerReputation.score,4);
});
test("T02 mode change, shared settings and own scores",async () => {
  const x = setup();
  await ok(x.settings.updateReminders({ requestId:"off",remindersEnabled:false }));
  x.store.setMode("tutor");
  assert.equal((await ok(x.settings.getSettings())).reminders.remindersEnabled,false);
  assert.equal((await ok(x.reputation.getMyReputation("tutor"))).score,4.5);
  await fails(x.reputation.getMyReputation("learner"),"FORBIDDEN");
});
test("T03 profile propagation and immutable email",async () => {
  const x = setup();
  await ok(x.profile.updateAccount({ requestId:"name",fullName:"Hoàng An",avatarUrl:"mock://avatar/1" }));
  x.store.setMode("tutor");
  assert.equal((await ok(x.profile.getMyProfile())).account.fullName,"Hoàng An");
  await fails(x.profile.updateAccount({ requestId:"email",email:"other" }),"VALIDATION_ERROR");
  x.store.setSession(tutorUser(first.tutorId),"tutor");
  const chat = await ok(x.chat.getConversation("conversation-001","tutor"));
  assert.equal(chat.participants[0].displayName,"Hoàng An");
  const p = await ok(x.discovery.getTutorDetail("tutor-001"));
  assert.equal(p.avatarUrl,"mock://avatar/1");
  assert.equal(p.displayName,"Hoàng An");
});
test("T04 discovery excludes self and paused tutors, no private fields",async () => {
  const x = setup();
  const rows = (await ok(x.discovery.searchTutors(filter))).items;
  assert.equal(seed.summaries.length,22);
  assert.equal(rows.length,17);
  assert.deepEqual(rows.map(t=>t.tutorId).sort(),seed.summaries.filter(t=>t.distanceM<=filter.radiusM).map(t=>t.tutorId).sort());
  assert(!rows.some(t => ["tutor-001","tutor-024"].includes(t.tutorId)));
  const t = await ok(x.discovery.getTutorDetail(first.tutorId));
  for (const key of ["phone","email","userId","documents","tutorReputation"]) assert(!(key in t));
});
test("T05 combined discovery filters, name, sorting and pagination",async () => {
  const x = setup();
  const params = { ...filter, subjectIds:[first.subjectId], verifiedOnly:true, radiusM:2000, priceRange:{maxVnd:170000},
    timeFilter:{weekday:2,from:"18:00",to:"21:00"},sort:"price_asc" };
  const rows = (await ok(x.discovery.searchTutors(params))).items;
  assert(rows.length >= 2);
  assert(rows.every((t,i) => t.verified && t.distanceM <= 2000 && t.hourlyRateVnd <= 170000 &&
    t.subjects.some(s => s.id === first.subjectId) && (!i || t.hourlyRateVnd >= rows[i-1].hourlyRateVnd)));
  assert.equal((await ok(x.discovery.searchTutors({...params,query:"nguyen minh quan"}))).items[0].tutorId,first.tutorId);
  const p = await ok(x.discovery.searchTutors({...params,limit:1}));
  assert.equal((await ok(x.discovery.searchTutors({...params,limit:1,cursor:p.nextCursor}))).items[0].tutorId,rows[1].tutorId);
  const subjects = (await ok(x.subject.listSubjects())).items;
  assert.equal(subjects.length,30);
  assert.equal(new Set(subjects.map(s=>s.category.id)).size,5);
});
test("T06 all four recommendation scenarios",async () => {
  const x = setup();
  for (const plan of seed.scenarios.discovery.recommendations) {
    const result = await ok(x.discovery.getRecommendations({...filter,subjectIds:[plan.subjectId]}));
    assert.deepEqual(result.items,plan.matches);
  }
});
test("T07 pending request, retry and price snapshot",async () => {
  const x = setup();
  const b = await ok(x.booking.createBooking(input()));
  assert.equal(b.status,"pending");
  assert.equal(b.quotedVnd,b.rateSnapshotVnd*1.5);
  assert.deepEqual(await ok(x.booking.createBooking(input())),b);
  assert.equal(x.store.snapshot().notifications.length,51);
  assert((await ok(x.booking.getMyBookings())).items.some(r=>r.id===b.id && r.canWithdraw));
  await fails(x.booking.createBooking({...input(),durationMinutes:60}),"INVALID_STATE");
});
test("T08 self booking",async () => {
  const x = setup();
  await fails(x.booking.createBooking({...input(),tutorId:"tutor-001"}),"FORBIDDEN");
});
test("T09 existing conflict, invalid subject and reputation",async () => {
  const x = setup();
  await fails(x.booking.createBooking({...input(),startAt:first.startAt}),"SLOT_CONFLICT");
  await fails(x.booking.createBooking({...input(),subjectId:"subject-001"}),"VALIDATION_ERROR");
  x.store.setSession("user-023");
  await fails(x.booking.createBooking(input()),"REPUTATION_BLOCKED");
});
test("T10 withdraw only while pending",async () => {
  const x = setup();
  const b = await ok(x.booking.createBooking(input()));
  const call = {bookingId:b.id,requestId:"withdraw"};
  assert.equal((await ok(x.booking.withdrawBooking(call))).status,"withdrawn");
  await fails(x.booking.withdrawBooking({...call,requestId:"again"}),"INVALID_STATE");
});
test("T11 reject with reason and participant guard",async () => {
  const x = setup();
  const b = await request(x);
  const call = {bookingId:b.id,requestId:"reject",reason:" "};
  await fails(x.booking.rejectBooking(call),"VALIDATION_ERROR");
  await ok(x.booking.rejectBooking({...call,reason:"Trùng lịch học"}));
  x.store.resetSession();
  assert.equal((await ok(x.booking.getBookingDetail(b.id))).rejectionReason,"Trùng lịch học");
  x.store.setSession("user-040");
  await fails(x.booking.getBookingDetail(b.id),"FORBIDDEN");
});
test("T12 accept, both schedules, availability and notifications",async () => {
  const x = setup();
  const b = await request(x);
  assert((await ok(x.booking.getIncomingRequests())).items.some(row=>row.id===b.id && row.canAccept));
  const { session } = await ok(x.booking.acceptBooking({requestId:"accept",bookingId:b.id}));
  assert.equal(x.store.snapshot().sessions.filter(s=>s.bookingId===b.id).length,1);
  for (const mode of ["tutor","learner"]) {
    if (mode==="learner") x.store.resetSession();
    const schedule = await ok(x.session.getMySessions({mode,group:"upcoming"}));
    assert(schedule.items.some(s=>s.id===session.id));
  }
  const date = local(b.startAt).date;
  const slots = await ok(x.availability.getAvailableDate({ tutorId:b.tutorId,date }));
  assert(!slots.some(s=>s.startAt<b.endAt && b.startAt<s.endAt));
  const results = await ok(x.discovery.searchTutors({...filter,timeFilter:{date,from:"19:00",to:"20:30"}}));
  assert(!results.items.some(t=>t.tutorId===b.tutorId));
  assert((await ok(x.notification.listNotifications({mode:"learner"}))).items.some(n=>n.target.sessionId===session.id));
});
test("T13 accept retries do not duplicate side effects",async () => {
  const x = setup();
  const b = await request(x);
  const op = {requestId:"accept",bookingId:b.id,expectedVersion:b.version};
  const firstResult = await ok(x.booking.acceptBooking(op));
  assert.deepEqual(await ok(x.booking.acceptBooking(op)),firstResult);
  await fails(x.booking.acceptBooking({...op,requestId:"new"}),"INVALID_STATE");
  assert.equal(x.store.snapshot().sessions.length,41);
  assert.equal(x.store.snapshot().notifications.length,52);
});
test("T14 only one concurrent acceptance for the same slot",async () => {
  const x = setup();
  const b = await ok(x.booking.createBooking(input()));
  x.store.setSession("user-039");
  const b2 = await request(x);
  x.store.config.delay = 1;
  const results = await Promise.all([b,b2].map(row=>x.booking.acceptBooking({requestId:row.id,bookingId:row.id})));
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.equal(results.find(r=>!r.ok).error.code,"SLOT_CONFLICT");
  assert.equal(x.store.snapshot().bookings.filter(row=>row.status==="pending").length,11);
  check(x.store.snapshot());
});
test("T15 cancellation exactly five hours before",async () => {
  const x = setup();
  x.store.setTime(shift(first.startAt,-300));
  const result = await ok(x.session.cancelSession({requestId:"cancel",sessionId:sid}));
  assert.equal(result.state,"cancelled");
  assert.equal((await ok(x.reputation.getMyReputation("learner"))).score,4);
  x.store.setSession(tutorUser(first.tutorId),"tutor");
  assert.equal((await ok(x.session.getSessionDetail(sid))).cancellation.canRespond,false);
});
test("T16 late cancellation, single response, score and action state",async () => {
  for (const response of ["forgiven","not_forgiven"]) {
    const x = setup();
    x.store.setTime(new Date(Date.parse(first.startAt)-18000000+1000));
    const cancel = {requestId:"late",sessionId:sid};
    await fails(x.session.cancelSession(cancel),"VALIDATION_ERROR");
    const s = await ok(x.session.cancelSession({...cancel,reason:"Bị ốm"}));
    const action = {requestId:"act",cancellationId:s.cancellation.id,response};
    await fails(x.session.respondToCancellation(action),"FORBIDDEN");
    x.store.setSession(tutorUser(first.tutorId),"tutor");
    const card = async () => (await ok(x.notification.listNotifications({mode:"tutor"}))).items
      .find(n=>n.target.cancellationId===action.cancellationId);
    assert((await card()).actions.includes(response));
    await ok(x.session.respondToCancellation(action));
    assert.deepEqual((await card()).actions,["open"]);
    await fails(x.session.respondToCancellation({...action,requestId:"twice"}),"INVALID_STATE");
    x.store.resetSession();
    assert.equal((await ok(x.reputation.getMyReputation("learner"))).score,response==="forgiven"?3.5:3);
    check(x.store.snapshot());
  }
});
test("T17 check-in gate, actor and version",async () => {
  const x = setup();
  x.store.setTime(shift(first.startAt,-11));
  await fails(x.attendance.checkIn(attempt("in")),"TOO_EARLY");
  x.store.setTime(shift(first.startAt,-10));
  await fails(x.attendance.checkIn({...attempt("in"),expectedVersion:"stale"}),"INVALID_STATE");
  const r = await ok(x.attendance.checkIn(attempt("in")));
  assert.equal(r.record.userId,demo);
  assert.equal(r.record.status,"checked_in");
});
test("T18 cannot check out before checking in",async () => {
  const x = setup();
  x.store.setTime(first.endAt);
  await fails(x.attendance.checkOut(attempt("out")),"INVALID_STATE");
});
test("T19 GPS boundaries for both actions",async () => {
  const x = setup();
  for (const action of ["checkIn","checkOut"]) {
    x.store.setTime(action==="checkIn"?first.startAt:first.endAt);
    for (const m of [200.01,200]) await fails(x.attendance[action](attempt(action,m)),"OUT_OF_RANGE");
    assert.equal((await ok(x.attendance[action](attempt(action,199.99)))).distanceM,199.99);
  }
});
test("T20 personal and global checkout are independent",async () => {
  const x = setup();
  x.store.setTime(first.startAt);
  await ok(x.attendance.checkIn(attempt("in")));
  x.store.setSession(tutorUser(first.tutorId),"tutor");
  await ok(x.attendance.checkIn(attempt("in")));
  x.store.setTime(shift(first.endAt,-11));
  await fails(x.attendance.checkOut(attempt("out")),"TOO_EARLY");
  x.store.setTime(shift(first.endAt,-10));
  await ok(x.attendance.checkOut(attempt("out")));
  assert.equal((await ok(x.session.getSessionDetail(sid))).myStatus,"completed");
  x.store.resetSession();
  const s = await ok(x.session.getSessionDetail(sid));
  assert.equal(s.myStatus,"in_progress");
  assert.equal(s.attendance.find(a=>a.userId===demo).status,"checked_in");
  await ok(x.attendance.checkOut(attempt("out")));
  assert.equal((await ok(x.session.getSessionDetail(sid))).state,"completed");
  check(x.store.snapshot());
});
test("T21 review propagation and retry",async () => {
  const x = setup();
  const t = (await ok(x.session.getSessionDetail(review.sessionId))).booking.tutorId;
  const detail = () => ok(x.discovery.getTutorDetail(t));
  const before = await detail();
  const result = await ok(x.review.createReview(review));
  assert.deepEqual(await ok(x.review.createReview(review)),result);
  assert.equal((await detail()).ratingCount,before.ratingCount+1);
  assert.equal((await ok(x.discovery.searchTutors(filter))).items.find(a=>a.tutorId===t).ratingAverage,result.summary.ratingAverage);
  assert.equal((await ok(x.review.getReviewEligibility(review.sessionId))).isReviewed,true);
  assert.equal((await ok(x.review.listTutorReviews(t))).items.length,before.ratingCount+1);
  assert.deepEqual(await ok(x.review.getReview(result.review.id)),result.review);
  x.store.setSession(tutorUser(t),"tutor");
  assert.equal((await ok(x.profile.getTutorProfile())).ratingCount,before.ratingCount+1);
  assert.equal(x.store.snapshot().notifications.filter(n=>n.target.reviewId===result.review.id).length,1);
});
test("T22 duplicate and invalid reviews rejected",async () => {
  const x = setup();
  await fails(x.review.createReview({...review,stars:3.5}),"VALIDATION_ERROR");
  await fails(x.review.createReview({...review,sessionId:sid}),"INVALID_STATE");
  await ok(x.review.createReview(review));
  await fails(x.review.createReview({...review,requestId:"again"}),"ALREADY_REVIEWED");
});
test("T23 absent party, pending appeal, no automatic penalty",async () => {
  const x = setup();
  x.store.setTime(first.startAt);
  await ok(x.attendance.checkIn(attempt("in")));
  const op = {requestId:"absent",sessionId:sid,reason:"tutor_absent",description:"Không liên hệ được",evidenceIds:["img"]};
  x.store.setTime(shift(first.startAt,15));
  await fails(x.appeal.createAppeal(op),"TOO_EARLY");
  x.store.setTime(shift(first.startAt,16));
  const scores = x.store.snapshot().scores;
  const result = await ok(x.appeal.createAppeal(op));
  assert.equal(result.session.state,"ended_for_absence");
  assert.equal((await ok(x.appeal.getAppealDetail(result.appeal.id))).appeal.status,"pending");
  assert.deepEqual(x.store.snapshot().scores,scores);
  await fails(x.attendance.checkOut(attempt("out")),"INVALID_STATE");
  check(x.store.snapshot());
});
test("T24 send, sort, unread from receiver and read through message",async () => {
  const x = setup();
  const id = "conversation-001";
  const send = {conversationId:id, requestId:"send",text:"Mình vừa tới rồi."};
  await fails(x.chat.sendText({...send,text:"  "}),"VALIDATION_ERROR");
  const msg = await ok(x.chat.sendText(send));
  assert.equal((await ok(x.chat.listSaved({mode:"learner"}))).items[0].id,id);
  x.store.setSession(tutorUser(first.tutorId),"tutor");
  const conv = await ok(x.chat.getConversation(id,"tutor"));
  assert.equal(conv.lastMessageText,send.text);
  assert.equal(conv.unreadCount,1);
  assert.equal((await ok(x.chat.listMessages(id))).items.at(-1).id,msg.id);
  assert.equal((await ok(x.chat.markRead({conversationId:id,requestId:"read",throughMessageId:msg.id}))).unreadCount,0);
  assert.equal((await ok(x.chat.listSaved({mode:"tutor",query:"nhat nam"}))).items[0].id,id);
});
test("T25 notification access and mark all scoped by mode",async () => {
  const x = setup();
  const before = x.store.snapshot().notifications.filter(n=>n.mode==="tutor");
  const mode = "learner";
  const rows = (await ok(x.notification.listNotifications({mode,readStatus:"unread"}))).items;
  assert(rows.length>0);
  await ok(x.notification.markRead({mode,notificationId:rows[0].id,requestId:"read"}));
  await fails(x.notification.markAllRead({mode:"tutor",requestId:"bad"}),"FORBIDDEN");
  await ok(x.notification.markAllRead({mode,requestId:"all"}));
  assert.equal(await ok(x.notification.getUnreadCount(mode)),0);
  assert.deepEqual(x.store.snapshot().notifications.filter(n=>n.mode==="tutor"),before);
});
test("T26 offline, network, per-operation error, not found, empty",async () => {
  const x = setup();
  const cfg = x.store.config;
  cfg.offline = true;
  await fails(x.booking.createBooking(input()),"OFFLINE");
  cfg.offline = false;
  cfg.networkError = true;
  await fails(x.booking.createBooking(input()),"NETWORK_ERROR");
  cfg.networkError = false;
  cfg.errors["booking.createBooking"] = "UNKNOWN_ERROR";
  await fails(x.booking.createBooking(input()),"UNKNOWN_ERROR");
  await fails(x.booking.getBookingDetail("absent"),"NOT_FOUND");
  assert.equal(x.store.snapshot().bookings.length,60);
  assert.deepEqual(await ok(x.discovery.searchTutors({...filter,query:"xyzxyz"})),{items:[],nextCursor:null});
});
test("T27 reset restores state, clock, session and retry ledger",async () => {
  const x = setup();
  const initial = x.store.snapshot();
  await accept(x);
  x.store.setTime(first.endAt);
  x.store.reset();
  assert.deepEqual(x.store.snapshot(),initial);
  assert.equal(x.store.currentUserId,demo);
  assert.equal(x.store.now(),seed.referenceTime);
  await accept(x);
  assert.equal(x.store.snapshot().sessions.length,41);
});
test("T28 no input, output or store aliasing",async () => {
  const x = setup();
  const y = setup();
  const initial = y.store.snapshot();
  const b = await ok(x.booking.createBooking(input()));
  b.meetingPlace.label = "changed";
  x.store.snapshot().accounts[0].fullName = "changed";
  assert.equal((await ok(x.booking.getBookingDetail(b.id))).meetingPlace.label,first.meetingPlace.label);
  assert.equal((await ok(x.auth.getCurrentAccount())).fullName,seed.demoAccount.fullName);
  assert.deepEqual(y.store.snapshot(),initial);
  assert.equal(JSON.stringify(seed),pristine);
  x.store.reset();
  assert.deepEqual(x.store.snapshot(),initial);
});
test("T29 all 15 contracts and 56 methods enumerated from TS AST",() => {
  const api = createMockServices(createMockStore({referenceTime,delay:0}));
  const folder = __dirname+"/../src/services/contracts/";
  let count = 0;
  for (const file of fs.readdirSync(folder).filter(s=>s.endsWith(".contract.ts"))) {
    const source = ts.createSourceFile(file,fs.readFileSync(folder+file,"utf8"),ts.ScriptTarget.Latest);
    const service = api[file.split(".")[0]];
    for (const node of source.statements.filter(ts.isInterfaceDeclaration)) {
      for (const method of node.members.filter(ts.isMethodSignature)) {
        assert.equal(typeof service[method.name.text],"function",file+"."+method.name.text);
        count++;
      }
    }
  }
  assert.equal(Object.keys(api).length,15);
  assert.equal(count,56);
});
test("T30 runtime integrity after multiple writes, unaffected seed validator",async () => {
  const x = setup();
  await accept(x);
  x.store.resetSession();
  await ok(x.review.createReview(review));
  await ok(x.chat.sendText({conversationId:"conversation-001",text:"Hẹn gặp lại",requestId:"new"}));
  const db = x.store.snapshot();
  assert.equal(db.bookings.length,61);
  assert.equal(db.reviews.length,19);
  check(db);
  db.sessions.push({...db.sessions[0],id:"duplicate-session"});
  assert.equal(validateMockStore(db).valid,false);
  assert.equal(validateMockData(seed).valid,true);
});

test("A01 auth registration, resend, verification, reset, logout, no passwords persisted",async () => {
  const x = setup();
  await ok(x.auth.logout());
  await fails(x.auth.getCurrentAccount(),"UNAUTHORIZED");
  const form = { fullName:"An Nhiên",email:"new@example.com",phone:"0900000123",password:"fixture-only-input" };
  const otp = await ok(x.auth.register({...form,requestId:"reg"}));
  const resend = {challengeId:otp.id,requestId:"again"};
  await fails(x.auth.resendOtp(resend),"TOO_EARLY");
  x.store.setTime(otp.resendAt);
  const latest = await ok(x.auth.resendOtp(resend));
  const verify = {challengeId:latest.id,requestId:"verify",otp:demoOtp};
  await fails(x.auth.verifyOtp({...verify,otp:"wrong"}),"VALIDATION_ERROR");
  await ok(x.auth.verifyOtp(verify));
  await ok(x.auth.login(form));
  assert.equal((await ok(x.auth.getCurrentAccount())).fullName,form.fullName);
  assert.equal(await ok(x.profile.getTutorProfile()),null);
  await ok(x.profile.changePassword({requestId:"pwd",currentPassword:form.password,newPassword:"demo-new"}));
  await ok(x.auth.logout());
  const recovery = await ok(x.auth.forgotPassword({requestId:"lost",phone:form.phone}));
  const proof = await ok(x.auth.verifyOtp({...verify,challengeId:recovery.id,requestId:"verify-reset"}));
  const reset = {requestId:"reset",challengeId:recovery.id,resetProof:proof.resetProof,newPassword:"demo-reset"};
  await ok(x.auth.resetPassword(reset));
  await fails(x.auth.resetPassword({...reset,requestId:"again"}),"INVALID_STATE");
  assert(!JSON.stringify(x.store.snapshot()).includes(form.password));
  check(x.store.snapshot());
});
test("A02 tutor onboarding, verification resubmission, no automatic badge",async () => {
  const x = setup();
  x.store.setSession("user-025");
  const p = seed.tutorProfiles[0];
  const saved = await ok(x.profile.saveTutorProfile({...p,requestId:"activate",hourlyRateVnd:180000}));
  assert.equal(saved.userId,"user-025");
  x.store.setMode("tutor");
  assert.equal(await ok(x.verification.getLatest()),null);
  assert.equal((await ok(x.verification.submitVerification({requestId:"submit",assetIds:["photo-25"]}))).status,"pending");
  x.store.setSession("user-020","tutor");
  const old = await ok(x.verification.getLatest());
  assert.equal(old.status,"rejected");
  const n = await ok(x.verification.submitVerification({requestId:"resubmit",assetIds:["photo-20"],expectedVersion:old.version}));
  assert.equal(n.status,"pending");
  assert.equal((await ok(x.verification.getLatest())).id,n.id);
  await fails(x.verification.submitVerification({requestId:"double",assetIds:["another"]}),"INVALID_STATE");
  x.store.resetSession();
  assert.equal((await ok(x.discovery.getTutorDetail(saved.id))).verified,false);
  assert((await ok(x.discovery.searchTutors(filter))).items.some(t=>t.tutorId===n.tutorId && !t.verified));
  x.store.setMode("tutor");
  assert.equal((await ok(x.verification.getLatest())).status,"approved");
  check(x.store.snapshot());
});
test("A03 weekly adjacency, rollback, stale versions and account conflicts across modes",async () => {
  const x = setup();
  x.store.setMode("tutor");
  const original = await ok(x.availability.listWeekly("tutor-001"));
  const slot = { weekday:local(first.startAt).weekday,startMinute:1080,endMinute:1140 };
  const change = {requestId:"hours",slots:[slot,{...slot,startMinute:1139,endMinute:1260}],expectedVersion:original.version};
  const before = x.store.snapshot();
  await fails(x.availability.saveWeekly(change),"SLOT_CONFLICT");
  assert.deepEqual(x.store.snapshot(),before);
  change.slots[1].startMinute = 1140;
  await ok(x.availability.saveWeekly(change));
  await fails(x.availability.saveWeekly({...change,requestId:"stale"}),"INVALID_STATE");
  x.store.setSession("user-040");
  const date = local(first.startAt).date;
  const slots = await ok(x.availability.getAvailableDate({date,tutorId:"tutor-001"}));
  assert(!slots.some(s=>s.startAt<first.endAt && first.startAt<s.endAt));
  await fails(x.booking.createBooking({...input(),startAt:first.startAt,durationMinutes:60,tutorId:"tutor-001"}),"SLOT_CONFLICT");
  check(x.store.snapshot());
});
test("A04 technical and incorrect review appeals never trigger an absence",async () => {
  const x = setup();
  x.store.setTime(first.endAt);
  const op = {sessionId:sid,description:"Đề nghị đối chiếu",evidenceIds:["a","b","c","d","e"]};
  const submit = reason => x.appeal.createAppeal({...op,reason,requestId:reason});
  await fails(x.appeal.createAppeal({...op,evidenceIds:[...op.evidenceIds,"f"],reason:"gps_error",requestId:"six"}),"VALIDATION_ERROR");
  for(const reason of ["gps_error","missed_check_in"]) assert.equal((await ok(submit(reason))).session.state,"confirmed");
  await ok(x.attendance.checkIn(attempt("late-check-in")));
  assert.equal((await ok(submit("missed_check_out"))).session.state,"in_progress");
  x.store.setMode("tutor");
  const r = seed.reviews[0];
  const dispute = {...op,reason:"incorrect_review",sessionId:r.sessionId,reviewId:r.id,requestId:"dispute"};
  await fails(x.appeal.createAppeal({...dispute,reviewId:seed.reviews[1].id}),"VALIDATION_ERROR");
  assert.equal((await ok(x.appeal.createAppeal(dispute))).session.state,"completed");
  assert.equal((await ok(x.review.getReview(r.id))).canAppeal,false);
  check(x.store.snapshot());
});
test("A05 environment selection never falls back to mocks in production",async () => {
  const { createServices } = require("../src/services");
  const old = {...process.env};
  try {
    process.env.NODE_ENV = "test";
    delete process.env.EXPO_PUBLIC_USE_MOCK;
    await assert.rejects(createServices(),/API adapter/);
    process.env.EXPO_PUBLIC_USE_MOCK = "true";
    assert.equal(typeof (await createServices()).auth.login,"function");
    process.env.NODE_ENV = "production";
    await assert.rejects(createServices(),/API adapter/);
  } finally {
    for (const k of ["NODE_ENV","EXPO_PUBLIC_USE_MOCK"]) {
      if (old[k]===undefined) delete process.env[k];
      else process.env[k]=old[k];
    }
  }
});
test("A06 capability refreshed after contention, price snapshot and banner removal",async () => {
  const x = setup();
  const pending = await ok(x.booking.createBooking(input()));
  x.store.setSession("user-039");
  const rival = await request(x);
  await ok(x.booking.acceptBooking({requestId:"competitor",bookingId:rival.id}));
  assert.equal((await ok(x.booking.getBookingDetail(pending.id))).canAccept,false);
  const t = await ok(x.profile.getTutorProfile());
  await ok(x.profile.saveTutorProfile({...t,requestId:"fee",hourlyRateVnd:t.hourlyRateVnd+10000}));
  assert.equal((await ok(x.booking.getBookingDetail(pending.id))).rateSnapshotVnd,pending.rateSnapshotVnd);
  x.store.resetSession();
  const thread = () => ok(x.chat.getConversation("conversation-001","learner"));
  assert.equal((await thread()).upcomingSession.sessionId,sid);
  await ok(x.session.cancelSession({sessionId:sid,requestId:"cancel"}));
  assert.equal((await thread()).upcomingSession,null);
  check(x.store.snapshot());
});

test("A07 role changes cannot replay private replies or commit pending work",async () => {
  const x = setup();
  const b = await request(x);
  const op = {bookingId:b.id,requestId:"accept"};
  await ok(x.booking.acceptBooking(op));
  const inbox = await ok(x.notification.listNotifications({mode:"tutor"}));
  assert.equal(inbox.items.find(n=>n.target.bookingId===b.id).body,"Đã nhận lớp");
  x.store.setMode("learner");
  await fails(x.booking.acceptBooking(op),"FORBIDDEN");
  x.store.config.delay = 5;
  const update = x.profile.updateAccount({requestId:"switch",fullName:"Đổi nhầm người"});
  x.store.resetSession();
  await fails(update,"UNAUTHORIZED");
  assert.equal((await ok(x.auth.getCurrentAccount())).fullName,seed.demoAccount.fullName);
  check(x.store.snapshot());
});
