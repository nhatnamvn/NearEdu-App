const test = require("node:test");
const assert = require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {loadTutorProfile}=require("../src/features/profile/tutorProfile");
const {loadSetup,initialDraft,setupInput}=require("../src/features/tutor/utils/setup");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {restricted,scoreLabel}=require("../src/features/profile/account");
async function ok(call){ const r=await call; assert.equal(r.ok,true,r.error?.code); return r.data; }
function fixture(){
  const store=createMockStore({delay:0,referenceTime:"2026-12-21T09:00:00+07:00"});
  const api=createMockServices(store), db=store.snapshot();
  store.setSession("user-002","tutor");
  return {store,api,db,load:()=>ok(loadTutorProfile(api)),setup:()=>ok(loadSetup(api,()=>true))};
}

test("F1 TC01–10,106 · session, mode, owner, missing vs incomplete and transport",async()=>{
  const {store,api,db,load}=fixture();
  const {account,tutor}=await load();
  assert.equal(account.id,"user-002");
  assert.notEqual(tutor.id,account.id);
  assert.equal(account.id,tutor.userId);
  assert.deepEqual(store.snapshot(),db);
  store.setSession(account.id);
  assert.equal((await loadTutorProfile(api)).error.code,"FORBIDDEN");
  store.setSession(null);
  assert.equal((await loadTutorProfile(api)).error.code,"UNAUTHORIZED");
  store.setSession("user-025","tutor");
  assert.equal((await load()).tutor,null);
  const foreign={...api,profile:{getTutorProfile:async()=>({ok:true,data:tutor})}};
  assert.equal((await loadTutorProfile(foreign)).error.code,"FORBIDDEN");
  store.setSession(account.id,"tutor");
  await ok(store.run("profile.getTutorProfile",({db})=>{delete db.tutors.find(t=>t.id===tutor.id).activatedAt;}));
  assert.equal((await load()).tutor.activatedAt,undefined);
  store.config.offline=true;
  assert.equal((await loadTutorProfile(api)).error.code,"OFFLINE");
});

test("F2 TC23–36 · global completion and public stars across views, repeated reads",async()=>{
  const {store,api,db,load}=fixture();
  const {tutor}=await load();
  const ids=db.bookings.filter(b=>b.tutorId===tutor.id && b.status==="accepted").map(b=>b.id);
  const done=db.sessions.filter(s=>ids.includes(s.bookingId)&&s.state==="completed"&&!s.absentMode);
  assert.ok(done.length);
  await ok(store.run("profile.getTutorProfile",({db})=>{
    db.reviews.push({...db.reviews[0],tutorId:tutor.id,sessionId:"invalid"});
    db.scores.tutors.find(s=>s.userId===tutor.userId).score=0;
    db.scores.tutors.find(s=>s.userId===tutor.userId).canAccept=false;
  }));
  const refreshed=(await load()).tutor;
  assert.equal(refreshed.ratingCount,tutor.ratingCount);
  assert.equal(refreshed.completedSessionCount,done.length);
  assert.equal((await ok(api.booking.getIncomingRequests())).counts.taught,done.length);
  assert.ok(restricted(refreshed.tutorReputation));
  assert.equal(scoreLabel(4.5),"4,5/5");
  assert.deepEqual(store.snapshot().scores.learners,db.scores.learners);
  store.setSession("user-025");
  assert.equal((await api.discovery.getTutorDetail(tutor.id)).error.code,"FORBIDDEN");
  await ok(store.run("profile.getTutorProfile",({db:state})=>{state.scores=db.scores;}));
  const detail=await ok(api.discovery.getTutorDetail(tutor.id));
  for(const k of ["completedSessionCount","ratingAverage","ratingCount"])assert.equal(detail[k],tutor[k]);
  assert.ok(!("tutorReputation" in detail));
  store.setSession(tutor.userId,"tutor");
  await ok(store.run("profile.getTutorProfile",({db})=>{db.reviews=[];}));
  assert.equal((await load()).tutor.ratingAverage,null);
  assert.equal((await load()).tutor.ratingCount,0);
});

test("F3 TC37–49,54–72,79–81,90,107–115 · atomic edit, retry, two accounts, immutable history",async()=>{
  const {store,api,db,load,setup}=fixture();
  const before=await load(), data=await setup(), draft=initialDraft(data);
  const added=data.subjects.find(s=>!draft.subjectIds.includes(s.id)).id;
  const change={...draft,fee:"200000",bio:"Ôn thi theo chủ đề",school:"Đại học Mở",subjectIds:[added],
    area:{...db.locations[1],label:"Khu A"},slots:[{weekday:2,startMinute:480,endMinute:600}]};
  const input=setupInput(data,change,"edit");
  const save=()=>api.profile.saveTutorProfile(input);
  store.config.errors["availability.saveWeekly"]="NETWORK_ERROR";
  assert.equal((await save()).error.code,"NETWORK_ERROR");
  assert.deepEqual(store.snapshot(),db);
  delete store.config.errors["availability.saveWeekly"];
  const [a,b]=await Promise.all([ok(save()),ok(save())]);
  assert.deepEqual(a,b);
  const next=await setup();
  await ok(api.profile.saveTutorProfile(setupInput(next,{...initialDraft(next),area:{...change.area,label:"Khu B"}},"move")));
  const after=await load(), snapshot=store.snapshot();
  assert.equal(snapshot.locations.length,db.locations.length+1);
  assert.deepEqual(before.verification,after.verification);
  for(const k of ["id","userId","accepting","tutorReputation","ratingCount","completedSessionCount"])assert.deepEqual(after.tutor[k],before.tutor[k]);
  for(const k of ["accounts","bookings","sessions","reviews","appeals","attendance","verifications","reputationEvents","center"])assert.deepEqual(snapshot[k],db[k]);
  assert.equal(snapshot.tutors.length,db.tutors.length);
  assert.deepEqual(validateMockStore(snapshot).errors,[]);
  store.setSession("user-025");
  const detail=await ok(api.discovery.getTutorDetail(a.id));
  assert.equal(detail.hourlyRateVnd,200000);
  assert.equal(detail.bio,change.bio);
  assert.deepEqual(detail.subjects.map(s=>s.id),[added]);
  assert.equal(detail.location.label,"Khu B");
  assert.equal((await ok(api.availability.listWeekly(a.id))).slots.length,1);
  const search=subjectIds=>ok(api.discovery.searchTutors({center:detail.location.approximatePoint,radiusM:5000,subjectIds,limit:50}));
  assert.ok((await search([added])).items.some(t=>t.tutorId===a.id&&t.distanceM===0));
  assert.ok(!(await search([draft.subjectIds[0]])).items.some(t=>t.tutorId===a.id));
});

test("F4 TC83–89,105,110–111 · latest decision, privacy and stale response",async()=>{
  const {api,store,load}=fixture();
  const {tutor}=await load();
  for(const status of ["approved","rejected","pending",undefined]){
    await ok(store.run("verification.getLatest",({db})=>{
      db.verifications=db.verifications.filter(v=>v.tutorId!==tutor.id);
      if(status) db.verifications.push({status,tutorId:tutor.id,documents:[{}],rejectionReason:"Ảnh mờ"});
    }));
    const {verification}=await load();
    assert.equal(verification?.status,status);
    assert.equal(verification?.rejectionReason,status==="rejected"?"Ảnh mờ":undefined);
    assert.ok(!verification || !("documents" in verification));
  }
  store.config.delay=5;
  const pending=loadTutorProfile(api);
  store.setSession("user-025","tutor");
  assert.equal((await pending).error.code,"UNAUTHORIZED");
  assert.equal((await load()).tutor,null);
});

test("F5 TC49–57,64,79–82 · real setup input, quote change and confirmed snapshot",async()=>{
  const {store,api,db,setup}=fixture();
  async function edit(fee,subjectIds){
    const data=await setup();
    const draft={...initialDraft(data),fee,subjectIds,slots:[{weekday:2,startMinute:480,endMinute:780}]};
    return ok(api.profile.saveTutorProfile(setupInput(data,draft,"rate-"+fee)));
  }
  const a=await edit("180000",["subject-016","subject-026"]);
  const at=m=>require("../src/mocks/utils/mockClock").mockClock("2026-12-21").at(8,m);
  const book=(requestId,minute,expectedRateVnd,subjectId="subject-016")=>api.booking.createBooking({
    requestId,tutorId:a.id,subjectId,expectedRateVnd,durationMinutes:90,startAt:at(minute),meetingPlace:db.bookings[0].meetingPlace});
  store.setSession("user-025");
  const first=await ok(book("first",480,180000,"subject-026"));
  assert.equal(first.quotedVnd,270000);
  store.setSession(a.userId,"tutor");
  await ok(api.booking.acceptBooking({bookingId:first.id,requestId:"confirm"}));
  const old=store.snapshot();
  await edit("200000",["subject-016"]);
  store.setSession("user-025");
  assert.equal((await book("stale",600,180000)).error.code,"PRICE_CHANGED");
  assert.equal((await book("removed",600,200000,"subject-026")).ok,false);
  assert.equal((await book("busy",510,200000)).ok,false);
  assert.equal((await ok(book("new",600,200000))).quotedVnd,300000);
  assert.equal((await ok(api.booking.getBookingDetail(first.id))).quotedVnd,270000);
  assert.deepEqual(store.snapshot().sessions,old.sessions);
  assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
});

test("F6 TC17–22,94–105,110 · identity shared, paused preference, stale save and round trips",async()=>{
  const {store,api,db,load,setup}=fixture();
  const {account,tutor}=await load();
  await ok(api.profile.saveTutorProfile({tutorId:tutor.id,expectedVersion:tutor.version,accepting:false,requestId:"pause"}));
  const {saveDraft,draftFor,checkMode}=require("../src/features/profile/account");
  const fullName="Lê Minh Ngọc",avatarUrl="file:///test-avatar.png";
  await ok(saveDraft(api.profile,account,{...draftFor(account),fullName,avatarUrl}));
  const data=await setup();
  const input=setupInput(data,{...initialDraft(data),bio:"Ôn tập"},"edit-paused");
  await ok(api.profile.saveTutorProfile(input));
  for(let i=0;i<3;i++){
    store.setMode((await ok(checkMode(api,"learner",account.id))).mode);
    const me=(await ok(api.profile.getMyProfile())).account;
    assert.equal(me.fullName,fullName);
    assert.equal(me.avatarUrl,avatarUrl);
    assert.equal((await loadTutorProfile(api)).error.code,"FORBIDDEN");
    assert.equal((await api.profile.saveTutorProfile(input)).error.code,"FORBIDDEN");
    store.setMode((await ok(checkMode(api,"tutor",account.id))).mode);
    const current=await load();
    assert.equal(current.tutor.id,tutor.id);
    assert.equal(current.tutor.accepting,false);
    assert.equal(current.account.id,account.id);
  }
  const latest=await setup();
  store.config.delay=5;
  const stale=api.profile.saveTutorProfile(setupInput(latest,{...initialDraft(latest),bio:"Stale"},"late"));
  store.setSession("user-001","tutor");
  assert.equal((await stale).error.code,"UNAUTHORIZED");
  const other=await load();
  assert.equal(other.account.fullName,db.accounts[0].fullName);
  assert.equal(other.tutor.tutorReputation.score,4.5);
  const end=store.snapshot();
  assert.equal(end.tutors.find(t=>t.id===tutor.id).bio,"Ôn tập");
  for(const k of ["sessions","attendance","appeals","bookings","reviews","scores"])assert.deepEqual(end[k],db[k]);
});
