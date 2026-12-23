const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod,path) => mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"),
  {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,path);
const { createMockStore, createMockServices } = require("../src/services/mock");
const { draftFor, dirty, fieldErrors, saveDraft, checkMode, scoreLabel, restricted } = require("../src/features/profile/account");
const { destination } = require("../src/features/auth/utils/destination");
const { runOnce } = require("../src/features/auth/utils/runOnce");
const { avatarInitials } = require("../src/shared/components/ui/avatarInitials");
const { demoOtp } = require("../src/mocks/fixtures/credentials");
const secret = () => require("node:crypto").randomUUID();
async function ok(r) { const res = await r; assert.equal(res.ok,true,res.error?.code); return res.data; }
async function fail(r,code) { assert.equal((await r).error?.code,code); }
function setup() {
  const store = createMockStore({delay:0,referenceTime:"2026-12-21T09:00:00+07:00"});
  const api = createMockServices(store);
  const db = store.snapshot(), a = db.accounts[0], b = db.accounts[24], pwd = secret();
  const login = (user=a,password=pwd) => api.auth.login({ email:user.email,password });
  const me = () => ok(api.profile.getMyProfile());
  return {store,api,db,a,b,login,me,pwd};
}

test("H1 TC01–08 · current account, fallback and long identity",async()=>{
  const {api,a,b,login,me,store,pwd} = setup();
  await fail(api.profile.getMyProfile(),"UNAUTHORIZED");
  await ok(login());
  const p = await me();
  assert.deepEqual(p.account,a);
  assert.equal(p.account.avatarUrl,undefined);
  assert.equal(avatarInitials("  đặng Thị Ánh "),"ĐÁ");
  assert.equal(avatarInitials("Ân"),"Â");
  assert.equal(avatarInitials("  " ),"?");
  assert.ok(!JSON.stringify(p).includes(b.email) && !JSON.stringify(p).includes(pwd));
  assert.doesNotMatch(JSON.stringify(p),/password|token|hash/i);
  const email="long".repeat(14)+"@example.com",fullName="Nguyễn Thị ".repeat(12)+"Ý";
  await ok(store.run("profile.getMyProfile",c=>{ Object.assign(c.db.accounts[0],{email,fullName}); }));
  assert.equal((await me()).account.email,email);
  assert.equal(draftFor((await me()).account).fullName,fullName);
});

test("H2 TC09–18,65,66,70,71 · locked contacts, versioned identity and immutable history",async()=>{
  const {api,a,b,login,me,store,db} = setup();
  await ok(login());
  const draft = draftFor(a);
  assert.equal(dirty(a,draft),false);
  for (const fullName of ["","   "]) {
    assert.ok(fieldErrors({...draft,fullName}).fullName);
    await fail(api.profile.updateAccount({requestId:secret(),fullName}),"VALIDATION_ERROR");
  }
  for (const fields of [{phone:"0901234567"},{phone:"bad"},{phone:a.phone},{phone:b.phone},{email:b.email},
    {avatarUrl:"data:image/png;base64,abc"},{avatarUrl:"mock://evidence/photo"},{expectedUserId:b.id}]) {
    await fail(api.profile.updateAccount({requestId:secret(),fullName:"An",...fields}),fields.expectedUserId?"FORBIDDEN":"VALIDATION_ERROR");
  }
  const edit = {...draft,fullName:"  Đỗ Ánh  ",avatarUrl:"file:///local-photo.jpg"};
  store.config.networkError=true;
  await fail(saveDraft(api.profile,a,edit),"NETWORK_ERROR");
  store.config.networkError=false;
  assert.deepEqual(store.snapshot(),db);
  await ok(saveDraft(api.profile,a,edit));
  await fail(saveDraft(api.profile,a,edit),"INVALID_STATE");
  const now = (await me()).account;
  assert.equal(now.fullName,"Đỗ Ánh");
  assert.equal(now.phone,a.phone);
  assert.equal(now.avatarUrl,edit.avatarUrl);
  assert.deepEqual(await ok(api.auth.getCurrentAccount()),now);
  assert.deepEqual(store.snapshot(),{...db,accounts:[now,...db.accounts.slice(1)]});
  const lesson = await ok(api.session.getSessionDetail("session-001"));
  const person = lesson.participants.find(x=>x.userId===a.id);
  assert.equal(person.displayName,now.fullName);
  assert.equal(person.avatarUrl,now.avatarUrl);
  const review = db.reviews.find(x=>x.learnerId===a.id);
  const page = await ok(api.review.listTutorReviews(review.tutorId));
  const byline = page.items.find(x=>x.id===review.id);
  assert.equal(byline.learnerName,now.fullName);
  assert.equal(byline.learnerAvatarUrl,now.avatarUrl);
  await ok(login(b));
  const view = await ok(api.discovery.getTutorDetail(db.tutors[0].id));
  assert.equal(view.displayName,now.fullName);
  assert.equal(view.avatarUrl,now.avatarUrl);
});

test("H3 TC19–26 · role isolation, decision, restriction, rollover and public projection",async()=>{
  const {api,a,me,store,db} = setup();
  store.setSession(a.id);
  const start = (await me()).learnerReputation;
  const tutor = (await ok(api.profile.getTutorProfile())).tutorReputation;
  assert.notEqual(start.score,tutor.score);
  assert.deepEqual(start,db.scores.learners[0]);
  assert.equal(scoreLabel(4.5),"4,5/5");
  const b = db.bookings[0];
  store.setTime(new Date(Date.parse(b.startAt)-60000));
  const session = await ok(api.session.cancelSession({sessionId:"session-001",reason:"Bận",requestId:secret()}));
  store.setSession("user-002","tutor");
  await ok(api.session.respondToCancellation({cancellationId:session.cancellation.id,response:"forgiven",requestId:secret()}));
  store.setSession(a.id);
  assert.equal((await me()).learnerReputation.score,start.score-0.5);
  assert.deepEqual((await ok(api.profile.getTutorProfile())).tutorReputation,tutor);
  assert.doesNotMatch(JSON.stringify(await ok(api.discovery.getTutorDetail("tutor-002"))),/Reputation|"score"/);
  store.setSession("user-023");
  for (let i=0;i<2;i++) {
    const value = (await me()).learnerReputation;
    assert.equal(scoreLabel(value.score),"0/5");
    assert.ok(restricted(value));
    assert.equal((await ok(checkMode(api,"tutor"))).restricted,false);
  }
  store.setTime("2027-01-01T00:00:00+07:00");
  assert.equal((await me()).learnerReputation.score,5);
});

test("H4 TC27–34,37,38 · atomic credential change, login and redaction",async()=>{
  const {api,a,b,store,login,pwd,db} = setup();
  const other=secret(),next=secret();
  await ok(login(b,other));
  await ok(login());
  const d = {...draftFor(a),fullName:"Hà An",currentPassword:pwd,newPassword:next,confirm:next};
  for (const patch of [{currentPassword:" "},{newPassword:" "},{newPassword:pwd},{confirm:pwd}]) {
    assert.ok(Object.values(fieldErrors({...d,...patch})).some(Boolean));
  }
  const bad=await saveDraft(api.profile,a,{...d,currentPassword:secret()});
  assert.equal(bad.error.code,"VALIDATION_ERROR");
  assert.ok(bad.error.fieldErrors.currentPassword[0]);
  await fail(saveDraft(api.profile,a,{...d,newPassword:" "}),"VALIDATION_ERROR");
  await fail(saveDraft(api.profile,a,{...d,newPassword:pwd}),"VALIDATION_ERROR");
  store.config.offline=true;
  await fail(saveDraft(api.profile,a,d),"OFFLINE");
  store.config.offline=false;
  assert.deepEqual(store.snapshot(),db);
  const saved = await saveDraft(api.profile,a,d);
  await ok(saved);
  assert.equal(store.currentUserId,a.id);
  assert.equal((await ok(api.auth.getCurrentAccount())).fullName,d.fullName);
  await ok(api.auth.logout());
  await fail(login(),"UNAUTHORIZED");
  await ok(login(a,next));
  await ok(api.auth.logout());
  await ok(login(b,other));
  assert.deepEqual(await ok(api.auth.getCurrentAccount()),b);
  const output = JSON.stringify([bad,saved,store.snapshot(),await ok(api.profile.getMyProfile())]);
  for(const s of [pwd,next,other]) assert.ok(!output.includes(s));
  assert.deepEqual(bad.error.fieldErrors,{currentPassword:["Mật khẩu hiện tại không đúng."]});
  assert.ok(!/password|hash/i.test(JSON.stringify([saved,store.snapshot(),await ok(api.profile.getMyProfile())])));
  assert.doesNotMatch(fs.readFileSync("src/mocks/handlers/accounts.ts","utf8"),/console\./);
});

test("H5 TC35 · simultaneous saves use one form lock",async()=>{
  const {api,login,a,pwd}=setup();
  await ok(login());
  const lock={current:false}, value=secret();
  let calls=0;
  const save=()=>runOnce(lock,async()=>{
    calls++;
    await ok(saveDraft(api.profile,a,{...draftFor(a),currentPassword:pwd,newPassword:value,confirm:value}));
  });
  await Promise.all([save(),save()]);
  assert.equal(calls,1);
  assert.equal(lock.current,false);
});

test("H6 · registration and recovery bind mock credentials to the right account",async()=>{
  const {api}=setup();
  const form={email:"new-h@example.com",phone:"0905432186",password:secret(),fullName:"An"};
  const verify=challengeId=>ok(api.auth.verifyOtp({challengeId,requestId:secret(),otp:demoOtp}));
  await verify((await ok(api.auth.register({...form,requestId:secret()}))).id);
  await ok(api.auth.logout());
  await fail(api.auth.login({...form,password:secret()}),"UNAUTHORIZED");
  const proof=await verify((await ok(api.auth.forgotPassword({phone:form.phone,requestId:secret()}))).id);
  const value=secret();
  await ok(api.auth.resetPassword({...proof,requestId:secret(),newPassword:value}));
  await fail(api.auth.login(form),"UNAUTHORIZED");
  await ok(api.auth.login({...form,password:value}));
});

test("H7 TC39–51,54,55,71,72 · mode decisions and stable relationships",async()=>{
  const {api,store,db}=setup();
  for (const n of [0,14,23,24]) {
    const user=db.accounts[n];
    store.setSession(user.id);
    const row=db.tutors.find(t=>t.userId===user.id);
    if (n===0 || n===14) assert.equal(db.verifications.findLast(v=>v.tutorId===row.id).status,n===0?"approved":"pending");
    for (let i=0;i<3;i++) {
      const result=await ok(checkMode(api,"tutor",user.id));
      assert.equal(result.tutorActive,!!row);
      if (row) {
        assert.notEqual(row.id,user.id);
        assert.equal(result.restricted,n===23);
      } else assert.equal(result.setup,"missing");
      assert.equal(destination("signedIn",result.mode,result.tutorActive),row?"tutor":"tutor-setup");
      store.setMode(result.mode);
      assert.equal((await ok(api.auth.getCurrentAccount())).id,user.id);
      await fail(api.booking.getMyBookings({schedule:"history"}),"FORBIDDEN");
      const back=await ok(checkMode(api,"learner"));
      store.setMode(back.mode);
      assert.equal(destination("signedIn",back.mode,result.tutorActive),"learner");
      assert.equal(store.currentUserId,user.id);
    }
    assert.deepEqual(store.snapshot(),db);
  }
  store.setSession(db.accounts[0].id);
  await ok(store.run("profile.getTutorProfile",c=>{delete c.db.tutors[0].activatedAt;}));
  const before=store.snapshot();
  assert.equal((await ok(checkMode(api,"tutor"))).setup,"draft");
  assert.deepEqual(store.snapshot(),before);
});

test("H8 TC52,53,63 · unavailable, forbidden, expired and missing are distinct",async()=>{
  const {store,api,login,b}=setup();
  await ok(login());
  await fail(checkMode(api,"tutor",b.id),"FORBIDDEN");
  for(const code of ["NETWORK_ERROR","OFFLINE","NOT_FOUND","FORBIDDEN","UNAUTHORIZED"]) {
    store.config.errors["profile.getTutorProfile"]=code;
    await fail(checkMode(api,"tutor"),code);
    assert.equal(store.activeMode,"learner");
  }
  store.config.errors={};
  store.config.errors["auth.logout"]="NETWORK_ERROR";
  await fail(api.auth.logout(),"NETWORK_ERROR");
  assert.ok(store.currentUserId);
  store.setSession(null);
  await fail(checkMode(api,"tutor"),"UNAUTHORIZED");
});

test("H9 TC56–64 · logout interrupts reads and writes and isolates A/B",async()=>{
  const {store,api,db,login,me,a,b}=setup();
  await ok(login());
  store.config.delay=10;
  const read=api.profile.getMyProfile();
  const write=saveDraft(api.profile,a,{...draftFor(a),fullName:"Đổi nhầm"});
  await ok(api.auth.logout());
  assert.equal(store.currentUserId,null);
  await fail(read,"UNAUTHORIZED");
  await fail(write,"UNAUTHORIZED");
  await fail(api.auth.getCurrentAccount(),"UNAUTHORIZED");
  assert.equal(destination("signedOut","learner",true),"(auth)");
  await ok(login(b));
  const current=await me();
  assert.deepEqual(current.account,b);
  assert.equal(current.learnerReputation.userId,b.id);
  await fail(saveDraft(api.profile,a,{...draftFor(a),fullName:"Trễ"}),"FORBIDDEN");
  for(const schedule of ["history","pending","upcoming"]) {
    const rows=await ok(api.booking.getMyBookings({schedule}));
    assert.ok(rows.items.every(x=>x.learnerId===b.id));
  }
  assert.deepEqual(store.snapshot(),db);
});

test("H10 TC67–69 · schedule source, only completed student sessions counted",async()=>{
  const {api,db,a,login}=setup();
  await ok(login());
  const rows=await ok(api.booking.getMyBookings({schedule:"history"}));
  const ids=rows.items.filter(x=>x.session?.state==="completed").map(x=>x.session.id);
  const expected=db.sessions.filter(s=>s.state==="completed" && db.bookings.find(b=>b.id===s.bookingId).learnerId===a.id);
  assert.deepEqual(ids.sort(),expected.map(s=>s.id).sort());
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(rows.items.some(x=>x.session?.state==="cancelled"));
  assert.ok(db.sessions.some(s=>s.state==="completed" && !ids.includes(s.id)));
});

test("H11 TC36,47,48 · no implicit password setup and same login after switching modes",async()=>{
  const {store,api,a,login,pwd}=setup();
  const password=secret();
  const input={...draftFor(a),currentPassword:pwd,newPassword:password,confirm:password};
  store.setSession(a.id);
  await fail(saveDraft(api.profile,a,input),"VALIDATION_ERROR");
  await ok(login());
  store.setMode((await ok(checkMode(api,"tutor"))).mode);
  store.setMode((await ok(checkMode(api,"learner"))).mode);
  await ok(saveDraft(api.profile,a,input));
  await ok(api.auth.logout());
  await fail(login(),"UNAUTHORIZED");
  await ok(login(a,password));
});

test("H12 TC38,54,55,58 · source boundaries for protected routes and secret handling",()=>{
  const root=fs.readFileSync("src/app/_layout.tsx","utf8");
  for(const tag of ["AuthProvider","ActiveModeProvider"]) {
    assert.equal(root.split("<"+tag+">").length,2);
  }
  const guards=root.split("<Stack.Protected").map(x=>x.split("</Stack.Protected>")[0]);
  const account=guards.find(x=>x.includes('name="account-security"'));
  assert.ok(account?.includes('guard={target === "learner" || target === "tutor"}'));
  assert.ok(account.includes("gestureEnabled: false"));
  const screen=fs.readFileSync("src/features/profile/AccountSecurityScreen.tsx","utf8");
  assert.ok(screen.includes('mode === "tutor" ? "/tutor/profile" : "/learner/profile"'));
  assert.equal(guards.filter(x=>x.includes('name="account-security"')).length,1);
  for(const file of fs.readdirSync("src/features/profile")) {
    const s=fs.readFileSync("src/features/profile/"+file,"utf8");
    assert.doesNotMatch(s,/console\.|AsyncStorage|SecureStore|[\/]mocks[\/]|createMockStore|params:/);
  }
});
