const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"), fs = require("node:fs");
require.extensions[".ts"] = (mod, path) => mod._compile(ts.transpileModule(fs.readFileSync(path, "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
}).outputText, path);

const { createReminderOpen } = require("../src/features/notifications/reminderOpen");
const { keyOf } = require("../src/features/notifications/reminders");
const { createMockServices, createMockStore } = require("../src/services/mock");
const tick = () => new Promise(resolve => setImmediate(resolve));
const ok = data => ({ ok: true, data });
const error = code => ({ ok: false, error: { code } });
const offline = error("OFFLINE");
const scope = { signedIn: true, mode: "learner", ready: true };
const row = { userId: "A", mode: "learner", sessionId: "one", kind: "check-in", at: "2026-12-22T08:00:00Z" };
const second = { ...row, sessionId: "two" };
const firstId = keyOf(row), nextId = keyOf(second);

function setup(...answers) {
  const log = { prompts: [], notices: [], routes: [], loads: 0, owner: "A", state: "confirmed" };
  const plan = { settings: { userId: "A", reminders: { remindersEnabled: true } },
    complete: true, reminders: [row, second] };
  const api = {
    auth: { getCurrentAccount: async () => ok({ id: log.owner }) },
    settings: { getReminderPlan: async () => {
      log.loads++;
      const response = answers.shift();
      return typeof response === "function" ? response() : response ?? ok(plan);
    } },
    session: { getSessionDetail: async (id, mode) => ok({
      id, state: log.state, checkInOpensAt: row.at,
      participants: [{ userId: "A", mode }], attendance: [{ userId: "A" }]
    }) }
  };
  const action = createReminderOpen(api, {
    prompt: n => { log.prompt = n; if (n !== null) log.prompts.push(n); },
    notice: reason => log.notices.push(reason),
    navigate: (mode, id) => log.routes.push([mode, id])
  });
  let unmount = action.bind(scope);
  return { log, plan, action, close: () => unmount(),
    change(next) { unmount(); unmount = action.bind({ ...scope, ...next }); },
    async open(id = firstId) { action.receive(id); await tick(); },
    async retry() { action.decide(log.prompt, true); await tick(); }
  };
}

test("11B · real mock plan resolves to the correct active lesson", async () => {
  const store = createMockStore({startAsDemo:true,delay:0,referenceTime:"2026-12-22T08:00:00+07:00"});
  const api = createMockServices(store);
  const { data } = await api.settings.getReminderPlan();
  const item = data.reminders.find(r => r.mode === scope.mode);
  assert.ok(item);
  const seen = [];
  const opener = createReminderOpen(api, {
    prompt: n => seen.push(n), notice: n => seen.push(n), navigate: (...args) => seen.push(args)
  });
  opener.bind(scope);
  opener.receive(keyOf(item));
  await tick();
  assert.deepEqual(seen, [[scope.mode, item.sessionId]]);
});
test("11B · OFFLINE prompts without a false invalid notice", async () => {
  const x = setup(offline); await x.open();
  assert.ok(x.log.prompt); assert.deepEqual(x.log.notices, []);
});
test("11B · rejected promise prompts", async () => {
  const x = setup(() => Promise.reject(Error())); await x.open();
  assert.ok(x.log.prompt); assert.equal(x.log.routes.length, 0);
});
test("11B · double retry opens once", async () => {
  const x = setup(offline); await x.open();
  const n = x.log.prompt;
  x.action.decide(n, true); x.action.decide(n, true); await tick();
  assert.deepEqual(x.log.routes, [["learner","one"]]); assert.equal(x.log.loads, 2);
});
test("11B · repeated failure waits for a new decision", async () => {
  const x = setup(offline, offline); await x.open(); await x.retry(); await tick();
  assert.equal(x.log.prompts.length, 2); assert.ok(x.log.prompt); assert.equal(x.log.loads, 2);
});
test("11B · dismiss retires tap and old callbacks", async () => {
  const x = setup(offline); await x.open();
  const n = x.log.prompt; x.action.decide(n, false); x.action.decide(n, true); await x.open();
  assert.equal(x.log.prompt, null); assert.equal(x.log.loads, 1); assert.deepEqual(x.log.routes, []);
});
test("11B · cancelled while waiting even if plan still contains the row", async () => {
  const x = setup(offline); await x.open(); x.log.state = "cancelled"; await x.retry();
  assert.deepEqual(x.log.notices, ["invalid"]); assert.deepEqual(x.log.routes, []);
});
test("11B · retry rechecks account even if old plan remains available", async () => {
  const x = setup(offline); await x.open(); x.log.owner = "B"; await x.retry();
  assert.deepEqual(x.log.notices, ["denied"]); assert.deepEqual(x.log.routes, []);
});
test("11B · logout invalidates in-flight plan before next login", async () => {
  let release;
  const x = setup(new Promise(r => { release = r; })); await x.open();
  x.change({signedIn:false, ready:false}); x.change({});
  release(ok(x.plan)); await tick();
  assert.equal(x.log.loads, 1); assert.deepEqual(x.log.routes, []); assert.deepEqual(x.log.prompts, []);
});
test("11B · role change retires old dialog", async () => {
  const x = setup(offline); await x.open(); const n = x.log.prompt;
  x.change({mode:"tutor"}); x.action.decide(n,true); await tick();
  assert.equal(x.log.prompt,null); assert.deepEqual(x.log.routes, []);
});
test("11B · duplicate before and after resolution is ignored", async () => {
  const x = setup(); x.action.receive(firstId); await x.open(); await x.open();
  assert.equal(x.log.loads,1); assert.deepEqual(x.log.routes,[["learner","one"]]);
});
test("11B · late failure cannot replace newer navigation", async () => {
  let release;
  const x = setup(new Promise(r => { release = r; })); await x.open(); await x.open(nextId);
  release(offline); await tick();
  assert.deepEqual(x.log.routes,[["learner","two"]]); assert.deepEqual(x.log.prompts,[]);
});
test("11B · a newer tap replaces the dialog and stale dismiss cannot cancel it", async () => {
  const x = setup(offline,offline); await x.open(); const old = x.log.prompt;
  await x.open(nextId); x.action.decide(old,false); await x.retry();
  assert.deepEqual(x.log.routes,[["learner","two"]]);
});
test("11B · cold tap waits for readiness, unmount discards result", async () => {
  const x = setup(); x.change({ready:false}); await x.open(); assert.equal(x.log.loads,0);
  x.change({}); x.close(); await tick(); assert.deepEqual(x.log.routes,[]);
});
test("11B · incomplete snapshot retries, removed reminder is invalid", async () => {
  const x = setup(); x.plan.complete=false; await x.open(); assert.ok(x.log.prompt);
  x.plan.complete=true; x.plan.reminders=[second]; await x.retry();
  assert.deepEqual(x.log.notices,["invalid"]); assert.deepEqual(x.log.routes,[]);
});
test("11B · access denial is distinct from network failure", async () => {
  const x = setup(error("FORBIDDEN")); await x.open();
  assert.deepEqual(x.log.notices,["denied"]); assert.deepEqual(x.log.prompts,[]);
});

const { colors, darkColors } = require("../src/shared/theme/colors");
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c,16)/255)
    .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return rgb[0]*.2126 + rgb[1]*.7152 + rgb[2]*.0722;
}

// Inspect the props sent to NativeSwitch. iOS/Android may further dim disabled controls.
const switchCode = ts.transpileModule(fs.readFileSync("src/shared/components/ui/Switch.tsx","utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText;
for (const [name, palette] of Object.entries({light: colors, dark: darkColors})) {
  test("11B · switch thumb/track " + name + " for reminder and tutor", () => {
    const component = {};
    const deps = {
      "react/jsx-runtime": { jsx: (_, props) => props },
      "react-native": { Switch: "NativeSwitch" },
      "@/shared/theme/ThemeProvider": { useColors: () => palette }
    };
    new Function("exports","require",switchCode)(component, id => deps[id]);
    for (const tutor of [false,true]) for (const disabled of [false,true]) {
      const props = component.Switch({ disabled, trackColor: tutor ? {true:palette.successAction} : undefined });
      assert.equal(props.trackColor.true, disabled ? palette.switchDisabled : tutor ? palette.successAction : palette.primaryAction);
      assert.equal(props.trackColor.false, disabled ? palette.switchDisabled : palette.switchOff);
      assert.equal(props.ios_backgroundColor, props.trackColor.false);
      for (const track of Object.values(props.trackColor))
        assert.ok((luminance(props.thumbColor)+.05)/(luminance(track)+.05) >= 3);
    }
  });
}
