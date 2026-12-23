// node --test tests/tutor-schedule.test.cjs
const test=require("node:test");
const assert=require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);

const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");



const referenceTime="2026-12-16T14:00:00+07:00";
const at=time=>"2026-12-28T"+time+"+07:00";
async function ok(call){
  const result=await call;
  assert.equal(result.ok,true,JSON.stringify(result.error));
  return result.data;
}
async function fails(call,code){assert.equal((await call).error?.code,code);}
async function setup(){
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime});
  const svc=createMockServices(store),db=store.snapshot();
  const t=db.tutors.find(t=>t.id==="tutor-015");
  const point=db.bookings[0].meetingPlace.point;
  const b=await ok(svc.booking.createBooking({requestId:"new",tutorId:t.id,subjectId:t.subjectIds[0],
    startAt:at("08:00:00"),durationMinutes:90,meetingPlace:{point,label:"Thư viện"}}));
  await fails(svc.session.getSessionDetail(b.id),"NOT_FOUND");
  const tutor=()=>store.setSession(t.userId,"tutor");
  tutor();
  const {session:{id}}=await ok(svc.booking.acceptBooking({requestId:"accept",bookingId:b.id}));
  const learner=()=>store.resetSession();
  learner();
  const clock=time=>store.setTime(at(time));
  const detail=()=>ok(svc.session.getSessionDetail(id));
  const call=(action,requestId,position=point,extras={})=>svc.attendance[action]({requestId,sessionId:id,position,...extras});
  const enter=(...args)=>call("checkIn",...args),leave=(...args)=>call("checkOut",...args);
  const schedule=async tab=>(await ok(svc.booking.getMyBookings({schedule:tab}))).items.find(r=>r.session?.id===id);
  return {store,svc,t,point,b,id,tutor,learner,clock,detail,enter,leave,schedule};
}
const {tutorBadge,failedList}=require("../src/features/schedule/utils/tutorSchedule");
const {when,requestGate}=require("../src/features/schedule/utils/schedule");
const {avatarInitials}=require("../src/shared/components/ui/avatarInitials");
const list=(x,group="upcoming",params={})=>ok(x.svc.session.getMySessions({mode:"tutor",group,...params}));
const find=async(x,group)=>(await list(x,group)).items.find(s=>s.id===x.id);

test("C1 access, quote, privacy, activation and mode",async()=>{
  const x=await setup(), read=()=>x.svc.session.getMySessions({mode:"tutor"});
  await fails(read(),"FORBIDDEN");
  assert(await x.schedule("upcoming"));
  x.tutor();
  const original=x.store.snapshot();
  const row=await find(x);
  assert.equal(row.booking.tutorId,x.t.id);
  assert.notEqual(x.t.id,x.t.userId);
  assert.equal(row.myStatus,"upcoming");
  assert.equal(row.booking.durationMinutes,90);
  assert.equal(row.booking.quotedVnd,x.t.hourlyRateVnd*1.5);
  assert.deepEqual(row.booking.meetingPlace,x.b.meetingPlace);
  const student=row.participants.find(p=>p.mode==="learner");
  assert.equal(student.userId,x.b.learnerId);
  assert.equal(student.displayName,original.accounts.find(a=>a.id===student.userId).fullName);
  assert(!student.email&&!student.phone&&!student.reputation);
  assert.equal(row.subjectName,original.subjects.find(s=>s.id===x.b.subjectId).name);
  assert.deepEqual(original,x.store.snapshot());
  await ok(x.svc.profile.saveTutorProfile({requestId:"pause",tutorId:x.t.id,accepting:false,expectedVersion:x.t.version}));
  const long="Nguyễn Ánh ".repeat(50).trim();
  await ok(x.store.run("profile.getTutorProfile",c=>{
    c.db.tutors.find(t=>t.id===x.t.id).hourlyRateVnd=200000;
    c.db.accounts.find(a=>a.id===student.userId).fullName=long;
    c.db.subjects.find(s=>s.id===x.b.subjectId).name=long;
    c.db.bookings.find(b=>b.id===x.b.id).meetingPlace.label=long;
  }));
  const updated=await find(x);
  assert.equal(updated.booking.quotedVnd,row.booking.quotedVnd);
  assert.equal(updated.booking.meetingPlace.label,long);
  assert.equal(updated.subjectName,long);
  assert.equal(avatarInitials(updated.participants[0].displayName),"NÁ");
  await ok(x.store.run("profile.getTutorProfile",c=>{delete c.db.tutors.find(t=>t.id===x.t.id).activatedAt}));
  await fails(read(),"INVALID_STATE");
  x.store.setSession(original.accounts.find(a=>!original.tutors.some(t=>t.userId===a.id)).id,"tutor");
  await fails(read(),"FORBIDDEN");
  x.store.setSession(null);
  await fails(read(),"UNAUTHORIZED");
});

for(const first of ["learner","tutor"]) test("C2 independent attendance and review "+first,async()=>{
  const x=await setup();
  x.tutor();
  x.clock("07:49:59");
  assert.equal((await find(x)).canCheckIn,false);
  x.clock("07:50:00");
  assert.equal((await find(x)).canCheckIn,true);
  x.clock("09:20:00");
  assert.equal((await find(x)).canCheckOut,false);
  x.clock("08:05:00");
  await ok(x.enter("t-in"));
  x.learner();
  await ok(x.enter("l-in"));
  x.tutor();
  x.clock("09:19:59");
  assert.equal((await find(x)).canCheckOut,false);
  x.clock("09:20:00");
  assert.equal((await find(x)).canCheckOut,true);
  x.clock("10:00:00");
  assert.equal(tutorBadge(await find(x)).label,"Có thể check-out");
  const second=first==="learner"?"tutor":"learner";
  x[first]();
  await ok(x.leave("one"));
  x.tutor();
  const partial=await find(x,first==="tutor"?"history":"upcoming");
  assert.equal(partial.state,"in_progress");
  assert.equal(partial.attendance.filter(a=>a.status==="checked_out").length,1);
  x.learner();
  assert(await x.schedule(first==="learner"?"history":"upcoming"));
  x[second]();
  await ok(x.leave("two"));
  x.tutor();
  assert(!await find(x));
  const done=await find(x,"history");
  assert.equal(done.state,"completed");
  assert(!done.review);
  x.learner();
  const {review}=await ok(x.svc.review.createReview({requestId:"stars",sessionId:x.id,stars:first==="learner"?1:5,comment:"Tốt"}));
  x.tutor();
  const after=x.store.snapshot();
  const r=(await find(x,"history")).review;
  assert.equal(r.stars,review.stars);
  assert.equal(r.id,review.id);
  assert.equal(r.learnerId,x.b.learnerId);
  assert.equal(r.sessionId,x.id);
  assert(r.canAppeal);
  assert.deepEqual(after,x.store.snapshot());
});

test("C3 accepted then cancelled, stable total and UTC+7",async()=>{
  const x=await setup();
  x.tutor();
  const a=await list(x);
  assert.equal(a.items.filter(s=>s.bookingId===x.b.id).length,1);
  assert.equal(a.items.length,(await list(x,"upcoming",{limit:1})).upcomingCount);
  assert.match(when(x.b,Date.parse("2026-12-27T16:59:59Z")).day,/Ngày mai/);
  assert.match(when(x.b,Date.parse("2026-12-27T17:00:00Z")).day,/Hôm nay/);
  x.learner();
  await ok(x.svc.session.cancelSession({sessionId:x.id,requestId:"cancel"}));
  x.tutor();
  assert(!await find(x));
  assert.equal((await find(x,"history")).myStatus,"cancelled");
  assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
});

test("C4 seed lifecycle, no foreign lessons, pagination, absence",async()=>{
  const store=createMockStore({referenceTime,delay:0}),db=store.snapshot();
  const x={store,svc:createMockServices(store)};
  const seen=new Set(), states=new Set();
  for(const t of db.tutors.filter(t=>t.activatedAt)){
    store.setSession(t.userId,"tutor");
    for(const group of ["history","upcoming"]){
      const {items}=await list(x,group);
      let cursor, previous;
      for(const row of items){
        const p=await list(x,group,{limit:1,cursor});
        assert.equal(p.items[0].id,row.id);
        cursor=p.nextCursor;
        assert(!seen.has(row.id));
        seen.add(row.id);
        states.add(row.state);
        assert.equal(row.booking.tutorId,t.id);
        assert.notEqual(row.booking.learnerId,t.userId);
        assert.equal(db.bookings.find(b=>b.id===row.bookingId).status,"accepted");
        if(row.review) assert.equal(row.review.sessionId,row.id);
        if(row.state==="ended_for_absence") assert.equal(tutorBadge(row).label,"Đang chờ xử lý");
        if(row.state==="absence_confirmed") assert.equal(tutorBadge(row).label,"Học viên vắng mặt");
        const time=Date.parse(group==="history"?row.closedAt:row.booking.startAt);
        if(previous) assert(group==="history"?previous>=time:previous<=time);
        previous=time;
      }
      assert(!cursor);
    }
  }
  assert.equal(seen.size,db.sessions.length);
  assert(states.has("ended_for_absence")&&states.has("absence_confirmed"));
});

test("C5 latest response, failure retention and privacy",async()=>{
  const x=await setup();
  x.tutor();
  const data=await list(x), history=await list(x,"history");
  const gate=requestGate(),old=gate.start(),current=gate.start();
  assert(!old()&&current());
  gate.invalidate();
  assert(!current());
  x.store.config.offline=true;
  const result=await x.svc.session.getMySessions({mode:"tutor"});
  const cache={upcoming:failedList(data,result.error,true),history};
  assert.equal(cache.upcoming.data,data);
  assert(cache.upcoming.failedMore);
  assert.equal(cache.history,history);
  assert(!failedList(data,{code:"FORBIDDEN"},false).data);
});

test("C6 empty groups, pending, rejected and withdrawn stay out of tutor sessions",async()=>{
  const x=await setup();
  x.tutor();
  const snapshot=x.store.snapshot();
  const empty=snapshot.tutors.find(t=>t.activatedAt&&!snapshot.bookings.some(b=>b.tutorId===t.id&&b.status==="accepted"));
  x.store.setSession(empty.userId,"tutor");
  for(const group of ["history","upcoming"]) assert.deepEqual((await list(x,group)).items,[]);
  const t=snapshot.tutors[0];
  x.store.setSession(t.userId,"tutor");
  const before=await list(x);
  const [a,b]=(await ok(x.svc.booking.getIncomingRequests({}))).items;
  await ok(x.svc.booking.rejectBooking({bookingId:a.id,reason:"Bận",requestId:"reject"}));
  x.store.setSession(b.learnerId,"learner");
  await ok(x.svc.booking.withdrawBooking({bookingId:b.id,requestId:"withdraw"}));
  x.store.setSession(t.userId,"tutor");
  assert.deepEqual(await list(x),before);
  assert.deepEqual(x.store.snapshot().sessions,snapshot.sessions);
});

test("C7 delayed page cannot cross account or mode changes",async()=>{
  const x=await setup();
  x.tutor();
  x.store.config.delay=20;
  const query=()=>x.svc.session.getMySessions({mode:"tutor",group:"upcoming"});
  const late=query();
  x.store.setSession("user-001","tutor");
  await fails(late,"UNAUTHORIZED");
  const fresh=await ok(query());
  assert.equal(fresh.ownerId,"user-001");
  assert(fresh.items.every(row=>row.booking.tutorId==="tutor-001"));
  const stale=query();
  x.store.setMode("learner");
  await fails(stale,"UNAUTHORIZED");
});

// Run the actual query hook with an explicit focus/blur cycle, without a native renderer.
test("C8 focus preserves history, offline retry and out-of-order tab responses",async()=>{
  const slots=[], requests=[];
  let index, focus;
  const react={
    useState(initial){
      const i=index++;
      if(!(i in slots)) slots[i]=typeof initial==="function"?initial():initial;
      return [slots[i],value=>{slots[i]=value}];
    },
    useRef(value){return slots[index++]??={current:value}},
    useCallback:fn=>fn,
    useEffect:()=>{}, // timer scheduling is outside this test
  };
  const deps={
    react,
    "expo-router":{useFocusEffect:fn=>{focus=fn}},
    "react-native":{AppState:{addEventListener:()=>({remove(){}})}},
    "@/features/auth/providers/AuthProvider":{useServices:()=>({
      session:{getMySessions:params=>new Promise(resolve=>requests.push({params,resolve}))},
      notification:{getUnreadCount:async()=>({ok:true,data:0})},
    })},
    "../utils/schedule":{requestGate},
    "../utils/tutorSchedule":{failedList},
  };
  const file=require.resolve("../src/features/schedule/hooks/useTutorSchedule.ts");
  const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
  }).outputText;
  const hooks={};
  new Function("require","exports",js)(key=>deps[key],hooks);
  function render(){index=0;return hooks.useTutorSchedule()}
  const x=await setup();
  x.tutor();
  const history=await list(x,"history"), upcoming=await list(x);
  const offline={ok:false,error:{code:"OFFLINE",retryable:true}};
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  render();
  let blur=focus();
  render().change("history");
  blur();
  render();
  blur=focus();
  requests[1].resolve({ok:true,data:history});
  requests[0].resolve({ok:true,data:upcoming});
  await tick();
  assert.equal(render().list.data,history);
  blur();
  render();
  blur=focus();
  assert.equal(requests[2].params.group,"history");
  requests[2].resolve(offline);
  await tick();
  assert.equal(render().list.data,history);
  assert.equal(render().list.error.code,"OFFLINE");
  render().change("upcoming");
  blur();
  render();
  blur=focus();
  requests[3].resolve(offline);
  await tick();
  assert(!render().list.data);
  render().retry();
  requests[4].resolve({ok:true,data:upcoming});
  await tick();
  assert.equal(render().list.data,upcoming);
  render().change("history");
  assert.equal(render().list.data,history);
  blur();
});
