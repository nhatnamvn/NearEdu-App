// node --test tests/auth.test.cjs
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

const { createMockStore, createMockServices } = require("../src/services/mock");
const { demoOtp, demoPhone, invalidDemoPassword } = require("../src/mocks/fixtures/credentials");
const { validateMockStore } = require("../src/mocks/validation/validateMockStore");
const { destination } = require("../src/features/auth/utils/destination");
const { runOnce } = require("../src/features/auth/utils/runOnce");
const v = require("../src/features/auth/utils/validation");

function setup(t) {
  const store = createMockStore({ delay: 0, referenceTime: "2026-12-21T02:00:00Z" });
  t.after(() => assert.deepEqual(validateMockStore(store.snapshot()).errors, []));
  return { store, ...createMockServices(store) };
}
async function success(call) {
  const r = await call;
  assert.equal(r.ok, true, r.error?.code);
  return r.data;
}
async function failure(call, code) {
  const r = await call;
  assert.equal(r.ok, false);
  assert.equal(r.error.code, code);
  return r.error;
}
const form = { fullName: "Nguyễn Thị Ánh", email: "phase06@example.com", phone: "0901234789",
  password: " local-only ", requestId: "register" };
const verify = (challenge, otp = demoOtp) => ({ requestId: v.requestId(), challengeId: challenge.id, otp });

test("Cold start and protected destinations separate session, mode and tutor activation", async t => {
  const { auth, store } = setup(t);
  assert.equal(store.currentUserId, null);
  await failure(auth.getCurrentAccount(), "UNAUTHORIZED");
  for (const mode of ["learner", "tutor"]) {
    assert.equal(destination("booting", mode, true), "index");
    for (const state of ["signedOut", "authenticating"]) assert.equal(destination(state, mode, true), "(auth)");
    assert.equal(destination("signedIn", mode, true), mode);
  }
  assert.equal(destination("signedIn", "tutor", false), "tutor-setup");
});

test("Vietnamese names, email, phone, exact password confirmation and pasted codes", () => {
  assert.ok(v.required("   "));
  assert.equal(v.required(form.fullName), undefined);
  assert.equal(v.required("x"), undefined);
  assert.ok(v.confirmation(" x", "x"));
  assert.equal(v.confirmation(" x", " x"), undefined);
  for (const email of [" ", "a@", "a.b", "a@@b.com", "a @example.org"]) assert.ok(v.emailError(email));
  assert.equal(v.emailError("  "+form.email+" "), undefined);
  assert.ok(v.phoneError("abc"));
  assert.equal(v.phoneError("090 123 4789"), undefined);
  assert.equal(v.maskedPhone(form.phone), "090 ••• 789");
  assert.equal(v.digits("0 12-34a56"), "012345");
  assert.equal(v.otpError(v.digits(demoOtp)), undefined);
  assert.ok(v.otpError("01234"));
});

test("Same visible login failure, separate duplicate fields, retry offline and network", async t => {
  const { auth, store } = setup(t);
  const account = store.snapshot().accounts[0];
  const credentials = { email: account.email, password: form.password };
  const bad = await failure(auth.login({...credentials, password: invalidDemoPassword}), "UNAUTHORIZED");
  const missing = await failure(auth.login(form), "NOT_FOUND");
  assert.equal(v.loginError(bad), v.loginError(missing));
  assert.match((await failure(auth.register({...form, email: account.email}), "VALIDATION_ERROR")).message, /email/i);
  assert.match((await failure(auth.register({...form, phone: demoPhone}), "VALIDATION_ERROR")).message, /điện thoại/i);
  for (const [flag, code] of [["offline", "OFFLINE"], ["networkError", "NETWORK_ERROR"]]) {
    store.config[flag] = true;
    const error = await failure(auth.login(credentials), code);
    assert.equal(v.loginError(error), error.message);
    assert.equal(store.currentUserId, null);
    store.config[flag] = false;
  }
  assert.equal((await success(auth.login(credentials))).userId, account.id);
});

for (const initialMode of [undefined, "learner", "tutor"]) {
  test("Registration, resend, one session, no tutor profile or verification: " + (initialMode ?? "default"), async t => {
    const { store, auth, profile } = setup(t);
    const before = store.snapshot();
    const mode = initialMode ?? "learner";
    const first = await success(auth.register({...form, initialMode}));
    assert.equal(first.purpose, "registration");
    assert.equal(store.currentUserId, null);
    assert.deepEqual(store.snapshot().accounts, before.accounts);
    assert.equal(v.timing(first, Date.parse(store.now())).countdown, "01:00");
    const resend = { requestId: "send", challengeId: first.id };
    await failure(auth.resendOtp(resend), "TOO_EARLY");
    await failure(auth.verifyOtp(verify(first, "111111")), "VALIDATION_ERROR");
    assert.equal(Date.parse(first.expiresAt) - Date.parse(store.now()), 300000);
    store.setTime(first.expiresAt);
    assert.deepEqual(v.timing(first, Date.parse(store.now())), { expired: true, countdown: "00:00", seconds: 0 });
    await failure(auth.verifyOtp(verify(first)), "INVALID_STATE");
    const next = await success(auth.resendOtp(resend));
    assert.notEqual(first.id, next.id);
    await failure(auth.verifyOtp(verify(first)), "NOT_FOUND");
    await failure(auth.getCurrentAccount(), "UNAUTHORIZED");
    const responses = await Promise.all([auth.verifyOtp(verify(next)), auth.verifyOtp(verify(next))]);
    assert.equal(responses.filter(r => r.ok).length, 1);
    const verified = responses.find(r => r.ok).data;
    assert.equal(verified.purpose, "registration");
    assert.equal(verified.initialMode, mode);
    assert.equal(store.activeMode, mode);
    const account = await success(auth.getCurrentAccount());
    assert.equal(verified.session.userId, account.id);
    assert.equal(account.email, form.email);
    assert.equal(account.fullName, form.fullName);
    assert.equal(await success(profile.getTutorProfile()), null);
    assert.equal(destination("signedIn", mode, false), mode === "learner" ? "learner" : "tutor-setup");
    const after = store.snapshot();
    assert.deepEqual(after.accounts.slice(0, -1), before.accounts);
    assert.equal(after.accounts.length, before.accounts.length + 1);
    assert.deepEqual(after.tutors, before.tutors);
    assert.deepEqual(after.verifications, before.verifications);
    assert.equal(JSON.stringify(after).includes(form.password), false);
    await success(auth.logout());
    await failure(auth.getCurrentAccount(), "UNAUTHORIZED");
    await failure(auth.verifyOtp(verify(next)), "INVALID_STATE");
    assert.equal((await success(auth.login(form))).userId, account.id);
  });
}

test("Password recovery requires its own verified, unexpired, single-use challenge and never signs in", async t => {
  const { auth, store } = setup(t);
  const registration = await success(auth.register(form));
  const forgot = () => success(auth.forgotPassword({ phone: demoPhone, requestId: v.requestId() }));
  const a = await forgot(), b = await forgot();
  const reset = (challenge, resetProof) => auth.resetPassword({
    challengeId: challenge.id, resetProof, newPassword: form.password, requestId: v.requestId(),
  });
  await failure(reset(a), "FORBIDDEN");
  const proofA = await success(auth.verifyOtp(verify(a)));
  const proofB = await success(auth.verifyOtp(verify(b)));
  assert.equal(proofA.purpose, "password_reset");
  assert.equal("session" in proofA, false);
  await failure(reset(registration, proofA.resetProof), "FORBIDDEN");
  await failure(reset(b, proofA.resetProof), "FORBIDDEN");
  await success(reset(a, proofA.resetProof));
  await failure(reset(a, proofA.resetProof), "INVALID_STATE");
  store.setTime(b.expiresAt);
  await failure(reset(b, proofB.resetProof), "INVALID_STATE");
  await failure(auth.getCurrentAccount(), "UNAUTHORIZED");
});

test("Two presses before a render submit once and unlock on rejection", async () => {
  const lock = { current: false };
  let calls = 0;
  const submit = () => runOnce(lock, async () => { calls++; });
  await Promise.all([submit(), submit()]);
  assert.equal(calls, 1);
  await assert.rejects(runOnce(lock, async () => { throw Error("simulated"); }));
  await submit();
  assert.equal(calls, 2);
});
