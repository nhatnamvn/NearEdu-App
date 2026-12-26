const test = require("node:test");
const assert = require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);

const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {rateAllowed,teachingArea,slotIssue}=require("../src/services/tutorRules");
const {bookingQuote,bookingDurations}=require("../src/services/bookingRules");
const {starts}=require("../src/features/booking/utils/booking");
const {findSubjects,toggle}=require("../src/features/discovery/utils/filters");
const {formatMarker}=require("../src/features/discovery/utils/format");
const {loadWeek,timeRange}=require("../src/features/tutor/utils/tutorDetail");
const {displayFee,loadSetup,initialDraft,setupInput,validateSetup,replaceSlot,selectPhoto}=require("../src/features/tutor/utils/setup");
const {permissionState,currentFix}=require("../src/services/deviceLocation");
const {distanceM}=require("../src/mocks/data/locations");
const {destination}=require("../src/features/auth/utils/destination");
const {checkMode}=require("../src/features/profile/account");
async function ok(call){const r=await call;assert.equal(r.ok,true,r.error?.code);return r.data;}
async function fails(call,code="VALIDATION_ERROR"){assert.equal((await call).error?.code,code);}
const slot=(startMinute,endMinute,weekday=2)=>({weekday,startMinute,endMinute});
const photo={localUri:"file:///test-icon.png",source:"library",kind:"student_card"};
const referenceTime="2026-12-21T09:00:00+07:00";
function fixture(id="user-025"){
  const store=createMockStore({delay:0,referenceTime});
  const api=createMockServices(store),db=store.snapshot(),center=db.locations[1].approximatePoint;
  store.setSession(id,"tutor");
  const input={expectedUserId:id,expectedTutorId:null,school:"  Đại học Công nghệ  ",major:"Toán",
    bio:"Dạy Toán\nÔn tập theo chủ đề.",hourlyRateVnd:150000,accepting:true,subjectIds:["subject-016","subject-026"],
    slots:[slot(480,720),slot(840,960),slot(1020,1260,6)],area:teachingArea(center,"Khu đại học"),photo};
  let serial=0;
  const save=(extra={})=>api.profile.saveTutorProfile({...input,requestId:"setup"+ ++serial,...extra});
  const load=()=>ok(loadSetup(api,()=>true));
  const search=async options=>(await ok(api.discovery.searchTutors({center,radiusM:5000,subjectIds:[],...options}))).items;
  const verify=()=>assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
  return {store,api,input,save,db,center,search,load,verify};
}

test("A1 TC01–06,09–11,13–15,69,71–77 · one owner, retry, edit, navigation",async()=>{
  const {store,api,db,save,load,verify}=fixture();
  const data=await load(),draft=initialDraft(data);
  assert.equal(data.tutor,null);
  assert.equal(draft.accepting,false);
  assert.equal(draft.fee,"");
  assert.deepEqual(draft.slots,[]);
  assert.deepEqual(store.snapshot(),db);
  assert.equal(data.subjects.length,30);
  const [a,b]=await Promise.all([ok(save({requestId:"same"})),ok(save({requestId:"same"}))]);
  assert.equal(a.id,b.id);
  assert.notEqual(a.id,a.userId);
  assert.equal(a.userId,store.currentUserId);
  assert.equal(a.school,"Đại học Công nghệ");
  assert.equal(a.bio,"Dạy Toán\nÔn tập theo chủ đề.");
  assert.ok(a.activatedAt);
  await fails(save(),"INVALID_STATE");
  const loaded=await load();
  const updated=await ok(api.profile.saveTutorProfile(setupInput(loaded,{...initialDraft(loaded),major:"Toán học"},"edit")));
  assert.equal(updated.id,a.id);
  assert.equal(updated.major,"Toán học");
  const state=store.snapshot();
  assert.equal(state.tutors.length,db.tutors.length+1);
  assert.equal(state.verifications.length,db.verifications.length+1);
  for(const k of ["bookings","sessions","accounts","reviews","appeals","attendance","reputationEvents"])assert.deepEqual(state[k],db[k]);
  assert.equal(destination("signedIn","tutor",!!updated.activatedAt),"tutor");
  assert.equal((await ok(checkMode(api,"learner"))).mode,"learner");
  assert.equal((await ok(api.auth.getCurrentAccount())).id,a.userId);
  verify();
});

test("A2 TC07–09,66,75,76 · unfinished and paused profiles, wrong actor, version and mode",async()=>{
  const x=fixture("user-020");
  await ok(x.store.run("profile.getTutorProfile",c=>{delete c.db.tutors[19].activatedAt;}));
  const data=await x.load(),draft=initialDraft(data);
  assert.equal(draft.school,x.db.tutors[19].school);
  assert.equal(draft.accepting,false);
  assert.equal(data.verification.status,"rejected");
  assert.ok(data.verification.rejectionReason);
  const input=setupInput(data,{...draft,photo},"resume");
  const save=()=>x.api.profile.saveTutorProfile(input);
  x.store.setMode("learner");await fails(save(),"FORBIDDEN");
  x.store.setSession("user-002","tutor");await fails(save(),"FORBIDDEN");
  x.store.setSession("user-020","tutor");
  await fails(x.api.profile.saveTutorProfile({...input,weeklyVersion:"stale"}),"INVALID_STATE");
  const result=await ok(save());
  assert.equal(result.id,data.tutor.id);
  assert.equal(result.accepting,false);
  assert.equal(x.store.snapshot().tutors.length,x.db.tutors.length);
  assert.equal((await x.load()).verification.status,"pending");
  assert.deepEqual(x.store.snapshot().verifications.slice(0,-1),x.db.verifications);
  x.verify();
});

test("A3 TC12,15–20,22–27,34,70 · form and transaction validation",async()=>{
  const x=fixture(),d=initialDraft(await x.load());
  assert.ok(validateSetup(d,x.db.subjects).area);
  for(const f of [{school:" "},{major:" "},{bio:"\n"},{subjectIds:[]},{subjectIds:["missing"]},
    {subjectIds:["subject-001","subject-001"]},{area:undefined},{photo:{...photo,localUri:"data:image/jpeg;base64,"}}])
    await fails(x.save(f));
  for(const value of [0,-1,NaN,Infinity,150001,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER+1,2**52]){
    assert.equal(rateAllowed(value),false);
    await fails(x.save({hourlyRateVnd:value}));
  }
  assert.equal(displayFee("150000"),"150.000");
  assert.deepEqual(bookingDurations.map(n=>bookingQuote(150000,n)),[150000,225000,300000,375000]);
  assert.equal(findSubjects(x.db.subjects,"Giai tich").length,2);
  const ids=toggle(toggle([],"subject-016"),"subject-026");
  assert.deepEqual(ids,x.input.subjectIds);
  assert.deepEqual(x.store.snapshot(),x.db);
  assert.deepEqual((await ok(x.save({subjectIds:toggle(ids,"subject-016")}))).subjectIds,["subject-026"]);
});

test("A4 TC30–37 · location permissions, no geocoder, manual fallback and boundaries",async()=>{
  const x=fixture();
  const device={hasServicesEnabledAsync:async()=>true,getForegroundPermissionsAsync:async()=>({granted:false,status:"denied",canAskAgain:true}),
    getCurrentPositionAsync:async()=>({coords:x.center})};
  assert.equal(await permissionState(device),"denied");
  const manual=teachingArea(x.center);
  const gps=teachingArea((await currentFix(device,3)).coords);
  assert.deepEqual(gps,manual);
  assert.ok(manual.label && teachingArea({latitude:-90,longitude:180}));
  for (const [latitude,longitude] of [[91,0],[0,-181],[Infinity,1],[1,NaN]]) {
    const point={latitude,longitude};
    assert.equal(teachingArea(point),undefined);
    await fails(x.save({area:{approximatePoint:point,label:"Khu A"}}));
  }
  const t=await ok(x.save({area:manual}));
  assert.deepEqual(x.store.snapshot().center,x.db.center);
  assert.deepEqual(x.store.snapshot().bookings,x.db.bookings);
  x.store.setSession("user-001");
  const item=(await x.search()).find(row=>row.tutorId===t.id);
  assert.equal(item.distanceM,distanceM(x.center,manual.approximatePoint));
});

test("A5 TC38–52 · weekly slots and UTC+7",async()=>{
  const x=fixture(),base=slot(480,600);
  for(const times of [[480,480],[600,480],[-1,30],[0,1441],[NaN,600],[481.5,600]]) {
    await fails(x.save({slots:[slot(...times)]}));
  }
  for(const times of [[480,600],[450,510],[540,660],[420,660],[510,570]]) {
    const slots=[base,slot(...times)];
    assert.equal(slotIssue(slots),"overlap");
    await fails(x.save({slots}),"SLOT_CONFLICT");
  }
  const slots=[slot(780,900,5),slot(600,720),base,slot(360,480)];
  const t=await ok(x.save({slots}));
  const week=await ok(x.api.availability.listWeekly(t.id));
  assert.deepEqual(week.slots.map(s=>s.startMinute),[360,480,600,780]);
  assert.equal(slotIssue(replaceSlot(slots,2,base)),undefined);
  assert.equal(replaceSlot(slots,2).length,3);
  const rows=await ok(x.api.availability.getAvailableDate({tutorId:t.id,date:"2026-12-22"}));
  assert.equal(rows[0].startAt,"2026-12-21T23:00:00.000Z");
  assert.equal(timeRange(rows[0]),"06:00–08:00");
  x.verify();
});

test("A6 TC21,28,36,53–56,89 · historical snapshots and dual-role conflicts",async()=>{
  const x=fixture("user-001");
  const data=await x.load();
  const input=setupInput(data,{...initialDraft(data),slots:[slot(1020,1260),slot(960,1260,6)],subjectIds:["subject-030"],
    fee:"170000",area:teachingArea(x.center)},"change");
  const t=await ok(x.api.profile.saveTutorProfile(input));
  assert.equal(t.hourlyRateVnd,170000);
  x.store.setSession("user-040");
  const free=date=>ok(x.api.availability.getAvailableDate({tutorId:t.id,date}));
  assert.deepEqual((await free("2026-12-22")).map(timeRange),["17:00–18:00","19:00–21:00"]);
  assert.deepEqual((await free("2026-12-26")).map(timeRange),["16:00–18:00","19:30–21:00"]);
  assert.equal(starts(await free("2026-12-22"),120,Date.parse(referenceTime)).length,1);
  for(const key of ["bookings","sessions","attendance","scores"])assert.deepEqual(x.store.snapshot()[key],x.db[key]);
  x.verify();
});

test("A7 TC58–65,67,68 · private verification, resubmit guard and badge",async()=>{
  const x=fixture();
  const other={...photo,localUri:"file:///other.png",kind:"degree"};
  assert.equal(selectPhoto(undefined,photo),photo);
  assert.equal(selectPhoto(photo,undefined),photo);
  assert.equal(selectPhoto(photo,other),other);
  const t=await ok(x.save());
  const data=await x.load();
  assert.equal(data.verification.status,"pending");
  assert.equal(data.verification.tutorId,t.id);
  assert.equal(data.verification.documents[0].kind,photo.kind);
  const before=x.store.snapshot();
  await fails(x.api.profile.saveTutorProfile(setupInput(data,{...initialDraft(data),photo:other},"repeat")),"INVALID_STATE");
  await fails(x.api.profile.updateAccount({requestId:"avatar",avatarUrl:photo.localUri}));
  assert.deepEqual(x.store.snapshot(),before);
  x.store.setSession("user-001");
  assert.equal((await ok(x.api.discovery.getTutorDetail("tutor-002"))).verified,true);
  const p=await ok(x.api.discovery.getTutorDetail(t.id));
  assert.equal(p.verified,false);
  assert.doesNotMatch(JSON.stringify([p,await x.search()]),/localUri|student_card|documents|file:|authorizedUri|email|phone|Reputation/);
  x.verify();
});

test("A8 TC29,37,55–57,64,67,78–89 · new tutor to discovery, detail, actual booking",async()=>{
  const x=fixture();
  x.store.setSession("user-001");
  for(const [radiusM,total] of [[2000,7],[5000,17],[10000,21]])assert.equal((await x.search({radiusM})).length,total);
  x.store.setSession("user-025","tutor");
  const t=await ok(x.save());
  x.store.setMode("learner");
  const visible=async f=>(await x.search(f)).some(row=>row.tutorId===t.id);
  assert.equal(await visible(),false);
  const request={requestId:"lesson",tutorId:t.id,subjectId:t.subjectIds[0],durationMinutes:90,
    startAt:"2026-12-22T08:00:00+07:00",meetingPlace:{point:x.center,label:"Thư viện"}};
  await fails(x.api.booking.createBooking(request),"FORBIDDEN");
  x.store.setSession("user-001");
  for(const f of [{subjectIds:["subject-026"]},{radiusM:2000},{priceRange:{minVnd:150000,maxVnd:150000}},
    {periods:["morning"]},{timeFilter:{weekday:2,from:"08:00",to:"10:00"}}])assert.ok(await visible(f));
  for(const f of [{subjectIds:["subject-001"]},{center:{latitude:0,longitude:0}},{priceRange:{maxVnd:149999}},
    {verifiedOnly:true},{timeFilter:{weekday:3,from:"08:00",to:"10:00"}}])assert.equal(await visible(f),false);
  const p=await ok(x.api.discovery.getTutorDetail(t.id,x.center));
  assert.equal(p.bio,t.bio);assert.equal(p.school,t.school);assert.equal(p.major,t.major);
  assert.equal(p.hourlyRateVnd,t.hourlyRateVnd);assert.equal(formatMarker(p.hourlyRateVnd),"150k/h");
  assert.deepEqual(p.subjects.map(s=>s.id),t.subjectIds);
  assert.equal(p.ratingCount,0);assert.equal(p.completedSessionCount,0);
  assert.equal(p.location.label,x.input.area.label);
  const days=await ok(loadWeek(x.api.availability,t.id,Date.parse(referenceTime)));
  assert.equal(days.length,7);
  assert.equal(starts(days[1].slots,90,Date.parse(referenceTime))[0],new Date(request.startAt).toISOString());
  await fails(x.api.booking.createBooking({...request,startAt:"2026-12-22T11:00:00+07:00"}),"SLOT_CONFLICT");
  const b=await ok(x.api.booking.createBooking(request));
  assert.equal(b.quotedVnd,225000);assert.equal(b.rateSnapshotVnd,150000);assert.equal(b.status,"pending");
  const after=x.store.snapshot();
  assert.deepEqual(after.sessions,x.db.sessions);assert.deepEqual(after.bookings.slice(1),x.db.bookings);
  x.verify();
});

test("A9 TC61,62,70,76,77,90 · atomic rollback, retry and restrictions",async()=>{
  for(const op of ["profile.saveTutorProfile","availability.saveWeekly","verification.submitVerification"]){
    const x=fixture();
    x.store.config.errors[op]="NETWORK_ERROR";
    const send=()=>x.save({requestId:"same",accepting:false});
    await fails(send(),"NETWORK_ERROR");
    assert.deepEqual(x.store.snapshot(),x.db);
    delete x.store.config.errors[op];
    const t=await ok(send());assert.deepEqual(await ok(send()),t);
    x.store.setSession("user-001");
    assert.ok(!(await x.search()).some(s=>s.tutorId===t.id));
    x.verify();
  }
  const x=fixture("user-024");
  const d=await x.load();
  const input=setupInput(d,initialDraft(d),"edit");
  await ok(x.api.profile.saveTutorProfile(input));
  const y=fixture();
  const t=await ok(y.save({photo:undefined,slots:[],accepting:false}));
  assert.ok(t.activatedAt);
  assert.equal((await y.load()).verification,null);
  y.verify();
});

test("A10 TC21,28,29,53,57,62,85,89 · pending quote survives removed subject or slot",async()=>{
  for (const removeSubject of [true,false]) {
    const x=fixture();
    const t=await ok(x.save());
    x.store.setSession("user-001");
    const b=await ok(x.api.booking.createBooking({requestId:"lesson",tutorId:t.id,subjectId:t.subjectIds[0],
      durationMinutes:90,startAt:"2026-12-22T08:00:00+07:00",meetingPlace:{point:x.center,label:"Thư viện"}}));
    x.store.setSession(t.userId,"tutor");
    assert.equal((await ok(x.api.booking.getBookingDetail(b.id))).canAccept,true);
    const data=await x.load(),before=x.store.snapshot();
    const change=removeSubject?{subjectIds:t.subjectIds.slice(1)}:{slots:x.input.slots.slice(1)};
    await ok(x.api.profile.saveTutorProfile(setupInput(data,{...initialDraft(data),...change,fee:"210000"},"edit")));
    const after=await ok(x.api.booking.getBookingDetail(b.id));
    assert.equal(after.canAccept,false);
    assert.equal(after.quotedVnd,225000);
    assert.equal(after.status,"pending");
    await fails(x.api.booking.acceptBooking({bookingId:b.id,requestId:"accept"}),removeSubject?"VALIDATION_ERROR":"SLOT_CONFLICT");
    for(const k of ["bookings","sessions","verifications","reputationEvents"])assert.deepEqual(x.store.snapshot()[k],before[k]);
    x.store.setSession("user-001");
    const detail=await ok(x.api.discovery.getTutorDetail(t.id));
    assert.equal(detail.hourlyRateVnd,210000);
    assert.deepEqual(detail.subjects.map(s=>s.id),change.subjectIds??t.subjectIds);
    x.verify();
  }
});

test("A11 TC06,08,65,76,77,90 · approved edit, expired session, stale form and offline retry",async()=>{
  const x=fixture("user-002"),d=await x.load();
  assert.equal(d.verification.status,"approved");
  const draft={...initialDraft(d),bio:"Dạy kèm đại số"};
  const update=()=>x.api.profile.saveTutorProfile(setupInput(d,draft,"retry"));
  x.store.config.offline=true;
  await fails(update(),"OFFLINE");
  x.store.config.offline=false;
  x.store.setSession(null);
  await fails(update(),"UNAUTHORIZED");
  assert.deepEqual(x.store.snapshot(),x.db);
  x.store.setSession("user-002","tutor");
  await ok(update());
  assert.deepEqual((await x.load()).verification,d.verification);
  await fails(x.api.profile.saveTutorProfile(setupInput(d,draft,"stale")),"INVALID_STATE");
  x.verify();
});


test("A12 · availability edit detects future confirmed and pending booking conflicts",()=>{
  const {findAvailabilityConflicts}=require("../src/features/tutor/utils/setup");
  const now=Date.parse("2026-12-26T10:00:00+07:00");
  // 2026-12-27 is Sunday (weekday 7), 08:00-09:30 -> 480..570
  const sunConfirmed={
    id:"s1",state:"confirmed",myStatus:"upcoming",subjectName:"Giải tích 1",
    participants:[{userId:"u1",mode:"learner",displayName:"Lê Thu Hà"}],
    booking:{learnerId:"u1",startAt:"2026-12-27T08:00:00+07:00",endAt:"2026-12-27T09:30:00+07:00"},
  };
  // Past session on 2026-12-25 should be ignored
  const pastSession={
    ...sunConfirmed,id:"s0",
    booking:{learnerId:"u1",startAt:"2026-12-25T08:00:00+07:00",endAt:"2026-12-25T09:30:00+07:00"},
  };
  // Pending request on Monday 2026-12-28 (weekday 1), 18:00-19:30 -> 1080..1170
  const monPending={
    id:"r1",status:"pending",subjectName:"Python",
    startAt:"2026-12-28T18:00:00+07:00",endAt:"2026-12-28T19:30:00+07:00",
    learner:{displayName:"Minh Anh"},
  };
  // Covered if weekday 7 (480..600) and weekday 1 (1080..1200) exist
  assert.equal(findAvailabilityConflicts([slot(480,600,7),slot(1080,1200,1)],[sunConfirmed,pastSession],[monPending],now).length,0);
  // Deleting Sunday and shrinking Monday to 18:30-20:00 flags both!
  const conflicts=findAvailabilityConflicts([slot(1110,1200,1)],[sunConfirmed,pastSession],[monPending],now);
  assert.equal(conflicts.length,2);
  assert.equal(conflicts[0].kind,"confirmed");
  assert.match(conflicts[0].summary,/Lê Thu Hà/);
  assert.equal(conflicts[1].kind,"pending");
  assert.match(conflicts[1].summary,/Minh Anh/);
});
