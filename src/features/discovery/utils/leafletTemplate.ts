import { colors } from "@/shared/theme";
import { discoveryCamera } from "./searchLocation";

// Only trusted theme constants enter this document. Search data travels via postMessage.
function createSource(discovery: boolean) {
  return { html: `<!doctype html>
<html lang="vi"><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; img-src https://tile.openstreetmap.org data:; base-uri 'none'; form-action 'none'">
<link rel="stylesheet" crossorigin="anonymous" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
/* Lighten only the raster layer. Keep controls, labels on markers and attribution crisp. */
${discovery ? `
#map .leaflet-tile-pane{filter:saturate(.65) brightness(1.05) contrast(.94)}
.me.gps{box-shadow:0 1px 5px rgba(0,0,0,.24),0 0 0 7px rgba(37,99,235,.18)}
.me.demo{border-radius:6px;background:${colors.navy};box-shadow:0 0 0 5px rgba(30,58,138,.16)}
.me.manual,.me.pin{border-radius:50% 50% 50% 0;transform-origin:center;background:${colors.navy}}
.me.manual:after,.me.pin:after{content:"";display:block;width:6px;height:6px;margin:4px;border-radius:50%;background:white}
` : ""}
html,body,#map{height:100%;margin:0;background:${colors.skyWash}}
#map .leaflet-control-attribution{font:11px/18px sans-serif;padding:0 6px}
#map .leaflet-control-attribution a{color:${colors.navy}}
.price{position:absolute;bottom:15px;left:0;transform:translateX(-50%);width:max-content;
 box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:4px;
 padding:0 8px;height:31px;color:${colors.navy};background:${colors.surface};border:1.5px solid ${colors.primary};
 border-radius:20px;box-shadow:0 2px 5px rgba(15,23,42,.18);font:700 12px sans-serif;white-space:nowrap}
.price b{background:${colors.skyWash};color:${colors.primaryDark};padding:2px 5px;border-radius:10px;font-size:11px}
.price.verified:before{content:"✓";font-size:11px;color:${colors.successDark}}
.price.active{color:${colors.white};background:${colors.primary};border-color:${colors.white};box-shadow:0 2px 8px rgba(30,58,138,.38)}
.price.active:before{color:inherit}
.price.active b{background:white}
.compact .price{visibility:hidden}
.compact:after{content:"";position:absolute;left:-6px;top:-6px;width:9px;height:9px;border:2px solid white;
 border-radius:50%;background:${colors.primary};box-shadow:0 1px 4px rgba(15,23,42,.25)}
.me{box-sizing:border-box;border-radius:50%;background:${colors.primary};border:3px solid white;box-shadow:0 0 0 7px rgba(37,99,235,.24)}
.pin{background:${colors.navy};box-shadow:0 0 0 6px rgba(30,58,138,.2)}
</style></head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin="anonymous"></script>
<script>
(function(){
 const send = (type, payload) => window.ReactNativeWebView.postMessage(JSON.stringify({type,...payload}));
 const fail = () => send("MAP_ERROR");
 if(!window.L || !document.querySelector("link").sheet) return fail();
 try {
 const camera=${discovery ? JSON.stringify(discoveryCamera) : "null"};
 const map = L.map("map",{zoomControl:false,minZoom:camera?camera.minZoom:2,maxZoom:19,zoomSnap:1,attributionControl:false,
   ...(camera?{maxBounds:camera.bounds,maxBoundsViscosity:1}:{})});
 L.control.attribution({prefix:false,position:"bottomleft"}).addTo(map);
 const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
   attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
   maxZoom:19,updateWhenIdle:true,keepBuffer:1,noWrap:!!camera
 }).addTo(map);
 let errors=0, loaded=0, timeout;
 tiles.on("loading",()=>{
   errors=loaded=0;
   clearTimeout(timeout);
   timeout=setTimeout(()=>{if(!loaded) fail()},18000);
 });
 tiles.on("tileload",()=>loaded++);
 tiles.on("tileerror",()=>errors++);
 tiles.on("load",()=>{
   clearTimeout(timeout);
   if(errors && (!camera || (!loaded && errors>=3))) fail();
 });
 const layer=L.layerGroup().addTo(map);
 let center, me, circle, pin, selected, picking=false, tutors=[], inset=0, source;
 let labels=[], frame, needsReveal=false;
 const latLng=p=>L.latLng(p.latitude,p.longitude);
 const dot=(p,extra)=>L.marker(latLng(p),{interactive:false,keyboard:false,icon:L.divIcon({className:"me "+extra,iconSize:[20,20]})}).addTo(map);
 function redraw(syncingZoom=false){
   layer.clearLayers();
   labels=[];
   if(picking) return;
   const groups=[];
   for(const t of tutors){
     const point=map.latLngToLayerPoint(latLng(t));
     const group=groups.find(g=>Math.abs(g.point.x-point.x)<100 && Math.abs(g.point.y-point.y)<36);
     if(group) group.members.push(t);
     else groups.push({point,members:[t]});
   }
   for(const {members} of groups){
     const t=members.find(item=>item.id===selected) || members[0], active=t.id===selected;
     const ids=[t.id,...members.filter(item=>item!==t).map(item=>item.id)];
     if(active && syncingZoom) send("MARKER_SELECTED",{ids});
     const content=document.createElement("span");
     const cheapest=members.reduce((a,b)=>a.rate<=b.rate?a:b);
     const range=!active && members.some(item=>item.rate!==cheapest.rate);
     content.textContent=range ? "Từ "+cheapest.price : t.price;
     if(members.length>1){
       const count=document.createElement("b");
       count.textContent="+"+(members.length-1);
       content.append(" ",count);
     }
     const verified=t.verified && (active || members.length===1);
     content.className="price"+(active?" active":"")+(verified?" verified":"");
     const icon=L.divIcon({html:content,iconSize:[0,0],iconAnchor:[0,0],className:"fee-anchor"});
     const marker=L.marker(latLng(t),{icon,zIndexOffset:active?10000:0,autoPanOnFocus:false,
       title:content.textContent+(verified?" · Đã xác thực":"")})
       .on("click",()=>send("MARKER_SELECTED",{ids})).addTo(layer);
     labels.push({content,active,element:marker.getElement()});
   }
   layout(true);
 }
 // Read actual CSS boxes after the sheet and badge have settled. Never change lat/lng.
 function layout(reveal=false){
   needsReveal=needsReveal || reveal;
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
     const adjust=needsReveal;
     needsReveal=false;
     const size=map.getSize(), width=size.x, bottom=size.y-inset;
     if(!width || bottom<=0 || !labels.length) return;
     const boxes=labels.map(({content})=>content.getBoundingClientRect());
     const active=labels.findIndex(label=>label.active);
     if(active>=0 && adjust){
       const b=boxes[active];
       const safeBottom=Math.max(b.height+10,bottom-80);
       const dx=Math.min(0,b.left-9) || Math.max(0,b.right-width+9);
       const dy=Math.min(0,b.top-9) || Math.max(0,b.bottom-safeBottom);
       if(Math.abs(dx)>=1 || Math.abs(dy)>=1){
         map.panBy([Math.round(dx),Math.round(dy)],{animate:false});
         return;
       }
     }
     labels.forEach(({element,active},i)=>{
       const b=boxes[i];
       element.classList.toggle("compact",!active && (b.left<2 || b.right>width-2 || b.top<2 ||
         b.bottom>bottom-21 || (b.right>width-68 && b.bottom>bottom-75)));
     });
   });
 }
 map.on("zoomend",()=>redraw(true));
 map.on("moveend",()=>layout());
 // Only bring a still-visible clipped selection back after the user releases a drag.
 map.on("dragend",()=>{
   const active=labels.find(label=>label.active);
   if(!active) return;
   const b=active.content.getBoundingClientRect(), size=map.getSize();
   if(b.right>0 && b.left<size.x && b.bottom>0 && b.top<size.y-inset) layout(true);
 });
 map.on("click",e=>{
   if(!picking) return send("CLEAR_SELECTION");
   const p=e.latlng.wrap();
   send("LOCATION_SELECTED",{point:{latitude:p.lat,longitude:p.lng}});
 });
 function receive(e){
   let msg;
   try{ msg=JSON.parse(e.data); }catch{ return; }
   switch(msg?.type){
     case "SET_SEARCH": {
       tutors=msg.tutors;
       if(msg.point){
         const p=latLng(msg.point);
         if(!center || !p.equals(latLng(center)) || circle?.getRadius() !== msg.radius || source!==msg.source){
           center=msg.point;
           source=msg.source;
           map.setView(p,msg.radius<=2000?14:msg.radius<=5000?13:12,{animate:false});
           if(me) me.remove();
           me=dot(center,source || "");
           if(circle) circle.remove();
           circle=L.circle(p,{radius:msg.radius,color:"${colors.primary}",weight:1.5,dashArray:"6 6",
             fillOpacity:.025,opacity:.6,interactive:false}).addTo(map);
         }
       }else if(!center && !map.getZoom()){map.setView(camera?camera.initial:[0,0],camera?14:2);}
       redraw();
       break;
     }
     case "SET_SELECTION": {
       const changed=selected!==msg.id;
       selected=msg.id;inset=msg.inset;
       document.querySelector(".leaflet-bottom.leaflet-left").style.bottom=inset+"px";
       if(changed) redraw(); else layout(true);
       break;
     }
     case "SET_PIN": {
       const changed=picking!==msg.active;
       picking=msg.active;
       if(pin) pin.remove();
       if(picking && msg.point) pin=dot(msg.point,"pin");
       if(changed) redraw();
       break;
     }
     case "SHOW_MEETING": {
       picking=false;
       const p=latLng(msg.point);
       if(pin) pin.remove();
       if(circle) circle.remove();
       if(me) me.remove();
       circle=L.circle(p,{radius:msg.radius,color:"${colors.primary}",weight:2,dashArray:"5 5",fillOpacity:.09,interactive:false}).addTo(map);
       pin=dot(msg.point,"pin");
       const bounds=p.toBounds(msg.radius * 2);
       if(msg.device) {
         me=dot(msg.device,"");
         bounds.extend(latLng(msg.device));
       }
       map.fitBounds(bounds,{padding:[18,22],maxZoom:17,animate:false});
       break;
     }
     case "SET_CAMERA":
       if(msg.point) map.setView(latLng(msg.point),16,{animate:false});
       else map.setView([0,0],2,{animate:false});
       break;
     case "RECENTER": if(center) map.panTo(latLng(center)); break;
   }
 }
 document.addEventListener("message",receive);
 window.addEventListener("message",receive);
 window.addEventListener("resize",()=>{map.invalidateSize(); layout(true)});
 send("MAP_READY");
 }catch{fail()}
})();
</script></body></html>` };
}

export const leafletSource = createSource(false);
export const discoverySource = createSource(true);
