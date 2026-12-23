// node --test tests/discovery.test.cjs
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
const {distanceM} = require("../src/mocks/data/locations");
const {ratingFor} = require("../src/mocks/data/reviews");

function fixture() {
  const store = createMockStore({ startAsDemo: true, delay: 0 });
  const center = store.developmentAreas[1].approximatePoint;
  const filter = { center, radiusM: 5000, subjectIds: [], verifiedOnly: false };
  return { store, filter, ...createMockServices(store) };
}
async function ok(response) {
  const result = await response;
  assert.equal(result.ok, true, result.error?.code);
  return result.data;
}

test("07A | public search eligibility, projections and distances", async () => {
  const {store, discovery, filter} = fixture();
  const db = store.snapshot();
  const {items} = await ok(discovery.searchTutors(filter));
  assert.equal(db.tutors.length, 24);
  assert.equal(store.currentUserId, "user-001");
  assert.equal(items.length, 17);
  assert.ok(items.some(x => !x.verified) && items.some(x => !x.ratingCount) && items.some(x => !x.avatarUrl));
  for (const t of items) {
    const profile = db.tutors.find(p => p.id === t.tutorId);
    assert.notEqual(profile.userId, store.currentUserId);
    assert.equal(profile.accepting, true);
    assert.equal(t.hourlyRateVnd, profile.hourlyRateVnd);
    assert.equal(t.school, profile.school);
    assert.deepEqual(t.subjects.map(s => s.id), profile.subjectIds);
    assert.equal(t.verified, db.verifications.some(v => v.tutorId === t.tutorId && v.status === "approved"));
    assert.deepEqual({ratingAverage:t.ratingAverage,ratingCount:t.ratingCount}, ratingFor(t.tutorId, db.reviews));
    assert.equal(t.distanceM, distanceM(filter.center,t.location.approximatePoint));
    assert.doesNotMatch(JSON.stringify(t), /"(email|phone|address|documents|userId|tutorReputation|point|matchScore)":/);
  }
  assert.equal((await ok(discovery.searchTutors({...filter,center:{latitude:0,longitude:0}}))).items.length,0);
});

test("07A | global sorting and cursor consistency for all presets", async () => {
  const {filter,discovery} = fixture();
  for (const radiusM of [2000,5000,10000]) {
    for (const [sort, value] of Object.entries({ distance:t=>t.distanceM, rating:t=>-(t.ratingAverage??0),
      price_asc:t=>t.hourlyRateVnd, price_desc:t=>-t.hourlyRateVnd })) {
      let cursor;
      const rows = [];
      do {
        const page = await ok(discovery.searchTutors({...filter, radiusM, sort, cursor, limit: 5}));
        rows.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);
      assert.equal(new Set(rows.map(t=>t.tutorId)).size, ({2000:7,5000:17,10000:21})[radiusM]);
      assert.ok(rows.every((t,i)=> t.distanceM<=radiusM && (!i || value(t)>=value(rows[i-1]))));
    }
  }
});

const {createTutorSearch} = require("../src/features/discovery/utils/tutorSearch");
const {markers, parseEvent, validPoint} = require("../src/features/discovery/utils/mapBridge");
const {formatDistance, formatHourlyRate, formatMarker, formatRating} = require("../src/features/discovery/utils/format");

test("07A | marker payload allowlist and coincident points", async () => {
  const {filter,discovery} = fixture();
  const {items} = await ok(discovery.searchTutors(filter));
  const points = markers(items);
  assert.deepEqual(points.map(m=>m.id),items.map(t=>t.tutorId));
  assert.deepEqual(Object.keys(points[0]).sort(), ["id","latitude","longitude","price","rate","verified"]);
  const pair = points.filter(p => ['tutor-002','tutor-020'].includes(p.id));
  assert.equal(pair.length, 2);
  assert.equal(pair[0].latitude, pair[1].latitude);
  assert.equal(pair[0].longitude, pair[1].longitude);
  assert.ok(points.every((m,i)=>m.price===formatMarker(items[i].hourlyRateVnd)));
  assert.equal(formatHourlyRate(120000), "120.000đ/giờ");
  assert.equal(formatDistance(1200), "Cách 1,2 km");
  assert.equal(formatDistance(850), "Cách 850 m");
  for (const invalid of [undefined,null,-1,NaN,Infinity]) assert.equal(formatDistance(invalid),"");
  for (const n of [0,1,99]) assert.equal(formatDistance(n),"Dưới 100 m");
  assert.equal(formatDistance(100),"Cách 100 m");
  assert.equal(formatDistance(999),"Cách 999 m");
  assert.equal(formatDistance(1000),"Cách 1 km");
  assert.equal(formatDistance(1500),"Cách 1,5 km");
  assert.equal(formatRating(5),"5,0");
  assert.equal(formatRating(4.9), "4,9");
});

test("07A | bridge rejects malformed messages, invalid coordinates and wrong types", () => {
  for (const data of ["", "{", "null", "[]", '{"type":"SET_SEARCH"}', '{"type":"MARKER_SELECTED","ids":[42]}',
    '{"type":"LOCATION_SELECTED","point":{"latitude":91,"longitude":10}}']) assert.equal(parseEvent(data), undefined);
  for (const latitude of [null,undefined,NaN,Infinity,-91,"10"]) assert.equal(validPoint({latitude,longitude:0}),false);
  assert.equal(validPoint({latitude:0,longitude:-181}),false);
  const point = {latitude:10.25,longitude:106.7};
  assert.deepEqual(parseEvent(JSON.stringify({type:"LOCATION_SELECTED",point:{...point,other:true}})),
    {type:"LOCATION_SELECTED",point});
  assert.deepEqual(parseEvent('{"type":"MARKER_SELECTED","ids":["a","a","b"]}'),{type:"MARKER_SELECTED",ids:["a","b"]});
});

test("07A | only the latest radius may publish, deduplicate and invalidate on exit", async () => {
  const {filter} = fixture();
  const queue = createTutorSearch();
  const history = [];
  const publish = state => history.push(state);
  const pending = [];
  const api = { searchTutors: () => new Promise(resolve => pending.push(resolve)) };
  const success = {ok:true,data:{items:[],nextCursor:null}};
  const jobs = [];
  for (const radiusM of [2000,10000,5000]) {
    queue.invalidate();
    jobs.push(queue.load(api,{...filter,radiusM},publish));
    jobs.push(queue.load(api,{...filter,radiusM},publish));
  }
  assert.equal(pending.length,3);
  pending.reverse().forEach(resolve=>resolve(success));
  await Promise.all(jobs);
  assert.deepEqual(history.filter(s=>s.phase==="idle").map(s=>s.filter.radiusM),[5000]);
  const job = queue.load(api,filter,publish);
  queue.invalidate();
  const count = history.length;
  pending.at(-1)(success);
  await job;
  assert.equal(history.length,count);
});

test("07A | offline, retry, preserve loaded results after network error, load more and refresh", async () => {
  const {filter,store,discovery} = fixture();
  const search = createTutorSearch();
  let state;
  const load = (previous, more) => search.load(discovery,{...filter,limit:12},s=>{state=s},previous,more);
  store.config.offline = true;
  await load();
  assert.ok(state.error);
  assert.equal(state.result,undefined);
  store.config.offline = false;
  await load();
  assert.equal(state.result.items.length,12);
  assert.ok(state.result.nextCursor);
  store.config.networkError = true;
  await load(state.result,true);
  assert.ok(state.error && state.retryPage);
  assert.equal(state.result.items.length,12);
  store.config.networkError = false;
  await load(state.result,true);
  assert.equal(state.result.items.length,17);
  assert.equal(state.result.nextCursor,null);
  await load(state.result,false);
  assert.equal(state.result.items.length,12);
});
