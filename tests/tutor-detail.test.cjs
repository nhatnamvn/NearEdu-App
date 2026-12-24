// node --test tests/tutor-detail.test.cjs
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
const {publicReviews}=require("../src/mocks/store/mockSelectors");
const {available}=require("../src/mocks/store/availability");
const {loadWeek,localDate,reviewDate,timeRange,mergeReviews,validTutorId}=require("../src/features/tutor/utils/tutorDetail");
const now="2026-12-20T17:12:00Z";
function setup() {
  const store=createMockStore({startAsDemo:true,referenceTime:now,delay:0});
  const center=store.developmentAreas[1].approximatePoint;
  return {store,center,...createMockServices(store)};
}
async function ok(promise) {
  const response=await promise;
  assert.equal(response.ok,true,response.error?.code);
  return response.data;
}

test("07C | tutor IDs, self, hidden and absent profiles",async()=>{
  const {discovery}=setup();
  for(const id of [""," ","user-001","tutor/002",null,["tutor-002"]]) {
    assert.equal(validTutorId(id),false);
    assert.equal((await discovery.getTutorDetail(id)).error.code,"VALIDATION_ERROR");
  }
  assert.equal((await discovery.getTutorDetail("tutor-999")).error.code,"NOT_FOUND");
  assert.equal((await discovery.getTutorDetail("tutor-024")).error.code,"FORBIDDEN");
  const me=await ok(discovery.getTutorDetail("tutor-001"));
  assert.ok(me.isSelf && !me.canBook);
  assert.equal(me.distanceM,undefined);
});

test("07C | all public results match discovery, account ownership, reviews and actual lessons",async()=>{
  const {store,center,discovery,review}=setup();
  const db=store.snapshot();
  assert.equal(db.tutors.length,24);
  assert.equal(new Set(db.tutors.map(t=>t.userId)).size,24);
  for (const [radiusM,n] of [[2000,7],[5000,17],[10000,21]]) {
    const rows=await ok(discovery.searchTutors({center,radiusM,subjectIds:[],verifiedOnly:false}));
    assert.equal(rows.items.length,n);
    for (const row of rows.items) {
      const profile=await ok(discovery.getTutorDetail(row.tutorId,center));
      for(const key of Object.keys(row)) assert.deepEqual(profile[key],row[key]);
    }
  }
  for(const t of db.tutors.filter(t=>t.accepting)) {
    const p=await ok(discovery.getTutorDetail(t.id,center));
    const rows=(await ok(review.listTutorReviews(t.id))).items;
    const account=db.accounts.find(a=>a.id===t.userId);
    assert.equal(p.displayName,account.fullName);
    assert.equal(p.isSelf,t.userId===store.currentUserId);
    assert.equal(p.verified,db.verifications.some(v=>v.tutorId===t.id && v.status==="approved"));
    if(db.verifications.some(v=>v.tutorId===t.id && v.status==="pending")) assert.ok(p.canBook);
    assert.equal(new Set(p.subjects.map(s=>s.id)).size,t.subjectIds.length);
    assert.equal(p.hourlyRateVnd,t.hourlyRateVnd);
    assert.doesNotMatch(JSON.stringify([p,rows]),/"(userId|email|phone|address|point|appeals|documents|tutorReputation|score|meetingPlace)":/);
    const lessons=db.sessions.filter(s=>db.bookings.find(b=>b.id===s.bookingId).tutorId===t.id);
    assert.equal(p.completedSessionCount,lessons.filter(s=>s.state==="completed"&&!s.absentMode).length);
    assert.equal(p.ratingCount,rows.length);
    assert.equal(p.ratingAverage,rows.length?rows.reduce((sum,r)=>sum+r.stars,0)/rows.length:null);
    for (const r of rows) {
      const lesson=lessons.find(s=>s.id===r.sessionId);
      assert.equal(lesson.state,"completed");
      assert.equal(db.bookings.find(b=>b.id===lesson.bookingId).learnerId,r.learnerId);
      assert.equal(db.accounts.find(a=>a.id===r.learnerId).fullName,r.learnerName);
    }
  }
  assert.ok(db.sessions.some(s=>s.state==="cancelled"));
  assert.deepEqual(store.snapshot(),db);
});

test("07C | valid reviews only, stable newest-first pagination without duplicates",async()=>{
  const {store,review}=setup();
  const db=store.snapshot();
  const orig=db.reviews[0];
  const invalid=[{learnerId:"missing"},{tutorId:"missing"},{stars:6},{sessionId:"missing"}];
  for(const patch of invalid) assert.equal(publicReviews({...db,reviews:[{...orig,...patch}]}).length,0);
  assert.equal(publicReviews({...db,reviews:[orig,orig]}).length,1);
  db.sessions.find(s=>s.id===orig.sessionId).state="cancelled";
  assert.equal(publicReviews(db).length,db.reviews.length-1);
  const first=await ok(review.listTutorReviews("tutor-001",{limit:3}));
  const last=await ok(review.listTutorReviews("tutor-001",{limit:3,cursor:first.nextCursor}));
  assert.equal(first.items.length,3);
  assert.equal(last.nextCursor,null);
  const rows=mergeReviews(first.items,[first.items[2],...last.items]);
  assert.equal(rows.length,4);
  assert.ok(rows.every((r,i)=>!i||rows[i-1].createdAt>=r.createdAt));
});

test("07C | Asia/Ho_Chi_Minh, rolling dates and real availability, including midnight",async()=>{
  const {availability}=setup();
  const start=Date.parse(now);
  assert.equal(localDate(start),"2026-12-21");
  assert.equal(reviewDate(now),"21/12/2026");
  assert.equal(reviewDate("invalid"),"");
  assert.equal(timeRange({startAt:"2026-12-20T15:30Z",endAt:"2026-12-20T17:00Z"}),"22:30–24:00");
  const days=await ok(loadWeek(availability,"tutor-023",start));
  assert.equal(days.length,7);
  assert.equal(days[0].label,"Thứ 2");
  assert.equal(days[6].label,"Chủ nhật");
  assert.ok(days.some(d=>d.slots.length>1));
  for (const [i,d] of days.entries()) {
    assert.equal(d.date,"2026-12-"+(21+i));
    assert.ok(d.slots.every((s,k)=>Date.parse(s.startAt)>start&&(!k||s.startAt>=d.slots[k-1].endAt)));
  }
});

test("07C | empty day, past time and both participants' occupied intervals",()=>{
  const {store}=setup();
  const db=store.snapshot();
  const ctx={db,now:"2026-12-21T01:00:00.000Z",userId:"user-001",mode:"learner"};
  const tutorId="tutor-002";
  const w=db.weekly.find(x=>x.tutorId===tutorId);
  w.slots=[];
  const slots=()=>available(ctx,tutorId,"2026-12-21").map(timeRange);
  assert.deepEqual(slots(),[]);
  w.slots=[{weekday:1,startMinute:420,endMinute:1020}];
  db.sessions=[];
  const busy=(learnerId,teacher,h)=>{
    const id="busy"+h;
    db.bookings.push({id,learnerId,tutorId:teacher,startAt:"2026-12-21T0"+h+":00:00.000Z",endAt:"2026-12-21T0"+(h+1)+":00:00.000Z"});
    db.sessions.push({bookingId:id,state:"confirmed"});
  };
  busy("user-025",tutorId,3);
  busy(ctx.userId,"tutor-003",6);
  assert.deepEqual(slots(),["08:01–10:00","11:00–13:00","14:00–17:00"]);
  ctx.now="2026-12-21T10:00:00.000Z";
  assert.deepEqual(slots(),[]);
});

test("07C | isolated profile fixture with one subject, missing area, missing introduction and long labels",()=>{
  const {makeDiscovery}=require("../src/mocks/data/discovery");
  const {store,center}=setup();
  const db=store.snapshot();
  const t={...db.tutors[1],school:"Trường Đại học ".repeat(5),bio:"",subjectIds:db.tutors[1].subjectIds.slice(0,1)};
  const a={...db.accounts.find(x=>x.id===t.userId),fullName:"Họ tên dài ".repeat(6)};
  const result=makeDiscovery([t],new Map([[t.id,{ratingCount:0,ratingAverage:null}]]),[a],db.subjects,[],[],
    center,store.currentUserId,[],[]);
  const p=result.publicProfiles[0];
  assert.equal(p.subjects.length,1);
  assert.equal(p.school,t.school);
  assert.equal(p.displayName,a.fullName);
  assert.equal(p.location,undefined);
  assert.equal(p.distanceM,undefined);
  assert.equal(p.bio,"");
  assert.equal(result.summaries.length,0);
});

test("07C | date adapter ignores elapsed or malformed intervals and orders unsorted results",async()=>{
  const service={getAvailableDate:async()=>({ok:true,data:[
    {startAt:"2026-12-21T07:00:00Z",endAt:"2026-12-21T09:00:00Z"},
    {startAt:"2026-12-21T01:00:00Z",endAt:"2026-12-21T02:00:00Z"},
    {startAt:"2026-12-20T15:00:00Z",endAt:"2026-12-20T16:00:00Z"},
    {startAt:"invalid",endAt:"invalid"},
  ]})};
  const days=await ok(loadWeek(service,"tutor-002",Date.parse(now)));
  assert.deepEqual(days[0].slots.map(timeRange),["08:00–09:00","14:00–16:00"]);
});

test("07C | isolated review and calendar errors, offline, retry",async()=>{
  const {store,review,availability,discovery}=setup();
  const detail=()=>discovery.getTutorDetail("tutor-002");
  store.config.offline=true;
  assert.equal((await detail()).error.code,"OFFLINE");
  store.config.offline=false;
  store.config.errors["review.listTutorReviews"]="NETWORK_ERROR";
  assert.equal((await review.listTutorReviews("tutor-002")).error.code,"NETWORK_ERROR");
  store.config.errors["availability.getAvailableDate"]="NETWORK_ERROR";
  assert.equal((await loadWeek(availability,"tutor-002",Date.parse(now))).error.code,"NETWORK_ERROR");
  assert.equal((await ok(detail())).ratingCount,2);
  store.config.errors={};
  assert.equal((await ok(review.listTutorReviews("tutor-002"))).items.length,2);
});
