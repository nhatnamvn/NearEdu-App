const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"), fs = require("node:fs");
require.extensions[".ts"] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"), {
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
}).outputText,file);

const {createMockStore,createMockServices}=require("../src/services/mock");
const {demoOtp}=require("../src/mocks/fixtures/credentials");
const {linkFixturePassword}=require("../src/mocks/fixtures/google");
const {validateMockStore}=require("../src/mocks/validation/validateMockStore");
const {destination}=require("../src/features/auth/utils/destination");
const referenceTime="2026-12-22T12:00:00Z",phone="0907771234";
async function ok(call){
  const r=await call;
  assert.equal(r.ok,true,r.error?.message);
  return r.data;
}
async function fail(call,code){
  const r=await call;
  assert.equal(r.ok,false);
  assert.equal(r.error.code,code);
}
function fixture(){
  const store=createMockStore({delay:0,referenceTime});
  const {auth,profile}=createMockServices(store);
  const provider=store.google.provider;
  let i=0,flowId;
  const send=(action,values={})=>auth.google({action,flowId,requestId:"call-"+ ++i,...values});
  const select=id=>{flowId=provider.select(id);return send("exchange")};
  const cancel=()=>provider.cancel(flowId);
  const start=async(id="G03")=>{
    assert.equal((await ok(select(id))).stage,"phone");
    return (await ok(send("phone",{phone}))).challenge.id;
  };
  const verify=async()=>ok(send("verify",{challengeId:await start(),otp:demoOtp}));
  return {store,auth,profile,send,select,cancel,start,verify};
}

for(const [id,mode] of [["G01","learner"],["G02","tutor"],["G05","learner"]]){
  test("10D.1 linked identity "+id+" preserves the existing graph",async()=>{
    const x=fixture(), before=x.store.snapshot();
    const result=await ok(x.select(id));
    assert.equal(result.stage,"signedIn");
    assert.equal(result.mode,mode);
    assert.equal((await ok(x.auth.getCurrentAccount())).id,result.session.userId);
    assert.equal((await ok(x.profile.getMyProfile())).googleAccess,"linked");
    if(id==="G05")assert.equal((await ok(x.profile.getMyProfile())).learnerReputation.canBook,false);
    if(mode==="tutor")assert.ok((await ok(x.profile.getTutorProfile())).activatedAt);
    assert.deepEqual(x.store.snapshot(),before);
    x.store.setMode("learner");
    await ok(x.auth.logout());
    assert.equal((await ok(x.select(id))).mode,"learner");
  });
}

for(const initialMode of ["learner","tutor"]){
  test("10D.1 new "+initialMode+" commits once, no implicit password or tutor activation",async()=>{
    const x=fixture(), before=x.store.snapshot();
    assert.equal((await x.verify()).stage,"role");
    assert.deepEqual(x.store.snapshot().accounts,before.accounts);
    await fail(x.auth.getCurrentAccount(),"UNAUTHORIZED");
    x.store.config.delay=2;
    const attempts=await Promise.all([x.send("complete",{initialMode}),x.send("complete",{initialMode})]);
    assert.equal(attempts.filter(r=>r.ok).length,1);
    const me=await ok(x.auth.getCurrentAccount());
    assert.equal((await ok(x.profile.getMyProfile())).googleAccess,"only");
    assert.equal(x.store.snapshot().accounts.length,before.accounts.length+1);
    assert.deepEqual(x.store.snapshot().tutors,before.tutors);
    assert.equal(await ok(x.profile.getTutorProfile()),null);
    assert.equal(destination("signedIn",x.store.activeMode,false),initialMode==="learner"?"learner":"tutor-setup");
    assert.deepEqual(validateMockStore(x.store.snapshot()).errors,[]);
    await fail(x.profile.changePassword({requestId:"secret",currentPassword:"no",newPassword:"none"}),"VALIDATION_ERROR");
    await ok(x.auth.logout());
    await fail(x.auth.login({email:me.email,password:linkFixturePassword}),"UNAUTHORIZED");
    await fail(x.auth.forgotPassword({phone,requestId:"reset"}),"FORBIDDEN");
    assert.equal((await ok(x.select("G03"))).session.userId,me.id);
    assert.equal(x.store.snapshot().accounts.length,before.accounts.length+1);
  });
}

test("10D.1 matching email needs explicit consent and existing proof, both login methods remain",async()=>{
  const x=fixture(),before=x.store.snapshot();
  const {identity}=await ok(x.select("G04"));
  await fail(x.send("link",{password:linkFixturePassword,confirm:false}),"FORBIDDEN");
  await fail(x.send("link",{password:"incorrect",confirm:true}),"UNAUTHORIZED");
  assert.equal(x.store.currentUserId,null);
  const {session}=await ok(x.send("link",{password:linkFixturePassword,confirm:true}));
  assert.deepEqual(x.store.snapshot(),before);
  assert.equal((await ok(x.profile.getMyProfile())).googleAccess,"linked");
  await ok(x.auth.logout());
  assert.equal((await ok(x.auth.login({email:identity.email,password:linkFixturePassword}))).userId,session.userId);
  await ok(x.auth.logout());
  assert.equal((await ok(x.select("G04"))).session.userId,session.userId);
});

test("10D.1 errors, lock and cancellation before a delayed exchange",async()=>{
  const x=fixture();
  await fail(x.select("G07"),"UNAUTHORIZED");
  await fail(x.select("G08"),"FORBIDDEN");
  x.store.config.delay=10;
  const old=x.select("G01");
  x.cancel();
  await fail(old,"INVALID_STATE");
  assert.equal(x.store.currentUserId,null);
  x.store.config.offline=true;
  await fail(x.select("G03"),"OFFLINE");
  x.store.config.offline=false;
  assert.equal((await ok(x.send("exchange"))).stage,"phone");
});

test("10D.1 invalid phones, whitespace, normalized duplicate and no premature registration",async()=>{
  const x=fixture();
  await x.verify();
  await ok(x.send("complete",{initialMode:"learner"}));
  await ok(x.auth.logout());
  const state=await ok(x.select("G06"));
  assert.equal(state.identity.avatarUrl,undefined);
  for(const value of ["","    ","094","1234567890","090 777 1234","+84907771234","abc"]){
    await fail(x.send("phone",{phone:value}),"VALIDATION_ERROR");
  }
  assert.equal((await ok(x.send("phone",{phone:" +84 91 777 1234 "}))).stage,"otp");
});

test("10D.1 challenge purpose, wrong OTP, expiry, resend, change and older tickets",async()=>{
  const x=fixture();
  const id=await x.start();
  const verify=challengeId=>x.send("verify",{challengeId,otp:demoOtp});
  await fail(x.send("complete",{initialMode:"learner"}),"INVALID_STATE");
  await fail(x.auth.verifyOtp({challengeId:id,otp:demoOtp,requestId:"other"}),"NOT_FOUND");
  const other=await ok(x.auth.register({requestId:"reg",phone:"0901234567",fullName:"Test",email:"a@example.invalid",password:"example"}));
  await fail(verify(other.id),"INVALID_STATE");
  await fail(x.send("verify",{challengeId:id,otp:"bad"}),"VALIDATION_ERROR");
  await fail(x.send("resend",{challengeId:id}),"TOO_EARLY");
  x.store.setTime("2026-12-22T12:05:00Z");
  await fail(verify(id),"INVALID_STATE");
  const next=await ok(x.send("resend",{challengeId:id}));
  assert.equal(next.challenge.purpose,"google_registration");
  await fail(verify(id),"INVALID_STATE");
  await ok(x.send("change"));
  await fail(verify(next.challenge.id),"INVALID_STATE");
  const last=await ok(x.send("phone",{phone:"0987654321"}));
  await ok(x.select("G06"));
  await fail(verify(last.challenge.id),"INVALID_STATE");
  assert.equal(x.store.currentUserId,null);
});

test("10D.1 cancelling final submit keeps account and link creation atomic",async()=>{
  const x=fixture();
  await x.verify();
  const before=x.store.snapshot();
  x.store.config.delay=8;
  const finish=x.send("complete",{initialMode:"tutor"});
  x.cancel();
  await fail(finish,"INVALID_STATE");
  assert.deepEqual(x.store.snapshot(),before);
  assert.equal(x.store.currentUserId,null);
  assert.equal((await ok(x.select("G03"))).stage,"phone");
});

test("10D.1 linking respects changed credentials, reset drops all pending and linked state",async()=>{
  const x=fixture(), email=x.store.snapshot().accounts[0].email;
  await ok(x.auth.login({email,password:linkFixturePassword}));
  const secret="changed-for-test";
  await ok(x.profile.changePassword({requestId:"change",currentPassword:linkFixturePassword,newPassword:secret}));
  await ok(x.auth.logout());
  await ok(x.select("G04"));
  await fail(x.send("link",{password:linkFixturePassword,confirm:true}),"UNAUTHORIZED");
  await ok(x.send("link",{password:secret,confirm:true}));
  await ok(x.auth.logout());
  await fail(x.auth.login({email,password:linkFixturePassword}),"UNAUTHORIZED");
  await ok(x.auth.login({email,password:secret}));
  assert.ok(!JSON.stringify(x.store.snapshot()).includes(secret));
  x.store.reset();
  assert.equal((await ok(x.select("G04"))).stage,"link");
});

test("10D.1 provider is development-only, API and production do not fall back",async()=>{
  const {createServices}=require("../src/services/createServices");
  const prev={NODE_ENV:process.env.NODE_ENV,EXPO_PUBLIC_USE_MOCK:process.env.EXPO_PUBLIC_USE_MOCK};
  try{
    process.env.NODE_ENV="development";
    process.env.EXPO_PUBLIC_USE_MOCK="true";
    const services=await createServices();
    assert.ok(services.developmentGoogle.choices.length>=7);
    process.env.EXPO_PUBLIC_USE_MOCK="false";
    await assert.rejects(createServices(),/API adapter/);
    process.env.NODE_ENV="production";
    process.env.EXPO_PUBLIC_USE_MOCK="true";
    await assert.rejects(createServices(),/API adapter/);
  }finally{
    for(const [k,v] of Object.entries(prev)){
      if(v===undefined)delete process.env[k];else process.env[k]=v;
    }
  }
});
