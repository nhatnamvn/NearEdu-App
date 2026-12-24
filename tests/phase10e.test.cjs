const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const read = file => fs.readFileSync(file, "utf8");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(read(file), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
}).outputText, file);
const { resolveTheme, preferenceStore } = require("../src/shared/theme/preference");
const { colors, darkColors } = require("../src/shared/theme/colors");
const articles = require("../src/features/settings/content");

function device(value = null) {
  return { async read() { return value; }, async write(next) { value = next; } };
}
test("10E · new device follows system", async () => {
  assert.deepEqual(await preferenceStore(device()).load(), { value: "system", failed: false });
});
test("10E · system follows changes and falls back to light", () => {
  assert.deepEqual(["light","dark",null,undefined,"dark","light"].map(s => resolveTheme("system", s)),
    ["light","dark","light","light","dark","light"]);
});
for (const choice of ["light","dark"]) test("10E · manual " + choice + " overrides OS", () => {
  for (const os of ["light","dark",null]) assert.equal(resolveTheme(choice, os), choice);
});
test("10E · each choice survives reopening the same device", async () => {
  const storage = device();
  for (const value of ["dark","light","system"]) {
    await preferenceStore(storage).save(value, () => {});
    assert.deepEqual(await preferenceStore(storage).load(), { value, failed: false });
  }
});
test("10E · invalid persisted choice", async () => {
  assert.equal((await preferenceStore(device("DARK")).load()).value, "system");
});
test("10E · read error does not block startup or overwrite storage", async () => {
  const broken = preferenceStore({ read: async () => { throw Error(); }, write: assert.fail });
  assert.deepEqual(await broken.load(), { value: "system", failed: true });
});
test("10E · failed save can be retried", async () => {
  let count = 0;
  const events = [];
  const store = preferenceStore({ ...device(), write: async () => { if (!count++) throw Error(); } });
  for (let i = 0; i < 2; i++) await store.save("dark", failed => events.push(failed));
  assert.deepEqual(events, [true,false]);
});
test("10E · slow first write, stale failure and rapid choices cannot reverse latest choice", async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const writes = [], reports = [];
  const store = preferenceStore({ ...device(), async write(value) {
    writes.push(value);
    if (value === "light") { await gate; throw Error(); }
  } });
  const done = ["light","system","dark"].map(v => store.save(v, failed => reports.push([v,failed])));
  await Promise.resolve();
  assert.deepEqual(writes, ["light"]);
  release();
  await Promise.all(done);
  assert.deepEqual(writes, ["light","system","dark"]);
  assert.deepEqual(reports, [["dark",false]]);
});

const root = read("src/app/_layout.tsx");
test("10E · provider outlives logout and role changes, no navigation key", () => {
  assert.match(root, /<DeviceThemeProvider><Application \/><\/DeviceThemeProvider>/);
  assert.match(root, /function Application[\s\S]*<ActiveModeProvider>[\s\S]*<AuthProvider>/);
  assert.doesNotMatch(root, /\bkey=/);
  assert.doesNotMatch(read("src/shared/theme/ThemeProvider.tsx"), /useAuth|useActiveMode|userId|accountId/);
});
test("10E · single reminder control, protected shared entry, runtime still active in setup", () => {
  const menu = read("src/features/profile/ProfileSections.tsx");
  assert.doesNotMatch(menu, /ReminderSwitch/);
  assert.match(menu, /router.push\("\/settings"\)/);
  assert.match(read("src/features/settings/Screens.tsx"), /<ReminderSwitch \/>/);
  assert.match(root, /guard=\{target === "learner" \|\| target === "tutor"\}[^>]*>\s*<Stack.Screen name="settings"/);
  assert.match(root, /status !== "booting" && <NotificationRuntime ready=\{target==="learner" \|\| target==="tutor"\}/);
  assert.match(read("src/features/tutor/screens/TutorRequestsScreen.tsx"), /top: 8/);
});
test("10E · local articles have complete sections and illustrations are marked", () => {
  for (const [key, page] of Object.entries(articles)) {
    assert.ok(page.title && page.note);
    assert.ok(page.sections.length >= (key === "about" ? 3 : 8));
    for (const section of page.sections) {
      assert.ok(section.heading && [...section.paragraphs,...(section.items || [])].join("").length > 30);
    }
    if (key !== "about") assert.match(page.note, /minh họa/);
    assert.doesNotMatch(JSON.stringify(page), /Lorem ipsum|Đang phát triển|https?:\/\//i);
  }
});
test("10E · token parity and required roles", () => {
  assert.deepEqual(Object.keys(colors).sort(), Object.keys(darkColors).sort());
  for (const k of "background surface elevated card input border divider text textSecondary textDisabled primaryAction secondaryAction success warning error information selected pressed disabled overlay skeleton shadow icon link placeholder".split(" "))
    assert.ok(colors[k] && darkColors[k], k);
});
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c,16)/255)
    .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return rgb[0]*.2126 + rgb[1]*.7152 + rgb[2]*.0722;
}
for (const [name,p] of Object.entries({light: colors, dark: darkColors})) {
  test("10E · contrast " + name, () => {
    function check(ink, bg, min = 4.5) {
      const [a,b] = [luminance(p[ink]),luminance(p[bg])].sort((a,b) => b-a);
      const ratio = (a+.05)/(b+.05);
      assert.ok(ratio >= min, name+" "+ink+"/"+bg+" "+ratio);
    }
    for (const bg of ["surface","card","background","input","elevated","selected"]) {
      for (const ink of ["text","textSecondary","link","navy","primary","errorDark"]) check(ink,bg);
      check("icon",bg,3);
    }
    for (const bg of ["primaryAction","secondaryAction","pressed","dangerAction","aiAction","successAction"]) check("onAction",bg);
    for (const tone of ["warning","success","error","primary"]) check(tone+"Dark",tone+"Light");
    check("control","surface",3);
    check("textDisabled","disabled");
    check("placeholder","input");
    check("aiAccent","aiLight");
    check("textSecondary","border");
  });
}
test("10E · role banner gradient uses action backgrounds", () => {
  assert.match(read("src/features/profile/RoleSwitchAction.tsx"),/linear-gradient.*colors.secondaryAction.*colors.pressed/);
});
