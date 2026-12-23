const test=require("node:test"),assert=require("node:assert/strict");
const ts=require('typescript'),fs=require('fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const {createMockStore,createMockServices}=require("../src/services/mock");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const id="conversation-001",target={tutorId:"tutor-002"};
async function ok(p){const r=await p;assert.ok(r.ok,r.error?.code);return r.data}
async function fails(p,code){assert.equal((await p).error?.code,code)}
function setup(){
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime:"2026-12-22T08:00:00+07:00"});
  const api=createMockServices(store),chat=api.chat;
  const list=(p={})=>ok(chat.listSaved({mode:store.activeMode,...p}));
  const open=(key=id)=>ok(chat.getConversation(key,store.activeMode));
  const change=fn=>ok(store.run("chat.listSaved",({db})=>fn(db)));
  return {store,chat,list,open,change,api};
}

test("Chat 01–10,53,79: directional identity, complete totals, deterministic activity and empty threads",async()=>{
  const {store,chat,list,change}=setup(),db=store.snapshot();
  assert.deepEqual([db.accounts.length,db.tutors.length,db.threads.length,db.messages.length],[40,24,15,120]);
  const page=await list({limit:2}),all=await list();
  assert.equal(page.totalUnread,all.items.reduce((n,r)=>n+r.unreadCount,0));
  assert.deepEqual([...page.items,...(await list({cursor:page.nextCursor})).items],all.items);
  assert.ok(all.items.every((r,i)=>r.participants[0].userId==="user-001"&&(!i||r.lastMessageAt<=all.items[i-1].lastMessageAt)));
  const pair={tutorId:"tutor-006"};
  const ids=(await ok(chat.resolve(pair))).matches.map(t=>t.id);
  assert.deepEqual(ids,["conversation-003","conversation-015"]);
  await fails(chat.sendText({target:pair,text:"x",requestId:"ambiguous"}),"INVALID_STATE");
  for(const key of ids)await ok(chat.sendText({conversationId:key,text:key,requestId:key}));
  assert.deepEqual((await list()).items.slice(0,2).map(r=>r.lastMessageText),ids.reverse());
  await change(d=>{d.messages=d.messages.filter(m=>m.conversationId!==id)});
  assert.ok(!(await list()).items.some(t=>t.id===id));
  store.setMode("tutor");
  assert.ok((await list()).items.every(t=>t.participants[1].userId==="user-001"));
});

test("Chat 11–20,52: Vietnamese name and full history search before paging, no writes",async()=>{
  const {store,list,change}=setup();
  await change(d=>{d.messages.find(m=>m.conversationId===id).text="Bài Đạo hàm đặc biệt"});
  const db=store.snapshot(),all=await list();
  for(const query of ["  NGUYỄN minh QUÂN ","nguyen minh quan","dao HAM dac biet"])
    assert.ok((await list({query})).items.some(t=>t.id===id));
  const last=all.items.at(-1);
  assert.ok((await list({query:last.participants[1].displayName})).items.some(t=>t.id===last.id));
  assert.deepEqual(await list({query:"   "}),all);
  assert.deepEqual((await list({query:db.accounts.at(-1).fullName})).items,[]);
  assert.deepEqual(await list({query:""}),all);
  assert.deepEqual(store.snapshot(),db);
});

test("Chat 21–30,51: forged fields, wrong direction, invalid targets, logout and stale operations",async()=>{
  const {chat,store}=setup();
  const send={conversationId:id,text:"a",requestId:"send"};
  await fails(chat.getConversation("missing","learner"),"NOT_FOUND");
  await fails(chat.resolve({tutorId:"tutor-001"}),"FORBIDDEN");
  await fails(chat.resolve({tutorId:"user-002"}),"NOT_FOUND");
  await fails(chat.sendText({...send,senderId:"user-002"}),"FORBIDDEN");
  await fails(chat.markRead({conversationId:id,requestId:"fake",userId:"user-002"}),"FORBIDDEN");
  store.setMode("tutor");
  await fails(chat.getConversation(id,"tutor"),"FORBIDDEN");
  await fails(chat.resolve(target),"FORBIDDEN");
  store.setSession("user-025");
  await fails(chat.resolve({bookingId:"booking-001"}),"FORBIDDEN");
  await fails(chat.listMessages(id),"FORBIDDEN");
  await fails(chat.markRead({conversationId:id,requestId:"read"}),"FORBIDDEN");
  await fails(chat.sendText(send),"FORBIDDEN");
  store.setSession(null);
  await fails(chat.listSaved({mode:"learner"}),"UNAUTHORIZED");
  store.setSession("user-001");
  const db=store.snapshot();
  store.config.delay=5;
  const pending=chat.sendText(send);
  store.setSession("user-025");
  await fails(pending,"UNAUTHORIZED");
  assert.deepEqual(store.snapshot(),db);
});

test("Chat 31–45,80,84–85: no empty writes, atomic first send, concurrent retry and plain text",async()=>{
  const {chat,store,list}=setup();
  store.setSession("user-025");
  const before=store.snapshot();
  const draft=await ok(chat.resolve(target));
  assert.equal(draft.matches.length,0);
  assert.equal(draft.context.participants[1].tutorId,target.tutorId);
  const send=(text,requestId="first")=>chat.sendText({target,text,requestId});
  for(const text of ["","   ","\n\t"])await fails(send(text),"VALIDATION_ERROR");
  store.config.offline=true;
  await fails(send("a"),"OFFLINE");
  store.config.offline=false;
  assert.deepEqual(store.snapshot(),before);
  const text="Xin chào 👋\n<b>Toán</b>"+"a".repeat(5000);
  const [a,b]=await Promise.all([ok(send(text)),ok(send(text))]);
  assert.deepEqual(a,b);
  assert.equal(a.text,text);
  assert.equal(store.snapshot().messages.length,before.messages.length+1);
  assert.equal((await ok(send("ạ","second"))).conversationId,a.conversationId);
  assert.equal((await list()).items[0].lastMessageText,"ạ");
  assert.equal(store.snapshot().threads.length,before.threads.length+1);
  assert.deepEqual(validateMockStore(store.snapshot()).errors,[]);
});

test("Chat 46–55,89: two logins, mark through loaded ID only, retry, reply, independent counts",async()=>{
  const {store,chat,list,open,api}=setup();
  const login=async (user,mode)=>{
    await ok(api.auth.logout());
    await ok(api.auth.login({email:store.snapshot().accounts.find(a=>a.id===user).email,password:"fixture"}));
    store.setMode(mode);
  };
  const send=text=>ok(chat.sendText({conversationId:id,text,requestId:text}));
  const a=await list(),first=await send("one");
  assert.equal((await list()).totalUnread,a.totalUnread);
  await login("user-002","tutor");
  assert.equal((await open()).unreadCount,1);
  assert.equal((await ok(chat.resolve({bookingId:"booking-001"}))).matches[0].id,id);
  assert.equal((await open()).participants[0].learnerReputation.mode,"learner");
  await login("user-001","learner");
  const second=await send("two");
  await login("user-002","tutor");
  const read=(throughMessageId,requestId)=>chat.markRead({throughMessageId,requestId,conversationId:id});
  store.config.errors["chat.markRead"]="NETWORK_ERROR";
  await fails(read(first.id,"r"),"NETWORK_ERROR");
  assert.equal((await open()).unreadCount,2);
  delete store.config.errors["chat.markRead"];
  assert.equal((await ok(read(first.id,"r"))).unreadCount,1);
  const before=store.snapshot();
  await ok(read(first.id,"r2"));
  assert.deepEqual(store.snapshot(),before);
  await ok(read(second.id,"r3"));
  await send("reply");
  await login("user-001","learner");
  const latest=await open();
  assert.equal(latest.lastMessageText,"reply");
  assert.equal((await list()).totalUnread,a.totalUnread+1);
  await ok(read((await ok(chat.listMessages(id))).items.at(-1).id,"r4"));
  assert.equal((await open()).unreadCount,0);
  assert.deepEqual((await list()).items.filter(t=>t.id!==id),a.items.filter(t=>t.id!==id));
});

test("Chat 56–70: nearest upcoming only, no place leakage across pairs or lifecycle",async()=>{
  const {store,open,change}=setup();
  const original=store.snapshot(),banner=(await open()).upcomingSession;
  assert.equal(banner.sessionId,"session-001");
  assert.equal(banner.locationLabel,original.bookings[0].meetingPlace.label);
  store.setSession("user-002","tutor");
  assert.equal((await open()).upcomingSession.mode,"tutor");
  await change(d=>{
    d.sessions=d.sessions.filter(s=>s.id===banner.sessionId);
    d.bookings=d.bookings.filter(b=>b.id===d.sessions[0].bookingId);
  });
  for(const status of ["pending","withdrawn","rejected"]){
    await change(d=>{d.bookings[0].status=status});
    assert.equal((await open()).upcomingSession,null);
  }
  await change(d=>{d.bookings[0].status="accepted"});
  for(const state of ["cancelled","completed","ended_for_absence","absence_confirmed","in_progress"]){
    await change(d=>{d.sessions[0].state=state});
    assert.equal((await open()).upcomingSession,null);
  }
  await change(d=>{d.sessions[0].state="confirmed";d.bookings[0].learnerId="user-025"});
  assert.equal((await open()).upcomingSession,null);
  await change(d=>{
    d.bookings[0].learnerId="user-001";
    d.bookings.push({...d.bookings[0],id:"near",startAt:"2026-12-22T02:00:00.000Z"});
    d.sessions.push({...d.sessions[0],id:"near",bookingId:"near"});
    d.attendance.push(...d.attendance.filter(a=>a.sessionId===banner.sessionId).map(a=>({...a,sessionId:"near"})));
  });
  assert.equal((await open()).upcomingSession.sessionId,"near");
  await change(d=>{d.attendance.find(a=>a.sessionId==="near"&&a.userId==="user-002").checkedOutAt=banner.startAt});
  assert.equal((await open()).upcomingSession.sessionId,banner.sessionId);
});

test("Chat 88: anchored older history survives simultaneous incoming inserts",async()=>{
  const {chat}=setup();
  const all=(await ok(chat.listMessages(id))).items.reverse();
  const older=cursor=>ok(chat.listMessages(id,{newestFirst:true,limit:3,cursor}));
  let p=await older(),items=[...p.items];
  await ok(chat.sendText({conversationId:id,text:"new",requestId:"new"}));
  while(p.nextCursor){p=await older(p.nextCursor);items.push(...p.items)}
  assert.deepEqual(items,all);
});

test("Chat 08,17,24,43,53,65–69: route parsing, outdated results, draft reconciliation and UTC+7",()=>{
  const {clock,dayLabel,entryFrom,distinct,badge,sessionPath,afterSend}=require("../src/features/chat/chat");
  const {requestGate}=require("../src/features/schedule/utils/schedule");
  const {avatarInitials}=require("../src/shared/components/ui/avatarInitials");
  const gate=requestGate(),first=gate.start(),second=gate.start();
  assert.equal(first(),false);
  assert.equal(second(),true);
  gate.invalidate();
  assert.equal(second(),false);
  assert.equal(avatarInitials("Đặng Thanh Ánh"),"ĐÁ");
  assert.equal(badge(0),undefined);
  assert.equal(badge(100),"99+");
  assert.deepEqual(entryFrom({conversationId:id}),{conversationId:id});
  assert.equal(entryFrom({conversationId:id,tutorId:target.tutorId}),undefined);
  assert.equal(entryFrom({bookingId:["bad"]}),undefined);
  assert.equal(entryFrom({userId:"user-025"}),undefined);
  assert.equal(sessionPath("tutor"),"/tutor-sessions/[sessionId]");
  assert.equal(sessionPath("learner"),"/sessions/[sessionId]");
  const now=Date.parse("2026-12-22T16:59:59Z"),next="2026-12-22T17:00:00Z";
  assert.equal(clock(next),"00:00");
  assert.equal(dayLabel(next,now),"Ngày mai");
  assert.equal(dayLabel(next,now+1000),"Hôm nay");
  assert.equal(afterSend("Tin đầuTin sau","Tin đầu"),"Tin sau");
  assert.equal(afterSend("Đổi ý","Tin đầu"),"Đổi ý");
  assert.deepEqual(distinct([{id:"2"},{id:"1"},{id:"1"}]),[{id:"2"},{id:"1"}]);
});

test("Chat 56–57,75–76,80: a request permits contact only between its participants without implying a lesson",async()=>{
  const {store,chat,list}=setup();
  const request={bookingId:"booking-041"};
  const before=store.snapshot();
  const learner=await ok(chat.resolve(request));
  assert.equal(learner.matches.length,0);
  assert.equal(learner.context.upcomingSession,null);
  assert.equal(learner.context.participants[0].learnerReputation,undefined);
  store.setSession("user-002","tutor");
  await fails(chat.resolve(request),"FORBIDDEN");
  store.setSession(learner.context.participants[1].userId,"tutor");
  const teacher=await ok(chat.resolve(request));
  assert.equal(teacher.context.participants[0].learnerReputation.userId,"user-001");
  assert.deepEqual(store.snapshot(),before);
  const sent=await ok(chat.sendText({target:request,text:"Chào bạn",requestId:"hello"}));
  store.setSession("user-001","learner");
  assert.equal((await ok(chat.resolve(request))).matches[0].id,sent.conversationId);
  const row=(await list()).items[0];
  assert.equal(row.id,sent.conversationId);
  assert.equal(row.unreadCount,1);
  assert.equal(row.upcomingSession,null);
  const after=store.snapshot();
  assert.deepEqual(after.notifications.slice(1),before.notifications);
  assert.equal(after.notifications[0].target.conversationId,sent.conversationId);
  for(const key of ["bookings","sessions","attendance","scores"])assert.deepEqual(after[key],before[key]);
});
