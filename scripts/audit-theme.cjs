// Run from the app root. Source triage only. Check composed backgrounds on device.
const fs = require("node:fs");
const ts = require("typescript");
const remaining = [];
let sheets = 0, fixed = 0, plain = 0, base = 0, nested = 0;
const intentional = new Set();
for (const name of fs.readdirSync("src", { recursive: true })) {
  if (!/\.tsx?$/.test(name)) continue;
  const file = "src/" + name.replaceAll("\\", "/");
  const source = fs.readFileSync(file, "utf8");
  if (file.endsWith("/theme/colors.ts")) continue;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const report = (pos, kind) => remaining.push(file + ":" + (sf.getLineAndCharacterOfPosition(pos).line + 1) + " " + kind);
  if (file.endsWith("/leafletTemplate.ts")) {
    intentional.add("Leaflet document, OSM labels, pins and attribution");
    continue;
  }
  for (const m of source.matchAll(/#[\da-f]{3,8}\b|\brgba?\(|["'](?:white|black)["']/gi)) report(m.index, m[0]);
  if (/import\s*{[^}]*\bcolors\b[^}]*}\s*from.*theme/.test(source) && !file.endsWith("constants/theme.ts"))
    report(0, "static palette import");
  if (source.includes('from "@/shared/theme/ThemeProvider"')) fixed++;
  function visit(n) {
    if (ts.isCallExpression(n) && n.expression.getText() === "StyleSheet.create") {
      if (ts.findAncestor(n, p => ts.isCallExpression(p) && p.expression.getText() === "makeStyles")) sheets++;
      else if (/\b(colors|theme|palette)\b|(?:backgroundColor|color):/.test(n.getText())) report(n.getStart(), "static sheet");
      else plain++;
    }
    if (ts.isPropertyAccessExpression(n) && /^colors\.(white|black)$/.test(n.getText())) base++;
    if (ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText(), attr = n.attributes.getText();
      if (tag === "TextInput" && !attr.includes("placeholderTextColor") && !file.endsWith("OtpInput.tsx"))
        report(n.getStart(), "placeholder");
      if (["Ionicons","ActivityIndicator"].includes(tag) && !/\bcolor=/.test(attr)) {
        if (ts.findAncestor(n, p => ts.isJsxElement(p) && p.openingElement.tagName.getText() === "Text")) nested++;
        else report(n.getStart(), "icon tint");
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);
}
for (const [file, pattern] of [
  ["src/app/_layout.tsx", /background: colors.background[\s\S]+backgroundColor: colors.background/],
  ["src/shared/components/layout/ScreenContainer.tsx", /backgroundColor \?\? colors.background/],
  ["src/shared/theme/ThemeProvider.tsx", /return value &&/],
]) if (!pattern.test(fs.readFileSync(file,"utf8"))) remaining.push(file + " startup background");
console.log("FIXED", fixed, "theme consumers/factories,", sheets, "themed sheets");
console.log("INTENTIONAL", plain, "layout sheets,", base, "base ink/backdrop references,", nested, "icons inside text,", ...intentional);
console.log("REMAINING", remaining.length, remaining.join("\n"));
if (remaining.length) process.exitCode = 1;
