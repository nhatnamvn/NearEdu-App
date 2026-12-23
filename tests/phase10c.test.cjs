const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const ts = require("typescript"), fs = require("node:fs");
require.extensions[".ts"] = (mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"), {
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
}).outputText,path);

const {locationTitle,possibleSearchPoint,resolveSearchPoint,discoveryCamera}=require("../src/features/discovery/utils/searchLocation");
const {defaults,prices}=require("../src/features/discovery/utils/filters");
const {markers}=require("../src/features/discovery/utils/mapBridge");
const {createMockStore,createMockServices}=require("../src/services/mock");
const {createTutorSearch}=require("../src/features/discovery/utils/tutorSearch");
const vietnam={latitude:10.87,longitude:106.8};
const current=()=>true;

test("10C · permission states, disabled GPS, manual search without permission and last valid center",async()=>{
  const state=[], exports={};
  let permission, enabled=false, coords=vietnam;
  const modules={
    react:{
      useRef:current=>({current}), useEffect:()=>{}, useCallback:fn=>fn,
      useState(initial){
        const i=state.push(initial)-1;
        return [initial,value=>{state[i]=typeof value==="function"?value(state[i]):value}];
      }
    },
    "react-native":{},
    "expo-location":{
      Accuracy:{Balanced:1},getForegroundPermissionsAsync:async()=>permission,
      hasServicesEnabledAsync:async()=>enabled,reverseGeocodeAsync:async()=>[{district:"Thủ Đức",isoCountryCode:"VN"}]
    },
    "@/services/deviceLocation":{currentFix:async()=>({coords})},
    "@/features/auth/providers/AuthProvider":{useServices:()=>({developmentAreas:[{}]})},
    "../utils/mapBridge":require("../src/features/discovery/utils/mapBridge"),
    "../utils/searchLocation":require("../src/features/discovery/utils/searchLocation")
  };
  const file=require.resolve("../src/features/discovery/hooks/useDiscoveryLocation.ts");
  const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  vm.runInNewContext(js,{exports,require:id=>modules[id],__DEV__:false});
  const loc=exports.useDiscoveryLocation(true,true);
  assert.equal(loc.areas,undefined);
  for(const status of ["undetermined","denied","blocked","disabled"]){
    permission={granted:status==="disabled",canAskAgain:status!=="blocked",status};
    await loc.locate();
    assert.equal(state[1],status);
    assert.equal(state[0],undefined);
  }
  enabled=true;
  await loc.locate();
  assert.equal(state[0].label,"Thủ Đức");
  coords={latitude:37.422,longitude:-122.084};
  const last=state[0];
  await loc.locate();
  assert.equal(state[1],"outside");
  assert.equal(state[0],last);
  permission={granted:false,canAskAgain:false};
  loc.startPin();
  loc.choose({...vietnam,latitude:11});
  await new Promise(setImmediate);
  assert.equal(locationTitle(state[0]),"Vị trí đã ghim");
  assert.equal(state[0].point.latitude,11);
});

test("10C · reject invalid and overseas coordinates before any lookup, check supplied ISO code near borders",async()=>{
  for(const p of [null,{}, {...vietnam,latitude:NaN}, {...vietnam,longitude:Infinity},
    {latitude:37.422,longitude:-122.084},{latitude:24.001,longitude:105}]) {
    assert.equal(possibleSearchPoint(p),false);
    let queries=0;
    assert.equal((await resolveSearchPoint(p,async()=>{queries++},current)).outside,true);
    assert.equal(queries,0);
  }
  assert.ok(possibleSearchPoint({latitude:23.39,longitude:105.32}));
  const insideBox={latitude:11.56,longitude:104.93};
  assert.ok((await resolveSearchPoint(insideBox,async()=>({isoCountryCode:"KH"}),current)).outside);
  const result=await resolveSearchPoint(vietnam,async()=>({isoCountryCode:"vn",district:"Thủ Đức",street:"private"}),current);
  assert.deepEqual(result,{outside:false,label:"Thủ Đức"});
});

test("10C · offline, denied, missing address, timeout and stale geocoder response",async()=>{
  for(const lookup of [async()=>undefined,async()=>{throw Error("offline")},()=>new Promise(()=>{})]){
    const r=await resolveSearchPoint(vietnam,lookup,current,5);
    assert.equal(r.outside,false);
    assert.equal(locationTitle({source:"manual",point:vietnam,label:r.label}),"Vị trí đã ghim");
    assert.equal(locationTitle({source:"gps",point:vietnam,label:r.label}),"Vị trí hiện tại");
  }
  let alive=true,reply;
  const old=resolveSearchPoint(vietnam,()=>new Promise(resolve=>{reply=resolve}),()=>alive);
  alive=false;reply({district:"old"});
  assert.equal(await old,undefined);
  assert.equal(locationTitle(),"Chọn vị trí tìm kiếm");
  assert.equal(locationTitle({source:"manual",label:"Khu B",point:vietnam}),"Khu B");
});

test("10C · upper bounds match the chips, including the inclusive ceiling",()=>{
  assert.deepEqual(prices.map(p=>p.label),["Dưới 100k","100k – dưới 150k","150k đến hết 250k","Mọi mức giá"]);
  for(const [value,index] of [[99999,0],[100000,1],[149999,1],[150000,2],[199999,2],[200000,2],[249999,2],[250000,2]]){
    assert.deepEqual(prices.filter(p=>p.range && (p.range.minVnd??0)<=value && p.range.maxVnd>=value),[prices[index]]);
  }
  assert.equal(prices[0].range.maxVnd+1,prices[1].range.minVnd);
  assert.equal(prices[1].range.maxVnd+1,prices[2].range.minVnd);
});

test("10C · 3 centers × 3 radii, same marker IDs as list across filters and sorts",async()=>{
  const store=createMockStore({startAsDemo:true,delay:0,referenceTime:"2026-12-22T17:00:00+07:00"});
  const {discovery}=createMockServices(store);
  const search=createTutorSearch(),counts=[[9,16,21],[7,17,21],[9,17,21]];
  for(const [i,area] of store.snapshot().locations.slice(0,3).entries()){
    for(const [j,radiusM] of [2000,5000,10000].entries()){
      for(const sort of ["distance","price_asc"]){
        let state;
        const priceRange=sort==="price_asc"?prices[1].range:undefined;
        await search.load(discovery,{...defaults,center:area.approximatePoint,radiusM,sort,priceRange,limit:24},s=>state=s);
        const list=state.result.items;
        if(!priceRange) assert.equal(list.length,counts[i][j]);
        else assert.ok(list.every(t=>t.hourlyRateVnd>=100000 && t.hourlyRateVnd<150000));
        const ids=markers(list).map(m=>m.id);
        assert.deepEqual(ids,list.map(t=>t.tutorId));
        assert.equal(new Set(ids).size,ids.length);
      }
    }
  }
});

// Execute the shipped HTML script against deterministic Leaflet/DOM adapters.
// Geometry is simulated here. Android screenshots cover the real renderer.
const Module = require("node:module"),original=Module._load;
let templates;
try {
  Module._load=function(id,...args){
    return id==="@/shared/theme"?{colors:require("../src/shared/theme/colors").colors}:original.call(this,id,...args);
  };
  templates=require("../src/features/discovery/utils/leafletTemplate");
} finally {Module._load=original}

function mount(source=templates.discoverySource){
  const messages=[],events={},tile={},listeners={},frames=new Map(),timers=new Map(),pans=[],views=[],fees=[];
  let next=0,options,layerOptions,instances=0,zoom;
  const rect={left:80,right:190,top:120,bottom:151,height:31};
  function on(bag,k,f){assert.equal(bag[k],undefined,k);bag[k]=f}
  const map={
    on:(k,f)=>on(events,k,f),getSize:()=>({x:320,y:420}),getZoom:()=>zoom,
    setView:(p,z)=>{views.push([p,z]);zoom=z},
    panBy:xy=>pans.push([...xy]),panTo:p=>views.push([p]),invalidateSize(){},
    latLngToLayerPoint:p=>({x:p.lng*1000,y:p.lat*1000})
  };
  const L={
    map:(id,o)=>{options=o;instances++;return map},
    control:{attribution:()=>({addTo(){}})},
    tileLayer:(url,o)=>{layerOptions=o;return {addTo:()=>({on:(k,f)=>on(tile,k,f)})}},
    layerGroup:()=>({addTo:()=>({clearLayers(){fees.length=0}})}),
    latLng:(lat,lng)=>({lat,lng,equals:p=>p.lat===lat&&p.lng===lng}),
    divIcon:x=>x,
    circle:(p,o)=>({addTo:()=>({getRadius:()=>o.radius,remove(){}})}),
    marker:(p,o)=>({
      on(k,click){this.click=click;return this},remove(){},
      getElement:()=>({classList:{toggle(){}}}),
      addTo(){if(o.icon.html)fees.push({p,o,click:this.click});return this}
    })
  };
  const document={
    querySelector:()=>({sheet:true,style:{}}),addEventListener:(k,f)=>on(listeners,k,f),
    createElement:()=>({append(space,node){this.badge=node.textContent},getBoundingClientRect:()=>rect})
  };
  const window={L,ReactNativeWebView:{postMessage:msg=>messages.push(JSON.parse(msg))},
    addEventListener:(k,f)=>on(listeners,"window:"+k,f)};
  vm.runInNewContext(source.html.split("<script>")[1].split("</script>")[0],{
    window,document,L,requestAnimationFrame:f=>{frames.set(++next,f);return next},cancelAnimationFrame:i=>frames.delete(i),
    setTimeout:f=>{timers.set(++next,f);return next},clearTimeout:i=>timers.delete(i)
  });
  function flush(){for(const f of [...frames.values()])f();frames.clear()}
  const send=msg=>{listeners.message({data:JSON.stringify(msg)});flush()};
  const search=(tutors=[],point=vietnam,radius=5000)=>send({type:"SET_SEARCH",tutors,point,radius,source:"gps"});
  return {send,search,flush,rect,fees,messages,tile,timers,events,views,pans,options,layerOptions,instances};
}
const row={id:"a",price:"1.250.000đ/h",rate:1250000,verified:true,...vietnam};
for(const [edge,box,expected] of [
  ["left",{left:-20,right:121},[-29,0]],["right",{left:195,right:336},[25,0]],
  ["top",{top:-12,bottom:19},[0,-21]],["sheet",{top:203,bottom:234},[0,74]]
])test("10C · measured "+edge+" overflow with badge and sheet",()=>{
  const ui=mount();
  ui.search([row,{...row,id:"b"}]);Object.assign(ui.rect,box);
  ui.send({type:"SET_SELECTION",id:"a",inset:180});
  assert.deepEqual(ui.pans,[expected]);
  assert.equal(ui.fees[0].p.lat,row.latitude);assert.equal(ui.fees[0].p.lng,row.longitude);
  assert.equal(ui.fees[0].o.icon.html.textContent,row.price);
  assert.equal(ui.fees[0].o.icon.html.badge,"+1");
});
test("10C · identical point cluster, selected tutor after zoom, stable map, no pan feedback and recenter",()=>{
  const ui=mount();
  const rows=Array.from({length:11},(_,i)=>({...row,id:String(i),rate:i+1,price:(i+1)+"k/h"}));
  ui.search(rows);assert.equal(ui.fees.length,1);ui.fees[0].click();
  assert.equal(ui.fees[0].o.icon.html.badge,"+10");
  assert.deepEqual(ui.messages.at(-1).ids,rows.map(r=>r.id));
  ui.send({type:"SET_SELECTION",id:"7",inset:140});
  assert.equal(ui.fees[0].o.icon.html.textContent,"8k/h");
  ui.events.zoomend();ui.events.moveend();ui.flush();
  assert.equal(ui.messages.at(-1).ids[0],"7");
  assert.equal(new Set(ui.messages.at(-1).ids).size,11);
  const count=ui.messages.length;
  ui.events.moveend();ui.flush();ui.send({type:"RECENTER"});
  assert.equal(ui.messages.length,count);assert.equal(ui.views.at(-1)[0].lat,vietnam.latitude);
  assert.equal(ui.instances,1);assert.equal(ui.views.length,2);
});
test("10C · default camera never emits a location, separate shared view and Discovery bounds",()=>{
  const ui=mount();ui.send({type:"SET_SEARCH",tutors:[],radius:5000});
  assert.deepEqual([...ui.views[0][0]],discoveryCamera.initial);
  assert.deepEqual(ui.messages,[{type:"MAP_READY"}]);
  assert.equal(ui.options.minZoom,6);assert.equal(ui.layerOptions.noWrap,true);
  assert.deepEqual(JSON.parse(JSON.stringify(ui.options.maxBounds)),discoveryCamera.bounds);
  const other=mount(templates.leafletSource);
  assert.equal(other.options.maxBounds,undefined);assert.equal(other.options.minZoom,2);
  other.send({type:"SET_CAMERA",point:{latitude:37,longitude:-122}});
  assert.equal(other.views[0][0].lng,-122);
});
test("10C · isolated tile errors, failed batch and offline timeout with manual retry",()=>{
  const ui=mount();const t=ui.tile;
  t.loading();t.tileerror();t.tileload();t.load();assert.equal(ui.messages.length,1);
  t.loading();t.tileerror();t.load();assert.equal(ui.messages.length,1);
  t.loading();for(let i=0;i<5;i++)t.tileerror();t.load();assert.equal(ui.messages.at(-1).type,"MAP_ERROR");
  assert.equal(ui.timers.size,0);
  const offline=mount();offline.tile.loading();[...offline.timers.values()][0]();
  assert.equal(offline.messages.at(-1).type,"MAP_ERROR");
  const retry=mount();retry.tile.loading();retry.tile.tileload();retry.tile.load();
  assert.deepEqual(retry.messages,[{type:"MAP_READY"}]);
});
