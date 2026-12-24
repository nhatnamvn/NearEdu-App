const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const doc = file => read("docs/backend-handoff/" + file).replaceAll("\r\n","\n");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
}).outputText, file);

test("10D · public area strips private fields and unlisted labels without moving the pin or editing owner data", () => {
  const { makeDiscovery } = require("../src/mocks/data/discovery");
  const { markers } = require("../src/features/discovery/utils/mapBridge");
  const { areaAndRate } = require("../src/mocks/scenarios/discovery");
  const point = { latitude: 10.871234, longitude: 106.802345 };
  const privateLabel = "Số 21/3 đường Mẫu, căn hộ riêng";
  const area = { areaId: "A", label: privateLabel, approximatePoint: { ...point, accuracy: 6 },
    meetingPlace: { point, directionsNote: "private" } };
  const tutor = { id: "T", areaId: "A", userId: "X", activatedAt: "now", accepting: true,
    tutorReputation: { canAccept: true }, subjectIds: [], hourlyRateVnd: 120000 };
  const views = makeDiscovery([tutor],new Map([["T",{ratingAverage:null,ratingCount:0}]]),
    [{ id: "X",fullName:"Tutor",phone:"private",email:"private" }],[],[area],[],point,"Y",[],[]);
  const summary = views.summaries[0];
  assert.equal(summary.distanceM, 0);
  assert.deepEqual(summary.location,{ areaId:"A",label:"Khu vực giảng dạy",approximatePoint:point });
  assert.deepEqual(views.publicProfiles[0].location,summary.location);
  assert.doesNotMatch(JSON.stringify([views,markers([summary]),areaAndRate(summary)]),
    /21\/3|private|meetingPlace|directionsNote|accuracy|phone|email|tutorReputation/);
  assert.equal(area.label, privateLabel);
  assert.equal(area.approximatePoint.accuracy,6);
});

test("10D · API unavailable and production cannot load development services", async () => {
  const { createServices } = require("../src/services/createServices");
  const previous = { NODE_ENV:process.env.NODE_ENV, EXPO_PUBLIC_USE_MOCK:process.env.EXPO_PUBLIC_USE_MOCK };
  try {
    for (const [env,flag] of [["production","true"],["development","false"]]) {
      process.env.NODE_ENV=env;
      process.env.EXPO_PUBLIC_USE_MOCK=flag;
      await assert.rejects(createServices(),/API adapter/);
    }
    process.env.EXPO_PUBLIC_USE_MOCK="true";
    const api=await createServices();
    assert.equal((await api.auth.getCurrentAccount()).error.code,"UNAUTHORIZED");
    assert.ok(api.developmentAreas.length);
  } finally {
    for (const [key,value] of Object.entries(previous)) {
      if (value===undefined) delete process.env[key];
      else process.env[key]=value;
    }
  }
});

test("10D · Google stays unavailable outside mock development and both forms share the control", () => {
  const auth="src/features/auth/";
  const button=read(auth+"components/AuthLayout.tsx").split("function GoogleAuthButton")[1].split("const styles")[0];
  assert.match(button,/const provider = __DEV__ \? services\.developmentGoogle : undefined/);
  assert.match(button,/onPress=\{openGoogle\}/);
  assert.match(button,/if \(!provider\) return showToast\(\{ type: "info", title: "Đăng nhập bằng Google chưa được hỗ trợ\."/);
  assert.doesNotMatch(button,/\.login\(|\.register\(|\.replace\(|\.signIn\(/);
  for(const form of ["Login","Register"])assert.match(read(auth+"screens/"+form+"Screen.tsx"),/<GoogleAuthButton /);
});

function records(file) {
  const raw=doc(file);
  assert.equal(raw.charCodeAt(0),0xfeff);
  return raw.slice(1).trimEnd().split(/\r?\n/).map(line=>{
    const row=Array.from(line.matchAll(/"((?:[^"]|"")*)"(?=,|$)/g),m=>m[1].replaceAll('""','"'));
    assert.equal(row.map(s=>'"'+s.replaceAll('"','""')+'"').join(","),line);
    assert.ok(row.every(s=>!/^\s*[=+@-]/.test(s)));
    return row;
  });
}

test("10D · TypeScript service inventory matches CSV, Markdown and all typed examples", () => {
  const [header,...rows]=records("API_INVENTORY.csv");
  assert.equal(header.length,19);
  const methods=new Map();
  const folder="src/services/contracts/";
  for(const name of fs.readdirSync(path.join(root,folder)).filter(n=>n.endsWith(".ts"))){
    const file=ts.createSourceFile(name,read(folder+name),ts.ScriptTarget.Latest,true);
    for(const node of file.statements)if(ts.isInterfaceDeclaration(node)){
      for(const m of node.members)if(ts.isMethodSignature(m)){
        methods.set(node.name.text+"."+m.name.text,[m.parameters.map(p=>p.getText()).join(", ")||"()",m.type.getText(),
          folder+name+"#L"+(file.getLineAndCharacterOfPosition(m.getStart()).line+1)]);
      }
    }
  }
  const contracts=doc("02_API_CONTRACTS.md"), inventory=doc("01_API_INVENTORY.md"), mapping=doc("07_SUPABASE_READINESS.md");
  assert.equal(new Set(rows.map(r=>r[1])).size,rows.length);
  assert.equal(new Set(rows.map(r=>r[2])).size,16);
  assert.equal(contracts.split('<a id=').length-1,rows.length);
  let sample='import type {Services} from "./src/services/createServices"; declare const api:Services;\n';
  for(const r of rows){
    assert.equal(r.length,19);
    const [,id,,desc,,svc,method,input,output]=r;
    const key=svc+"."+method;
    assert.deepEqual(methods.get(key),[input,output,r[18]],key);
    methods.delete(key);
    const section=contracts.split("## "+id+" · "+desc+"\n")[1].split('<a id=')[0];
    for(const s of [input,output,key,r[18],r[2],r[4],r[12],r[13],r[14],r[15]])assert.ok(section.includes(s),s);
    const row=inventory.split("\n").find(line=>line.startsWith("| ["+id+"]"));
    for(const value of [key,r[2],desc,r[12],r[13],r[15]])assert.ok(row.includes(value),value);
    assert.ok(mapping.includes("["+id+"]"));
    assert.equal(r[9]+r[10],"");
    const [args,response]=Array.from(section.matchAll(/`{3}json\r?\n([^\n]+)/g),m=>JSON.parse(m[1]));
    const access=svc[0].toLowerCase()+svc.slice(1,-7)+"."+method;
    sample+="const p"+r[0]+"=api."+access+"("+args.map(a=>JSON.stringify(a)).join(",")+");\n";
    const result = response.ok && !("data" in response) ? "{ok:true,data:undefined}" : JSON.stringify(response);
    sample+="const r"+r[0]+": Awaited<typeof p"+r[0]+">="+result+";\n";
  }
  assert.equal(methods.size,0);
  const reverse = inventory.split("## Tra cứu ngược theo màn hình")[1].split("## Ngoài mẫu số")[0];
  for(const line of reverse.split("\n").filter(l=>l.startsWith("| ")).slice(1)){
    const [,screen,ids]=line.split("|").map(s=>s.trim());
    const name=screen==="Chưa có caller độc lập"?"—":screen;
    const expected=rows.filter(r=>r[12].split(", ").includes(name)).map(r=>r[1]);
    assert.deepEqual([...ids.matchAll(/\[([A-Z]+-\d+)\]/g)].map(m=>m[1]).sort(),expected.sort(),screen);
  }
  const config=ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(root,"tsconfig.json"),ts.sys.readFile).config,ts.sys,root);
  const host=ts.createCompilerHost(config.options),get=host.getSourceFile.bind(host);
  const name=path.join(root,"phase10d-examples.ts").replaceAll("\\","/");
  host.getSourceFile=(file,...rest)=>file.replaceAll("\\","/")===name?ts.createSourceFile(name,sample,ts.ScriptTarget.Latest,true):get(file,...rest);
  const program=ts.createProgram([name],config.options,host);
  const file=program.getSourceFile(name);
  assert.ok(file);
  const issues=[...program.getSyntacticDiagnostics(file),...program.getSemanticDiagnostics(file)];
  assert.deepEqual(issues.map(d=>[Math.ceil((file.getLineAndCharacterOfPosition(d.start).line)/2),ts.flattenDiagnosticMessageText(d.messageText," ")]),[]);
});

test("10D · questions, references and field declarations stay in sync",()=>{
  const [header,...questions]=records("BACKEND_QUESTIONS.csv");
  const md=doc("08_BACKEND_QUESTIONS.md");
  assert.equal(new Set(questions.map(q=>q[0])).size,questions.length);
  for(const row of questions) {
    assert.equal(row.length,header.length);
    assert.ok(md.includes("| "+row.slice(0,6).join(" | ")+" |"));
  }
  const dir=path.join(root,"docs/backend-handoff");
  for(const name of fs.readdirSync(dir).filter(n=>n.endsWith(".md"))){
    for(const [,link] of doc(name).matchAll(/\]\(([^)]+)\)/g)){
      if(link.startsWith("https://"))continue;
      const [file,anchor]=link.split("#");
      assert.ok(fs.existsSync(path.resolve(dir,file)),link);
      if(anchor&&!anchor.startsWith("L"))assert.ok(doc(file).includes('id="'+anchor+'"'),link);
    }
  }
  const data=doc("04_DATA_MAPPING.md");
  for(const folder of ["src/types/common/","src/types/domain/"]){
    for(const name of fs.readdirSync(path.join(root,folder)).filter(n=>n.endsWith(".ts"))){
      const file=ts.createSourceFile(name,read(folder+name),ts.ScriptTarget.Latest,true);
      for(const node of file.statements)if(ts.isTypeAliasDeclaration(node)||ts.isInterfaceDeclaration(node)){
        const source=node.getText().replace(/\/\*[\s\S]*?\*\//g,"").replace(/\/\/[^\n]*/g,"").replace(/\s+/g," ");
        assert.ok(data.replace(/\s+/g," ").includes(source),node.name.text);
      }
    }
  }
});
