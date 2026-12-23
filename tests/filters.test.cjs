// node --test tests/filters.test.cjs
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

const {createMockStore, createMockServices} = require("../src/services/mock");
const {examples} = require("../src/features/discovery/utils/needs");
const {findSubjects, countGroups, prices, defaults, prioritySubjects, collectPages} = require("../src/features/discovery/utils/filters");
const {distanceM} = require("../src/mocks/data/locations");
const {matchPeriods} = require("../src/mocks/handlers/discoveryFilters");

function setup() {
  const store = createMockStore({delay:0, startAsDemo:true, referenceTime:"2026-12-16T14:00:00+07:00"});
  const api = createMockServices(store);
  const filter = {...defaults, center:store.developmentAreas[1].approximatePoint};
  return {store,filter,...api,search: async options => {
    const r = await api.discovery.searchTutors({...filter,...options});
    assert.ok(r.ok);
    return r.data.items;
  }};
}

test("07B | catalogue, Vietnamese matching, subject priority, group count",async () => {
  const {subject, search} = setup();
  const all = (await collectPages(cursor=>subject.listSubjects({cursor,limit:7}),()=>true)).data;
  assert.equal(all.length,30);
  assert.equal(new Set(all.map(s=>s.category.id)).size,5);
  for (const [q,n] of [["Giai tich",2],["LAP TRINH",3],["toan",4],["ielts",1]]) assert.equal(findSubjects(all,q).length,n,q);
  const ids = ["subject-016","subject-026"];
  const rows = await search({subjectIds:ids});
  assert.deepEqual(rows.map(t=>t.tutorId),(await search()).filter(t=>t.subjects.some(s=>ids.includes(s.id))).map(t=>t.tutorId));
  assert.equal(prioritySubjects(all,ids)[0].id,ids[0]);
  assert.equal(countGroups(defaults),0);
  assert.equal(countGroups({subjectIds:ids,verifiedOnly:true,radiusM:2000,periods:["weekend","morning"],priceRange:prices[0].range}),5);
});

test("07B | disjoint VND limits",()=>{
  for(const [rate,index] of [[99999,0],[100000,1],[149999,1],[150000,2],[250000,2],[250001,-1]]) {
    const options = prices.filter(p=>p.range && rate >= (p.range.minVnd??0) && rate<=p.range.maxVnd);
    assert.deepEqual(options,index<0?[]:[prices[index]]);
  }
});

test("07B | alternative periods, weekend intersection and all groups together",async()=>{
  const {search,store} = setup();
  const ids = async periods=>(await search({periods})).map(t=>t.tutorId).sort();
  const am=await ids(["morning"]), pm=await ids(["evening"]);
  assert.ok(am.length && !am.includes("tutor-010") && pm.includes("tutor-010"));
  assert.deepEqual(await ids(["morning","evening"]),[...new Set([...am,...pm])].sort());
  const weekend = await ids(["weekend"]);
  const both = await ids(["weekend","evening"]);
  assert.ok(weekend.length>both.length && both.every(id=>weekend.includes(id)));
  assert.ok(both.includes("tutor-023") && !both.includes("tutor-002"));
  const results = await search({periods:["weekend","evening"],verifiedOnly:true,subjectIds:["subject-009","subject-016"],
    radiusM:2000,priceRange:prices[1].range});
  assert.deepEqual(results.map(t=>t.tutorId),["tutor-004"]);
  const db=store.snapshot();
  const ctx={db,now:store.now(),userId:store.currentUserId,mode:"learner"};
  const slot=db.weekly.find(w=>w.tutorId==="tutor-002");
  slot.slots=[{weekday:4,startMinute:1080,endMinute:1140}];
  assert.ok(matchPeriods(ctx,["evening"])(slot.tutorId));
  for(const [i,day] of ["17","24"].entries()) {
    const id="busy"+i;
    db.sessions.push({bookingId:id,state:"confirmed"});
    db.bookings.push({id,tutorId:slot.tutorId,learnerId:ctx.userId,startAt:"2026-12-"+day+"T11:00:00.000Z",endAt:"2026-12-"+day+"T12:00:00.000Z"});
  }
  assert.equal(matchPeriods(ctx,["evening"])(slot.tutorId),false);
});

test("07B | full preview across pages, cancellation and zero",async()=>{
  const {discovery,filter}=setup();
  const load=(extra,active=()=>true)=>collectPages(cursor=>discovery.searchTutors({...filter,...extra,limit:3,cursor}),active);
  assert.equal((await load({})).data.length,17);
  assert.equal((await load({subjectIds:["unknown"]})).data.length,0);
  assert.equal(await load({},()=>false),undefined);
});

test("07B | four existing scenarios, eligible public cards and accurate reasons",async()=>{
  const {store,discovery,filter}=setup();
  const plans=store.snapshot().recommendations;
  for(const [i,need] of examples.entries()) {
    const rows=(await collectPages(cursor=>discovery.getRecommendations({...filter,need,cursor,limit:1}),()=>true)).data;
    assert.deepEqual(rows.map(r=>r.tutorId),plans[i].matches.map(t=>t.tutorId));
    for (const row of rows) {
      assert.equal(row.tutor.tutorId,row.tutorId);
      assert.equal(row.subjectId,plans[i].subjectId);
      assert.deepEqual(row.reasons,plans[i].matches.find(t=>t.tutorId===row.tutorId).reasons);
      assert.ok(row.reasons[1].description.includes(row.tutor.hourlyRateVnd.toLocaleString("vi-VN")+"đ/giờ"));
      assert.ok(row.tutor.subjects.some(s=>s.id===row.subjectId));
      assert.ok(!["tutor-001","tutor-024"].includes(row.tutorId));
      if(i===1) assert.ok(row.tutor.hourlyRateVnd<150000);
      if(i===3) assert.ok(distanceM(filter.center,row.tutor.location.approximatePoint)<=2000);
      assert.doesNotMatch(JSON.stringify(row),/"(matchScore|phone|email|documents|tutorReputation|userId)":/);
    }
  }
  store.setSession("user-002");
  assert.deepEqual((await discovery.getRecommendations({...filter,need:examples[0]})).data.items.map(t=>t.tutorId),["tutor-003"]);
});

test("07B | certified only, map/list parity and all VND bands at service level",async()=>{
  const {store,search,discovery,filter}=setup();
  const {markers}=require("../src/features/discovery/utils/mapBridge");
  const approved = store.snapshot().verifications.filter(v=>v.status==="approved").map(v=>v.tutorId);
  const all=await search({radiusM:10000,limit:30});
  const verified=await search({radiusM:10000,limit:30,verifiedOnly:true});
  assert.deepEqual(verified,all.filter(t=>approved.includes(t.tutorId)));
  assert.ok(verified.length && verified.length<all.length);
  assert.deepEqual(markers(verified).map(m=>m.id),verified.map(t=>t.tutorId));
  for (const price of prices) {
    const rows=await search({radiusM:10000,limit:30,priceRange:price.range});
    assert.deepEqual(rows,all.filter(t=>t.hourlyRateVnd >= (price.range?.minVnd??0) &&
      t.hourlyRateVnd <= (price.range?.maxVnd??Infinity)));
  }
  const r=await discovery.getRecommendations({...filter,need:examples[1],radiusM:2000,
    subjectIds:["subject-009"],verifiedOnly:true,periods:["weekend","evening"],priceRange:prices[1].range});
  assert.deepEqual(r.data.items.map(t=>t.tutorId),["tutor-004"]);
});

test("07B | slow preview cannot replace a newer result or continue to its next page",async()=>{
  let resolve, calls=0, active=true;
  const old=collectPages(()=>{ calls++; return new Promise(r=>{resolve=r;}); },()=>active);
  active=false;
  const latest=await collectPages(async()=>({ok:true,data:{items:[]}}),()=>true);
  resolve({ok:true,data:{items:[1],nextCursor:"old"}});
  assert.equal(await old,undefined);
  assert.deepEqual(latest.data,[]);
  assert.equal(calls,1);
  await assert.rejects(collectPages(async()=>({ok:true,data:{items:[],nextCursor:"same"}}),()=>true),/Repeated cursor/);
});

test("07B | no match, offline, network failure, retry",async()=>{
  const {store,discovery,filter}=setup();
  const ask=need=>discovery.getRecommendations({...filter,need});
  for (const need of ["  ","Vẽ tranh","Giải tích 2","C++ và IELTS"]) assert.deepEqual((await ask(need)).data.items,[]);
  store.config.offline=true;
  assert.equal((await ask(examples[1])).error.code,"OFFLINE");
  store.config.offline=false;
  store.config.networkError=true;
  assert.equal((await ask(examples[1])).error.code,"NETWORK_ERROR");
  store.config.networkError=false;
  assert.equal((await ask(examples[1])).data.items.length,2);
});