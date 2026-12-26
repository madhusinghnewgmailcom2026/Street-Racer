import { loadDamohCity } from './damoh-map.js';
import { buildFallbackTown } from './fallback-town.js';
import { buildDamohBusStand } from './damoh-bus-stand.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HumanCharacterStateMachine, capsuleForPosture, WALK_MODE_LABELS } from './human-character-system.js';
import { createProceduralHumanoid } from './procedural-humanoid.js';
import { getSwingFootLift } from './human-foot-ik.js';
import './style.css';

const $=id=>document.getElementById(id);
// Suppress the Android browser/WebView long-press context menu while driving.
document.addEventListener('contextmenu',event=>event.preventDefault(),{capture:true});
document.addEventListener('selectstart',event=>event.preventDefault(),{capture:true});

// Surface startup failures instead of leaving the player with an unresponsive menu.
function showStartupError(error){
 console.error('Street Racer startup failed:',error);
 const menu=$('menu'),panel=menu?.querySelector('.panel');
 if(!menu||!panel)return;
 menu.style.display='grid';menu.classList.remove('hidden');menu.removeAttribute('aria-hidden');
 panel.innerHTML='<p class="eyebrow">STARTUP ERROR</p><h1>GAME COULD NOT LOAD</h1><p id="startup-error-message"></p><p>Please reopen the game. If this repeats, share this error message.</p>';
 const message=$('startup-error-message');if(message)message.textContent=error?.message||String(error);
}
addEventListener('error',event=>showStartupError(event.error||event.message||'Unknown browser error'));
addEventListener('unhandledrejection',event=>showStartupError(event.reason||'An unexpected loading error occurred'));
const canvas=$('game');
let cameraYaw=0,walkCameraYaw=0,cameraPitch=.48,lookPointer=null,lastLookX=0,lastLookY=0,lastTapAt=0;
const cameraLookSettings={humanYaw:.0042,vehicleYaw:.0046,humanPitch:.0027,vehiclePitch:.003};
let cameraSensitivity=1,walkCameraPitchCurrent=.32;
const lookHint=document.createElement('div');
lookHint.id='camera-look-hint';
lookHint.textContent='RIGHT SIDE • DRAG TO LOOK';
document.body.appendChild(lookHint);
const cameraSensitivityButton=document.createElement('button');cameraSensitivityButton.id='camera-sensitivity-toggle';cameraSensitivityButton.type='button';cameraSensitivityButton.textContent='LOOK SENS • 100%';cameraSensitivityButton.setAttribute('aria-label','Change camera look sensitivity');document.body.appendChild(cameraSensitivityButton);
cameraSensitivityButton.addEventListener('click',()=>{cameraSensitivity=cameraSensitivity===1?.7:cameraSensitivity===.7?1.3:1;cameraSensitivityButton.textContent='LOOK SENS • '+Math.round(cameraSensitivity*100)+'%';});
// Dedicated right-thumb look surface. It is independent of the left joystick,
// steering and pedals, and tracks one pointer ID without stealing other fingers.
const cameraLookZone=document.createElement('div');
cameraLookZone.id='camera-look-zone';
cameraLookZone.setAttribute('aria-label','Drag here to rotate the camera');
document.body.appendChild(cameraLookZone);
cameraLookZone.addEventListener('pointerdown',event=>{
 if(event.pointerType==='mouse'&&event.button!==0)return;
 if(lookPointer!==null)return;
 event.preventDefault();
 lookPointer=event.pointerId;lastLookX=event.clientX;lastLookY=event.clientY;
 try{cameraLookZone.setPointerCapture(event.pointerId)}catch{}
 const now=Date.now();
 if(now-lastTapAt<320){if(onFoot)walkCameraYaw=walkHeading;else cameraYaw=0;cameraPitch=onFoot?.32:.48;lookHint.textContent='CAMERA RESET'}
 lastTapAt=now;
});
cameraLookZone.addEventListener('pointermove',event=>{
 if(lookPointer!==event.pointerId)return;
 event.preventDefault();
 const dx=event.clientX-lastLookX,dy=event.clientY-lastLookY;
 lastLookX=event.clientX;lastLookY=event.clientY;
 // Drag right looks right; drag upward looks upward. Yaw is continuous,
 // so repeated swipes can orbit through multiple full 360-degree turns.
 if(onFoot)walkCameraYaw+=dx*cameraLookSettings.humanYaw*cameraSensitivity;else cameraYaw+=dx*cameraLookSettings.vehicleYaw*cameraSensitivity;
 // Orbit pitch is camera elevation: dragging upward lowers the camera to look up.
 cameraPitch=THREE.MathUtils.clamp(cameraPitch+dy*(onFoot?cameraLookSettings.humanPitch:cameraLookSettings.vehiclePitch)*cameraSensitivity,onFoot?-.15:.06,1.12);
 lookHint.textContent='360° FREE LOOK';
});
const stopCameraLook=event=>{if(lookPointer===event.pointerId)lookPointer=null};
for(const ev of ['pointerup','pointercancel','lostpointercapture'])cameraLookZone.addEventListener(ev,stopCameraLook);

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x9fc9e4); scene.fog=new THREE.Fog(0xa8c5d6,190,920);
// Layered sky dome gives the world a natural horizon instead of a flat blue backdrop.
const skyCanvas=document.createElement('canvas');skyCanvas.width=4;skyCanvas.height=256;const skyCtx=skyCanvas.getContext('2d'),skyGrad=skyCtx.createLinearGradient(0,0,0,256);skyGrad.addColorStop(0,'#2868a4');skyGrad.addColorStop(.48,'#79acd0');skyGrad.addColorStop(.82,'#c7d8dc');skyGrad.addColorStop(1,'#e6d4b8');skyCtx.fillStyle=skyGrad;skyCtx.fillRect(0,0,4,256);const skyTex=new THREE.CanvasTexture(skyCanvas);skyTex.colorSpace=THREE.SRGBColorSpace;const skyDome=new THREE.Mesh(new THREE.SphereGeometry(1100,32,20),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,depthWrite:false}));scene.add(skyDome);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,1800);
const isMobile=matchMedia('(max-width: 700px)').matches;
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false,alpha:false,stencil:false});
let renderScale=1;
// High-resolution render target: use the phone's native pixel density up to a safe 2.25x cap.
const maxRenderDpr=isMobile?2.25:2.5;
function applyRenderSize(){
 const dpr=Math.min(window.devicePixelRatio||1,maxRenderDpr)*renderScale;
 renderer.setPixelRatio(dpr);
 renderer.setSize(innerWidth,innerHeight,false);
}
applyRenderSize();
let contextLost=false,gameHidden=document.hidden,lastFpsCheck=performance.now(),fpsFrames=0;
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;started=false;mapNotice.textContent='GRAPHICS PAUSED • REOPEN GAME AFTER DEVICE RECOVERS';mapNotice.classList.remove('map-ready')});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;mapNotice.textContent='GRAPHICS RESTORED • TAP START DRIVING';mapNotice.classList.remove('map-ready');renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera)});
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;renderer.outputColorSpace=THREE.SRGBColorSpace;
const hemiLight=new THREE.HemisphereLight(0xd9efff,0x59614b,1.85);scene.add(hemiLight);
const sun=new THREE.DirectionalLight(0xfff0d6,2.8);sun.position.set(-65,105,55);sun.castShadow=true;sun.shadow.mapSize.set(isMobile?1536:2048,isMobile?1536:2048);sun.shadow.camera.left=-62;sun.shadow.camera.right=62;sun.shadow.camera.top=62;sun.shadow.camera.bottom=-62;sun.shadow.camera.near=1;sun.shadow.camera.far=230;sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;scene.add(sun);scene.add(sun.target);
const mat=(c,m=0,r=.7)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
function makeSurfaceTexture(base,spread,repeat){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);for(let i=0;i<26000;i++){const v=Math.floor(Math.random()*spread),a=.035+Math.random()*.10;const shade=v>spread/2?`rgba(190,190,184,${a})`:`rgba(20,22,22,${a+.025})`;ctx.fillStyle=shade;const x=Math.random()*512,y=Math.random()*512,r=.35+Math.random()*1.8;ctx.fillRect(x,y,r,r)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
const asphaltTexture=makeSurfaceTexture('#55595a',28,5),groundTexture=makeSurfaceTexture('#827d70',26,95);
const asphalt=new THREE.MeshStandardMaterial({color:0xffffff,map:asphaltTexture,roughness:.96}),concrete=mat(0xb9b7ad),white=mat(0xf4f0df),yellow=mat(0xe7bd43),grass=mat(0x58764b),glass=mat(0x243e50,.3,.22);
const cityGround=new THREE.MeshStandardMaterial({color:0xffffff,map:groundTexture,roughness:1});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),cityGround);ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;scene.add(ground);
const roadGroup=new THREE.Group();scene.add(roadGroup);
function road(x,z,w,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.16,d),asphalt);m.position.set(x,-.06,z);m.receiveShadow=true;roadGroup.add(m)}
// Damoh city map: load real OpenStreetMap roads and building footprints.
// Keep the previous procedural city only as an offline fallback.
const buildings=[];

const damohMapState={loaded:false,error:null,roadNetwork:[],roadConnections:[],trafficSignals:[],buildingCollision:[],interactiveBuildings:[],points:[],usingFallbackNetwork:false};
// Live circular navigation HUD. It draws the same loaded road graph used by
// traffic and city exploration; the world itself is never rotated.
const navigationRoot=document.createElement('section');
navigationRoot.id='navigation-hud';
navigationRoot.setAttribute('aria-label','Live navigation map');
navigationRoot.innerHTML='<div class="nav-map-frame"><canvas id="navigation-map" width="480" height="480"></canvas><div class="nav-player-arrow">▲</div><div class="nav-compass">N</div><div class="nav-zoom"><button type="button" id="nav-zoom-in" aria-label="Zoom in">+</button><button type="button" id="nav-zoom-out" aria-label="Zoom out">−</button></div></div><div class="nav-map-footer"><strong id="nav-mode">DRIVE NAV</strong><span id="nav-heading">N 000°</span></div><div class="nav-gps-state"><i></i> LIVE GAME MAP</div>';
document.body.appendChild(navigationRoot);
const navigationCanvas=$('navigation-map'),navigationContext=navigationCanvas.getContext('2d');
let navigationZoom=1,navigationLastDraw=0;
$('nav-zoom-in').addEventListener('click',event=>{event.stopPropagation();navigationZoom=Math.min(2.6,navigationZoom*1.25);});
$('nav-zoom-out').addEventListener('click',event=>{event.stopPropagation();navigationZoom=Math.max(.55,navigationZoom/1.25);});
function updateNavigationMap(){
 if(!navigationContext||!navigationCanvas)return;
 const now=performance.now();if(now-navigationLastDraw<55)return;navigationLastDraw=now;
 const center=onFoot?walkCharacter.position:player.position;
 if(!center)return;
 const direction=onFoot?walkHeading:heading,ctx=navigationContext,w=480,h=480,cx=w/2,cy=h/2;
 const radius=214,worldRadius=82/navigationZoom;
 const cos=Math.cos(direction),sin=Math.sin(direction);
 const project=(x,z)=>{const dx=x-center.x,dz=z-center.z;return {x:cx+(dx*cos+dz*sin)*(radius/worldRadius),y:cy+(-dx*sin+dz*cos)*(radius/worldRadius)}};
 ctx.clearRect(0,0,w,h);
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.clip();
 const bg=ctx.createRadialGradient(cx,cy,8,cx,cy,radius);bg.addColorStop(0,'#263d43');bg.addColorStop(1,'#101c27');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 // Subtle navigation grid.
 ctx.strokeStyle='rgba(177,216,224,.10)';ctx.lineWidth=1;
 for(let r=55;r<radius;r+=55){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();}
 ctx.beginPath();ctx.moveTo(cx-radius,cy);ctx.lineTo(cx+radius,cy);ctx.moveTo(cx,cy-radius);ctx.lineTo(cx,cy+radius);ctx.stroke();
 // Road graph from the actual Damoh OSM/fallback map data.
 const roads=damohMapState.roadNetwork||[];
 for(const route of roads){
  if(!route||route.length<2)continue;
  ctx.beginPath();let startedPath=false;
  for(const p of route){const q=project(p.x,p.z);if(Math.hypot(q.x-cx,q.y-cy)>radius+24){startedPath=false;continue;}if(!startedPath){ctx.moveTo(q.x,q.y);startedPath=true;}else ctx.lineTo(q.x,q.y);}
  ctx.strokeStyle='rgba(157,190,194,.78)';ctx.lineWidth=10;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  ctx.strokeStyle='rgba(235,239,221,.72)';ctx.lineWidth=2.2;ctx.setLineDash([7,8]);ctx.stroke();ctx.setLineDash([]);
 }
 // Selected destination: live bearing line and destination point.
 if(activeDestination){const d=project(activeDestination.x,activeDestination.z);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(d.x,d.y);ctx.strokeStyle='#36d9ff';ctx.lineWidth=5;ctx.setLineDash([12,9]);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(d.x,d.y,9,0,Math.PI*2);ctx.fillStyle='#ffd35a';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();}
 // Permanent showcase-home pin: a house symbol (never a text label) is drawn
 // at the exact world position of the furnished home, independently of the
 // currently selected destination, so it remains visible after discovery.
 const showcaseHomePin=(damohMapState.interactiveBuildings||[]).find(building=>building.showcase);
 if(showcaseHomePin){
  const home=project(showcaseHomePin.x,showcaseHomePin.z);
  if(Math.hypot(home.x-cx,home.y-cy)<radius-12){
   ctx.save();ctx.translate(home.x,home.y);
   ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.fillStyle='rgba(255,190,64,.22)';ctx.fill();
   ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fillStyle='#ffc44f';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke();
   // Simple white house pictogram.
   ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(0,-7);ctx.lineTo(7,0);ctx.lineTo(7,7);ctx.lineTo(-7,7);ctx.closePath();ctx.fillStyle='#172630';ctx.fill();
   ctx.fillRect(-2,-1,4,8);ctx.restore();
  }
 }
 // Nearby mapped points are small landmarks, not fake roads.
 for(const p of damohMapState.points||[]){const q=project(p.x,p.z);if(Math.hypot(q.x-cx,q.y-cy)<radius-5){ctx.beginPath();ctx.arc(q.x,q.y,3.4,0,Math.PI*2);ctx.fillStyle=p.kind==='fuel'?'#ffc85a':'#79d9df';ctx.fill();}}
 ctx.restore();
 // Circular rim and north tick.
 ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.strokeStyle='rgba(118,226,244,.9)';ctx.lineWidth=5;ctx.stroke();
 ctx.beginPath();ctx.moveTo(cx,cy-radius+8);ctx.lineTo(cx,cy-radius+24);ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.stroke();
 const degrees=((direction*180/Math.PI)%360+360)%360;
 const compass=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];
 $('nav-heading').textContent=compass+' '+String(Math.round(degrees)).padStart(3,'0')+'°';
 $('nav-mode').textContent=onFoot?'WALK NAV':'DRIVE NAV';
}

function makeFallbackRoadNetwork(){
 // Model the offline town as a real junction graph: every block edge is an
 // independently traversable road segment and every intersection has turn links.
 const routes=[];damohMapState.usingFallbackNetwork=true;
 const coords=[];for(let n=-3;n<=3;n++)coords.push(n*60);
 for(const x of coords)for(let i=0;i<coords.length-1;i++)routes.push([{x:x-360,z:coords[i]+360},{x:x-360,z:coords[i+1]+360}]);
 for(const z of coords)for(let i=0;i<coords.length-1;i++)routes.push([{x:coords[i]-360,z:z+360},{x:coords[i+1]-360,z:z+360}]);
 // Free offline connector from the old Damoh bus stand's exit road to the
 // southwest edge of the procedural town. The terminal remains the spawn.
 const connector=[{x:-570,z:892},{x:-570,z:840},{x:-535,z:780},{x:-490,z:720},{x:-440,z:650},{x:-385,z:575},{x:-330,z:500},{x:-270,z:410},{x:-220,z:310},{x:-180,z:180}];
 routes.push(connector);
 // Draw the connector as asphalt, with centre dashes, so it is drivable too.
 for(let i=1;i<connector.length;i++){
  const a=connector[i-1],b=connector[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(10,.16,len),asphalt);slab.position.set((a.x+b.x)/2,-.055,(a.z+b.z)/2);slab.rotation.y=angle;slab.receiveShadow=true;roadGroup.add(slab);
  for(let d=9;d<len-3;d+=15){const dash=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,3.2),white);dash.position.set(a.x+dx*d/len,.04,a.z+dz*d/len);dash.rotation.y=angle;roadGroup.add(dash)}
 }
 const endpointMap=new Map();
 routes.forEach((route,routeIndex)=>{for(const endpoint of ['start','end']){const p=route[endpoint==='start'?0:route.length-1],key=p.x.toFixed(1)+','+p.z.toFixed(1);if(!endpointMap.has(key))endpointMap.set(key,[]);endpointMap.get(key).push({routeIndex,endpoint})}});
 damohMapState.roadConnections=routes.map((route,routeIndex)=>{const out={start:[],end:[]};for(const endpoint of ['start','end']){const p=route[endpoint==='start'?0:route.length-1],key=p.x.toFixed(1)+','+p.z.toFixed(1);out[endpoint]=(endpointMap.get(key)||[]).filter(link=>link.routeIndex!==routeIndex)}return out});
 // The offline grid has one signal-controlled central junction; connect its
 // four visual signal heads to the same phase clock used by traffic AI.
 if(typeof signalBulbs!=='undefined'&&!damohMapState.trafficSignals.some(light=>light.fallbackCentral))damohMapState.trafficSignals.push({x:-360,z:360,lamps:signalBulbs.map(b=>b.mesh),phaseOffset:0,fallbackCentral:true});
 return routes;
}
let activeDestination=null;
let destinationStatus=null,destinationArrow=null,destinationMarker=null,discoveredCount=0,exploreTotal=0,updateExploreTitle=()=>{};
const mapNotice=document.createElement('div');mapNotice.id='city-map-status';mapNotice.textContent='LOADING DAMOH CITY MAP…';document.body.appendChild(mapNotice);
let cityReady=false,graphicsReady=false,startLoading=false;
const loadingStatus=$('loading-status'),loadingFill=$('loading-fill'),loadingPercent=$('loading-percent');
function setLoadingProgress(percent,message){
 const value=Math.max(0,Math.min(100,Math.round(percent)));
 if(loadingStatus)loadingStatus.textContent=message;
 if(loadingFill)loadingFill.style.width=value+'%';
 if(loadingPercent)loadingPercent.textContent=value+'%';
}
setLoadingProgress(4,'Preparing game engine…');
const cityReadyPromise=loadDamohCity(scene,THREE).then(result=>{
 damohMapState.loaded=true;
 damohMapState.roadNetwork=result.roadNetwork||[];
 damohMapState.roadConnections=result.roadConnections||[];
 damohMapState.trafficSignals=result.trafficSignals||[];
 damohMapState.buildingCollision=result.buildingCollision||[];
 damohMapState.interactiveBuildings=result.interactiveBuildings||[];
 damohMapState.points=result.points||[];
 buildExplorePanel(damohMapState.points);
 buildEntranceMarkers(damohMapState.points);
 // Automatically guide the player to the first fully furnished Showcase Home.
 // This destination is selected on every fresh map load so the house is easy to find.
 const showcaseHome=damohMapState.interactiveBuildings.find(building=>building.showcase);
 if(showcaseHome&&destinationMarker){
  const homeItem=document.createElement('button');homeItem.type='button';homeItem.innerHTML='<small></small>';
  activeDestination={id:'showcase-home-'+showcaseHome.id,name:'SHOWCASE HOME',x:showcaseHome.x,z:showcaseHome.z,item:homeItem,discovered:false};
  destinationMarker.position.set(showcaseHome.x,0,showcaseHome.z);
  destinationMarker.visible=true;
  if(destinationStatus)destinationStatus.textContent='🏠 SHOWCASE HOME • FOLLOW THE MARKER';
  if(destinationArrow)destinationArrow.style.opacity='1';
 }
 if((result.buildings||0)<35||(result.roads||0)<15){
  const fallback=buildFallbackTown(scene,THREE);
  damohMapState.interactiveBuildings=fallback.interactiveBuildings||damohMapState.interactiveBuildings;
  damohMapState.buildingCollision=fallback.buildingCollision||[];
  damohMapState.roadNetwork=makeFallbackRoadNetwork();
  spawnDamohTraffic();
  mapNotice.textContent='DAMOH • LOCAL CITY MODE';
  console.warn('OpenStreetMap returned too little city detail; added offline town:',fallback);
 }else{
  spawnDamohTraffic();
  mapNotice.textContent='DAMOH CITY • '+result.buildings+' BUILDINGS';
 }
 mapNotice.classList.add('map-ready');
 console.info('Damoh map loaded:',result);
}).catch(error=>{
 damohMapState.error=error;
 console.warn('Damoh OSM map could not load:',error);
 const fallback=buildFallbackTown(scene,THREE);
 damohMapState.interactiveBuildings=fallback.interactiveBuildings||damohMapState.interactiveBuildings;
 damohMapState.buildingCollision=fallback.buildingCollision||[];
 damohMapState.roadNetwork=makeFallbackRoadNetwork();
 spawnDamohTraffic();
 buildExplorePanel([]);
 mapNotice.textContent='DAMOH • OFFLINE CITY MODE';
 mapNotice.classList.add('map-ready');
 console.info('Offline Damoh town loaded:',fallback);
}).then(async()=>{
 cityReady=true;
 setLoadingProgress(76,'City ready • preparing HD graphics…');
 // Pre-upload textures and compile scene shaders before the player enters the world.
 scene.traverse(object=>{
  if(!object.isMesh)return;
  const materials=Array.isArray(object.material)?object.material:[object.material];
  for(const material of materials)if(material){
   for(const key of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap']){
    const texture=material[key];
    if(texture&&renderer.initTexture){try{renderer.initTexture(texture)}catch(error){console.info('Texture warm-up deferred:',error)}}
   }
  }
 });
 try{
  if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
  else renderer.compile(scene,camera);
 }catch(error){console.warn('Shader warm-up partially deferred to gameplay:',error)}
 renderer.render(scene,camera);
 graphicsReady=true;
 setLoadingProgress(100,'READY • all essential game assets prepared');
 const startButton=$('start');
 if(startButton){startButton.disabled=false;startButton.textContent='START DRIVING';}
 console.info('Street Racer loading complete: city, traffic, textures and shaders prepared.');
});
function buildExplorePanel(points){
 const toggle=document.createElement('button');toggle.id='explore-toggle';toggle.type='button';toggle.textContent='EXPLORE CITY';
 const panel=document.createElement('section');panel.id='explore-panel';panel.innerHTML='<div class="explore-head"><strong>DAMOH CITY</strong><div><button type="button" id="explore-clear">CLEAR</button><button type="button" id="explore-close">✕</button></div></div><p>Choose a real mapped place as your destination.</p><input id="explore-search" type="search" placeholder="Search places, markets, temples…"><div id="explore-list"></div>';
 destinationStatus=document.createElement('div');destinationStatus.id='destination-status';destinationStatus.textContent='NO DESTINATION SELECTED';
 destinationArrow=document.createElement('div');destinationArrow.id='destination-arrow';destinationArrow.textContent='▲';destinationArrow.setAttribute('aria-label','Destination direction');
 document.body.append(toggle,panel,destinationStatus,destinationArrow);
 destinationMarker=new THREE.Group();destinationMarker.visible=false;
 const markerStem=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,5,8),new THREE.MeshBasicMaterial({color:0x37eaff}));
 markerStem.position.y=2.5;destinationMarker.add(markerStem);
 const markerTop=new THREE.Mesh(new THREE.OctahedronGeometry(.8,1),new THREE.MeshBasicMaterial({color:0xffd34d,wireframe:false}));
 markerTop.position.y=5.4;destinationMarker.add(markerTop);
 const markerRing=new THREE.Mesh(new THREE.TorusGeometry(1.5,.12,8,28),new THREE.MeshBasicMaterial({color:0x37eaff}));
 markerRing.rotation.x=Math.PI/2;markerRing.position.y=.35;destinationMarker.add(markerRing);
 scene.add(destinationMarker);
 const list=panel.querySelector('#explore-list');
 const discoveryKey='street-racer-damoh-discovered-v1';
 let savedDiscoveries=[];
 try{savedDiscoveries=JSON.parse(localStorage.getItem(discoveryKey)||'[]');if(!Array.isArray(savedDiscoveries))savedDiscoveries=[];}catch{savedDiscoveries=[];}
 const discoveredIds=new Set(savedDiscoveries.map(String));
 points.forEach(point=>{point.discovered=point.discovered||discoveredIds.has(String(point.id));if(point.discovered)discoveredCount++;});
 exploreTotal=points.length;
 const exploreTitle=panel.querySelector('.explore-head strong');
 updateExploreTitle=()=>{if(exploreTitle)exploreTitle.textContent='DAMOH CITY • '+discoveredCount+'/'+exploreTotal+' FOUND'};
 updateExploreTitle();
 const rank={landmark:0,transport:1,medical:2,fuel:3,parking:4,leisure:5,shop:6,neighbourhood:7,place:8};
 points.slice().sort((a,b)=>(rank[a.kind]??8)-(rank[b.kind]??8)||a.name.localeCompare(b.name)).forEach(point=>{
  const item=document.createElement('button');item.type='button';item.className='explore-place';
  const label=point.kind==='landmark'?'LANDMARK':point.kind==='transport'?'TRANSPORT':point.kind==='medical'?'HEALTH':point.kind==='fuel'?'FUEL':point.kind==='parking'?'PARKING':point.kind==='leisure'?'LEISURE':point.kind==='shop'?'SHOP':point.kind==='neighbourhood'?'LOCALITY':String(point.category).toUpperCase();
  item.dataset.poiId=point.id;item.innerHTML='<span></span><span class="explore-place-name"></span><small></small>';
  item.querySelector('span').textContent=label;
  item.querySelector('.explore-place-name').textContent=point.name;
  item.querySelector('small').textContent='SET DESTINATION';
  if(point.discovered){item.classList.add('discovered');item.querySelector('small').textContent='DISCOVERED';}
  item.addEventListener('click',()=>{
   activeDestination={...point,item,discovered:item.classList.contains('discovered')};destinationMarker.position.set(point.x,0,point.z);destinationMarker.visible=true;panel.classList.remove('open');toggle.textContent='EXPLORE CITY';
   $('toast').textContent='DESTINATION SET';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
  });
  list.appendChild(item);
 });
 if(!points.length){list.textContent='No named places were returned by OpenStreetMap in this map area. Connect to the internet and reload the city.'}
 toggle.addEventListener('click',()=>{panel.classList.toggle('open');toggle.textContent=panel.classList.contains('open')?'CLOSE CITY':'EXPLORE CITY'});
 panel.querySelector('#explore-close').addEventListener('click',()=>{panel.classList.remove('open');toggle.textContent='EXPLORE CITY'});
 panel.querySelector('#explore-clear').addEventListener('click',()=>{activeDestination=null;if(destinationMarker)destinationMarker.visible=false;if(destinationStatus)destinationStatus.textContent='NO DESTINATION SELECTED';if(destinationArrow)destinationArrow.style.opacity='0';});
 panel.querySelector('#explore-search').addEventListener('input',event=>{const q=event.target.value.trim().toLowerCase();list.querySelectorAll('.explore-place').forEach(item=>{item.hidden=!item.textContent.toLowerCase().includes(q)});});
}
// trees, streetlights, signs
function resolveBuildingCollision(){
 const radius=1.25,px=player.position.x,pz=player.position.z;
 for(const b of damohMapState.buildingCollision){if(px<b.minX-radius||px>b.maxX+radius||pz<b.minZ-radius||pz>b.maxZ+radius)continue;
  let inside=false;for(let i=0,j=b.points.length-1;i<b.points.length;j=i++){const a=b.points[i],c=b.points[j];if(((a.z>pz)!==(c.z>pz))&&(px<(c.x-a.x)*(pz-a.z)/(c.z-a.z)+a.x))inside=!inside}
  let best=Infinity,bx=0,bz=0;for(let i=0;i<b.points.length;i++){const a=b.points[i],c=b.points[(i+1)%b.points.length],dx=c.x-a.x,dz=c.z-a.z,len2=dx*dx+dz*dz,t=len2?THREE.MathUtils.clamp(((px-a.x)*dx+(pz-a.z)*dz)/len2,0,1):0,qx=a.x+dx*t,qz=a.z+dz*t,dist=Math.hypot(px-qx,pz-qz);if(dist<best){best=dist;bx=qx;bz=qz}}
  if(inside||best<radius){let nx=px-bx,nz=pz-bz,n=Math.hypot(nx,nz);if(n<.001){nx=px-(b.minX+b.maxX)/2;nz=pz-(b.minZ+b.maxZ)/2;n=Math.hypot(nx,nz)||1}player.position.x=bx+nx/n*radius;player.position.z=bz+nz/n*radius;const impact=Math.abs(speed);if(impact>1.2){speed*= -.18;lateralVelocity*=.35;yawRate*=.45;collisions++;$('toast').textContent='BUILDING COLLISION';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop')}else speed=0;return true}
 }
 return false;
}
const props=[];
function tree(x,z){const g=new THREE.Group();g.position.set(x,0,z);const bark=mat(0x60442b,.98),leafMats=[mat(0x244f31,.96),mat(0x32683c,.94),mat(0x477b46,.96)];const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.34,3.2,10),bark);trunk.position.y=1.6;trunk.castShadow=true;g.add(trunk);for(let k=0;k<4;k++){const branch=new THREE.Mesh(new THREE.CylinderGeometry(.055,.12,1.55,7),bark);branch.position.set(Math.cos(k*Math.PI/2)*.48,2.65,Math.sin(k*Math.PI/2)*.48);branch.rotation.z=(k%2?-.55:.55);branch.rotation.x=Math.sin(k*Math.PI/2)*.5;g.add(branch)}for(let k=0;k<9;k++){const a=k*2.399,radius=.55+(k%3)*.36,crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25+(k%3)*.16,2),leafMats[k%3]);crown.position.set(Math.cos(a)*radius,3.35+(k%4)*.55,Math.sin(a)*radius);crown.scale.set(1.08,.92,1);crown.castShadow=true;crown.receiveShadow=true;g.add(crown)}scene.add(g);props.push(g)}
for(let p=-360;p<=360;p+=30)for(let s of [-1,1]){tree(p+s*13,42);tree(42,p+s*13)}
function makeCar(color=0x167ac0,player=false){
 const g=new THREE.Group(), bodyMat=mat(color,.55,.27);
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.62,4.35),bodyMat);body.position.y=.85;body.castShadow=true;g.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(1.9,.22,1.2),bodyMat);hood.position.set(0,1.18,-1.35);g.add(hood);
 const cabinMat=player?new THREE.MeshStandardMaterial({color:0x243e50,metalness:.3,roughness:.22,transparent:true,opacity:.22,depthWrite:false}):glass;
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.78,2.05),cabinMat);cabin.position.set(0,1.48,.25);g.add(cabin);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(1.42,.12,1.5),mat(0x1b303c,.2,.3));roof.position.set(0,1.89,.25);g.add(roof);
 const wheelMat=mat(0x111315,.05,.9),rim=mat(0x9ca7aa,.75,.3),wheels=[],frontWheels=[],tailLights=[];
 for(let x of [-1.04,1.04])for(let z of [-1.4,1.4]){let pivot=new THREE.Group();pivot.position.set(x,.48,z);g.add(pivot);let wh=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.24,20),wheelMat);wh.rotation.z=Math.PI/2;wh.castShadow=true;pivot.add(wh);let hub=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.25,16),rim);hub.rotation.z=Math.PI/2;pivot.add(hub);wheels.push(pivot);if(z<0)frontWheels.push(pivot)}
 for(let x of [-.68,.68]){let lamp=new THREE.Mesh(new THREE.BoxGeometry(.4,.18,.08),mat(0xfff4d1,.1,.2));lamp.position.set(x,.94,-2.2);g.add(lamp);let tailMat=new THREE.MeshStandardMaterial({color:0x8c1018,emissive:0x240000,roughness:.35});let tail=new THREE.Mesh(new THREE.BoxGeometry(.4,.18,.08),tailMat);tail.position.set(x,.92,2.2);g.add(tail);tailLights.push(tail)}
 g.userData={wheels,frontWheels,tailLights};return g;
}

// Working traffic signal at the central junction. Green phases alternate by road.
const signalGroup=new THREE.Group();scene.add(signalGroup);
const signalBulbs=[];
const signalOffMat=mat(0x252a2d,.1,.25),signalRedMat=mat(0xff3c32,.1,.25),signalGreenMat=mat(0x20e56b,.1,.25);
function signal(x,z,rotation=0){
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,5,8),mat(0x343b40));pole.position.set(x,2.5,z);signalGroup.add(pole);
 const head=new THREE.Mesh(new THREE.BoxGeometry(.8,2,.65),mat(0x171d22));head.position.set(x,5.4,z);head.rotation.y=rotation;signalGroup.add(head);
 for(let i=0;i<3;i++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),mat(0x252a2d));bulb.position.set(x,6.05-i*.62,z);signalGroup.add(bulb);signalBulbs.push({mesh:bulb,index:i})}
}
signal(-10,-10);signal(10,10,Math.PI);signal(10,-10,Math.PI/2);signal(-10,10,-Math.PI/2);
let signalClock=0,verticalGreen=true;
function updateSignals(dt){
 signalClock=(signalClock+dt)%24;verticalGreen=signalClock<10;
 const active=verticalGreen?2:0;
 for(const b of signalBulbs){const on=b.index===active;b.mesh.material=on?(b.index===2?signalGreenMat:signalRedMat):signalOffMat;b.mesh.scale.setScalar(on?1.08:1)}
 const colors=[0xff332b,0xffc533,0x25df69];
 for(const light of damohMapState.trafficSignals){
  if(!light.lamps)continue;
  const phaseClock=(signalClock+(light.phaseOffset||0))%24,phase=phaseClock<10?0:phaseClock<20?2:1;
  light.lamps.forEach((lamp,index)=>{const activeLamp=index===phase;lamp.material.color.setHex(activeLamp?colors[index]:0x292929);lamp.scale.setScalar(activeLamp?1.12:1)});
 }
}
let audioCtx=null,engineOsc=null,engineGain=null;
function startEngineAudio(){
 if(audioCtx)return;
 try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineOsc.type='sawtooth';engineOsc.frequency.value=48;engineGain.gain.value=.018;engineOsc.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start()}catch(e){audioCtx=null}
}

function honk(){
 if(!audioCtx){startEngineAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume()}
 if(!audioCtx)return;
 const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
 osc.type='square';osc.frequency.setValueAtTime(390,audioCtx.currentTime);osc.frequency.setValueAtTime(330,audioCtx.currentTime+.16);
 gain.gain.setValueAtTime(.0001,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.12,audioCtx.currentTime+.025);gain.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.42);
 osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+.44);
}
// Free Fire-style navigation HUD intentionally excludes horn and handbrake buttons; keyboard handbrake remains available.


// First selectable hero vehicle: a detailed, procedural Creta-inspired compact SUV.
// This is an original in-game approximation, not an official/licensed Hyundai 3D asset.
function makeHyundaiCreta(){
 const g=new THREE.Group();
 const paint=mat(0x173b67,.62,.24),dark=mat(0x111820,.18,.42),trim=mat(0x252d32,.25,.55);
 const chrome=mat(0xb7c3c9,.82,.22),glassMat=new THREE.MeshStandardMaterial({color:0x172f40,metalness:.32,roughness:.16,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
 const lampMat=new THREE.MeshStandardMaterial({color:0xeaf8ff,emissive:0x9bcfff,emissiveIntensity:1.5,roughness:.18});
 const redLamp=new THREE.MeshStandardMaterial({color:0xa71920,emissive:0x58080b,emissiveIntensity:.65});
 const indicatorMat=new THREE.MeshStandardMaterial({color:0xffa52b,emissive:0x000000,emissiveIntensity:0});
 const indicators=[],tailLights=[],headBeams=[];
 function part(geo,material,x,y,z,rx=0,ry=0,rz=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
 // Sculpted lower body, bonnet and raised SUV cabin.
 // Rounded, bevelled SUV lower shell: a continuous body silhouette instead of a plain box.
 const footprint=new THREE.Shape(),r=.24,x=.94,z=2.12;
 footprint.moveTo(-x+r,-z);footprint.lineTo(x-r,-z);footprint.quadraticCurveTo(x,-z,x,-z+r);
 footprint.lineTo(x,z-r);footprint.quadraticCurveTo(x,z,x-r,z);
 footprint.lineTo(-x+r,z);footprint.quadraticCurveTo(-x,z,-x,z-r);
 footprint.lineTo(-x,-z+r);footprint.quadraticCurveTo(-x,-z,-x+r,-z);
 const shellGeometry=new THREE.ExtrudeGeometry(footprint,{depth:.72,steps:1,bevelEnabled:true,bevelSegments:4,bevelSize:.075,bevelThickness:.07,curveSegments:5});
 shellGeometry.rotateX(Math.PI/2);shellGeometry.translate(0,1.17,0);
 part(shellGeometry,paint,0,0,0);
 part(new THREE.BoxGeometry(1.94,.2,1.18),paint,0,1.2,-1.48);
 part(new THREE.BoxGeometry(1.94,.22,1.12),paint,0,1.18,1.48);
 const cabinShape=new THREE.Shape();
 cabinShape.moveTo(-.78,-.96);cabinShape.lineTo(.78,-.96);cabinShape.quadraticCurveTo(.86,-.96,.86,-.84);
 cabinShape.lineTo(.86,.88);cabinShape.quadraticCurveTo(.86,.98,.75,.98);cabinShape.lineTo(-.75,.98);
 cabinShape.quadraticCurveTo(-.86,.98,-.86,.88);cabinShape.lineTo(-.86,-.84);cabinShape.quadraticCurveTo(-.86,-.96,-.78,-.96);
 const cabinGeometry=new THREE.ExtrudeGeometry(cabinShape,{depth:.68,bevelEnabled:true,bevelSegments:3,bevelSize:.055,bevelThickness:.055});
 cabinGeometry.rotateX(Math.PI/2);cabinGeometry.translate(0,1.82,.12);
 part(cabinGeometry,paint,0,0,0);
 part(new THREE.BoxGeometry(1.66,.12,1.72),dark,0,1.91,.12);
 // Panoramic dark window panels and windshield/rear glass.
 part(new THREE.BoxGeometry(1.68,.56,1.78),glassMat,0,1.52,.12);
 part(new THREE.BoxGeometry(1.72,.58,.08),glassMat,0,1.53,-1.02,-.18);
 part(new THREE.BoxGeometry(1.72,.55,.08),glassMat,0,1.52,1.23,.18);
 // Strong pillars and roof rails.
 for(const x of [-.84,.84]){
  for(const z of [-.94,.05,1.05])part(new THREE.BoxGeometry(.075,.66,.09),dark,x,1.55,z);
  part(new THREE.BoxGeometry(.07,.07,1.42),chrome,x*1.02,2.01,.12);
 }
 // Front grille, parametric vertical grille slats, bumper and split LED lighting.
 part(new THREE.BoxGeometry(1.18,.43,.12),dark,0,.91,-2.17);
 part(new THREE.BoxGeometry(1.32,.08,.1),chrome,0,1.13,-2.23);
 for(let x=-.48;x<=.49;x+=.16)part(new THREE.BoxGeometry(.035,.34,.045),chrome,x,.91,-2.245);
 part(new THREE.BoxGeometry(1.82,.2,.18),trim,0,.58,-2.13);
 for(const x of [-.72,.72]){
  part(new THREE.BoxGeometry(.43,.12,.12),lampMat,x,1.22,-2.19);
  part(new THREE.BoxGeometry(.28,.13,.12),lampMat,x,.99,-2.2);
  part(new THREE.BoxGeometry(.34,.22,.12),dark,x,.72,-2.15);
  const rearBrake=part(new THREE.BoxGeometry(.34,.16,.12),redLamp,x,.92,2.16);tailLights.push(rearBrake);
  part(new THREE.BoxGeometry(.22,.09,.12),lampMat,x,.91,2.18);
  const frontIndicator=part(new THREE.BoxGeometry(.16,.1,.13),indicatorMat,x*1.17,1.16,-2.18);
  const rearIndicator=part(new THREE.BoxGeometry(.16,.1,.13),indicatorMat,x*1.17,1.02,2.18);
  indicators.push(frontIndicator,rearIndicator);
  const headBeam=new THREE.SpotLight(0xd8edff,0,34,Math.PI/7,.42,1.4);headBeam.position.set(x,1.08,-2.24);headBeam.target.position.set(x,0,-19);g.add(headBeam);g.add(headBeam.target);headBeams.push(headBeam);
  // Wheel-arch cladding and side mirrors.
  part(new THREE.BoxGeometry(.22,.58,.14),trim,x*1.03,.72,-1.42);
  part(new THREE.BoxGeometry(.22,.58,.14),trim,x*1.03,.72,1.42);
  const mirror=part(new THREE.BoxGeometry(.22,.16,.28),dark,x*1.1,1.55,-.76);
  mirror.rotation.y=x<0?-.12:.12;
 }
 // Side lower cladding, door handles and front/rear bumpers.
 for(const x of [-1.02,1.02]){
  part(new THREE.BoxGeometry(.07,.22,2.1),trim,x,.55,.08);
  for(const z of [-.65,.55])part(new THREE.BoxGeometry(.045,.055,.23),chrome,x*1.01,1.24,z);
 }
 part(new THREE.BoxGeometry(1.88,.2,.16),trim,0,.55,2.12);
 // Proper side glazing, door divisions and SUV trim break up the single-shell look.
 for(const side of [-1,1]){
  for(const z of [-.48,.48])part(new THREE.BoxGeometry(.045,.43,.78),glassMat,side*.875,1.58,z);
  part(new THREE.BoxGeometry(.055,.48,.055),dark,side*.89,1.57,.02);
  part(new THREE.BoxGeometry(.055,.5,.055),dark,side*.89,1.57,-.94);
  part(new THREE.BoxGeometry(.055,.5,.055),dark,side*.89,1.57,.99);
  for(const z of [-.53,.53])part(new THREE.BoxGeometry(.045,.045,.22),chrome,side*1.025,1.24,z);
  for(const z of [-1.4,1.4]){
   const arch=part(new THREE.TorusGeometry(.53,.075,8,28,Math.PI),trim,side*1.045,.49,z);
   arch.rotation.z=Math.PI;
  }
  part(new THREE.BoxGeometry(.09,.18,1.55),trim,side*1.025,.48,.05);
 }
 for(const x of [-.48,.48]){
  const wiper=part(new THREE.BoxGeometry(.58,.035,.045),dark,x,.99,-2.13);
  wiper.rotation.y=x<0?-.18:.18;
 }
 part(new THREE.ConeGeometry(.055,.34,8),dark,0,2.17,.78,.18);
 part(new THREE.BoxGeometry(1.72,.055,.12),chrome,0,1.27,2.22);
 // Four alloy wheels with steering pivots on the front axle.
 const wheels=[],frontWheels=[];
 for(const x of [-1.04,1.04])for(const z of [-1.4,1.4]){
  const pivot=new THREE.Group();pivot.position.set(x,.48,z);g.add(pivot);
  const tyre=new THREE.Mesh(new THREE.CylinderGeometry(.46,.46,.27,24),dark);tyre.rotation.z=Math.PI/2;tyre.castShadow=true;pivot.add(tyre);
  const alloy=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.285,20),chrome);alloy.rotation.z=Math.PI/2;pivot.add(alloy);
  for(let n=0;n<5;n++){const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,.045,.36),chrome);spoke.position.y=Math.cos(n*Math.PI*2/5)*.13;spoke.position.z=Math.sin(n*Math.PI*2/5)*.13;spoke.rotation.x=n*Math.PI*2/5;pivot.add(spoke)}
  wheels.push(pivot);if(z<0)frontWheels.push(pivot);
 }
 // Small front emblem, rear roof spoiler and high-mounted brake light.
 part(new THREE.BoxGeometry(.22,.1,.035),chrome,0,1.05,-2.26);
 part(new THREE.BoxGeometry(1.18,.09,.28),dark,0,1.95,1.23);
 g.userData={wheels,frontWheels,tailLights,indicators,headBeams};
 return g;
}
const busStand=buildDamohBusStand(scene,THREE);
const drivableBuses=busStand.buses||[];
const drivableAutos=busStand.autos||[];
const drivableBikes=busStand.bikes||[];
const heroVehicle=makeHyundaiCreta();heroVehicle.position.set(busStand.spawn.x,0,busStand.spawn.z);scene.add(heroVehicle);
let player=heroVehicle;
const interiorState={mode:false,point:null,group:null,entrance:null,walkX:0,walkZ:1.6,nearest:null};
const interiorCameraPosition=new THREE.Vector3();
const interiorPrompt=document.createElement('button');interiorPrompt.id='interior-enter';interiorPrompt.type='button';interiorPrompt.textContent='ENTER BUILDING';interiorPrompt.hidden=true;document.body.appendChild(interiorPrompt);
const interiorExit=document.createElement('button');interiorExit.id='interior-exit';interiorExit.type='button';interiorExit.textContent='EXIT TO STREET';interiorExit.hidden=true;document.body.appendChild(interiorExit);
const walkControls=document.createElement('div');walkControls.id='walk-controls';walkControls.innerHTML='<div id="walk-joystick" aria-label="Move character"><div class="joystick-ring"><div class="joystick-knob"></div></div></div><div class="walk-action-row"><button id="walk-run" type="button" aria-label="Run or sprint">RUN</button><button id="walk-jump" type="button" aria-label="Jump">↑</button><button id="walk-crouch" type="button" aria-label="Crouch" aria-pressed="false">⌄</button><button id="walk-prone" type="button" aria-label="Prone" aria-pressed="false">↓</button><button id="walk-punch" type="button" aria-label="Punch with fist">✊</button></div>';document.body.appendChild(walkControls);
const punchFocusDot=document.createElement('div');punchFocusDot.id='punch-focus-dot';punchFocusDot.setAttribute('aria-label','Punch focus');document.body.appendChild(punchFocusDot);
let punchTimer=0,punchCooldown=0,punchHitResolved=false,punchAimTarget=null,punchAimHumanRoot=null,punchAimFrame=0,punchTargetDistance=Infinity,punchLungeRemaining=0,punchLungeTime=0;
const punchRaycaster=new THREE.Raycaster(),punchAimCenter=new THREE.Vector2(0,0),punchLungeDirection=new THREE.Vector3();
function findPunchHumanRoot(object){
 let node=object;
 while(node&&node!==scene){
  if(node===walkCharacter||node===player)return null;
  const data=node.userData||{};
  const label=(node.name||'').toLowerCase();
  if(data.isPunchTarget===true||data.isHumanTarget===true||data.characterType==='human'||data.kind==='pedestrian'||/pedestrian|npc[-_ ]?human|human[-_ ]?target|person[-_ ]?target/.test(label))return node;
  node=node.parent;
 }
 return null;
}
function triggerPunch(){
 if(!onFoot||interiorState.mode||walkPosture!=='standing'||punchCooldown>0)return;
 punchTimer=.64;punchCooldown=.82;punchHitResolved=false;
 punchLungeRemaining=punchAimTarget&&punchTargetDistance>2&&punchTargetDistance<=5?Math.min(3,Math.max(0,punchTargetDistance-1.65)):0;
 punchLungeTime=.26;
 if(punchLungeRemaining>0&&punchAimTarget){
  punchLungeDirection.set(punchAimTarget.point.x-walkCharacter.position.x,0,punchAimTarget.point.z-walkCharacter.position.z);
  if(punchLungeDirection.lengthSq()>.0001)punchLungeDirection.normalize();else punchLungeRemaining=0;
 }
 walkPunchButton.classList.add('is-pressed');
}

const walkJoystick=walkControls.querySelector('#walk-joystick'),walkKnob=walkJoystick.querySelector('.joystick-knob');
const walkStick={x:0,y:0,pointer:null};
let walkSpeedMode=0;
let walkAutoRun=false;
function setWalkSpeedMode(mode){
 walkAutoRun=mode===3;
 walkSpeedMode=walkAutoRun?3:0;
 walkRunButton.textContent=walkAutoRun?'RUNNING':'RUN';
 walkRunButton.classList.toggle('is-running',walkAutoRun);
 walkRunButton.dataset.mode=walkAutoRun?'sprint':'walk';
 walkRunButton.setAttribute('aria-pressed',String(walkAutoRun));
}
function resetWalkStick(){walkStick.x=0;walkStick.y=0;walkStick.pointer=null;walkKnob.style.transform='translate(-50%,-50%)'}
walkJoystick.addEventListener('pointerdown',e=>{if(walkStick.pointer!==null)return;e.preventDefault();walkStick.pointer=e.pointerId;walkJoystick.setPointerCapture(e.pointerId);moveWalkStick(e)});
walkJoystick.addEventListener('pointermove',e=>{if(e.pointerId===walkStick.pointer)moveWalkStick(e)});
function moveWalkStick(e){const r=walkJoystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,limit=r.width*.34,len=Math.hypot(dx,dy),scale=len>limit?limit/len:1;walkStick.x=THREE.MathUtils.clamp(dx*scale/limit,-1,1);walkStick.y=THREE.MathUtils.clamp(dy*scale/limit,-1,1);walkKnob.style.transform='translate(calc(-50% + '+(dx*scale)+'px),calc(-50% + '+(dy*scale)+'px))'}
for(const event of ['pointerup','pointercancel','lostpointercapture'])walkJoystick.addEventListener(event,e=>{if(e.pointerId===walkStick.pointer)resetWalkStick()});
const walkRunButton=walkControls.querySelector('#walk-run');setWalkSpeedMode(0);walkRunButton.addEventListener('pointerdown',e=>{if(walkRunButton.dataset.pointer!==undefined)return;e.preventDefault();e.stopPropagation();walkRunButton.dataset.pointer=String(e.pointerId);if(walkPosture==='standing')setWalkSpeedMode(walkAutoRun?0:3);walkRunButton.setPointerCapture(e.pointerId)});for(const event of ['pointerup','pointercancel','lostpointercapture'])walkRunButton.addEventListener(event,e=>{if(walkRunButton.dataset.pointer===String(e.pointerId))delete walkRunButton.dataset.pointer});
const walkPunchButton=walkControls.querySelector('#walk-punch');
walkPunchButton.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();triggerPunch();});
walkPunchButton.addEventListener('pointerup',()=>walkPunchButton.classList.remove('is-pressed'));
walkPunchButton.addEventListener('pointercancel',()=>walkPunchButton.classList.remove('is-pressed'));
const walkJumpButton=walkControls.querySelector('#walk-jump');let jumpPointer=null,walkJumpRequested=false;walkJumpButton.addEventListener('pointerdown',e=>{if(jumpPointer!==null)return;e.preventDefault();walkJumpRequested=true;jumpPointer=e.pointerId;walkJumpButton.setPointerCapture(e.pointerId)});for(const event of ['pointerup','pointercancel','lostpointercapture'])walkJumpButton.addEventListener(event,e=>{if(jumpPointer===e.pointerId)jumpPointer=null});
 let walkPosture='standing';const crouchButton=walkControls.querySelector('#walk-crouch'),proneButton=walkControls.querySelector('#walk-prone');
 const postureClearanceRay=new THREE.Raycaster(),postureRayOrigin=new THREE.Vector3(),postureRayUp=new THREE.Vector3(0,1,0);
 function canStandFromPosture(){const currentCapsule=capsuleForPosture(walkPosture),standingCapsule=capsuleForPosture('standing');postureRayOrigin.copy(walkCharacter.position).add(new THREE.Vector3(0,currentCapsule.height*.5,0));postureClearanceRay.set(postureRayOrigin,postureRayUp);postureClearanceRay.far=Math.max(.05,standingCapsule.height-currentCapsule.height+.08);return !postureClearanceRay.intersectObjects(scene.children,true).some(hit=>{let node=hit.object;while(node){if(node===walkCharacter)return false;node=node.parent;}return hit.distance<postureClearanceRay.far-.04;});}
 function setWalkPosture(next){const previousPosture=walkPosture,target=walkPosture===next?'standing':next;if(target==='standing'&&walkPosture!=='standing'&&!canStandFromPosture())return;walkPosture=target;if(target==='standing'&&previousPosture!=='standing')humanStateMachine.transition('getting-up');if(walkPosture!=='standing')setWalkSpeedMode(0);crouchButton.classList.toggle('is-active',walkPosture==='crouching');proneButton.classList.toggle('is-active',walkPosture==='prone');crouchButton.setAttribute('aria-pressed',String(walkPosture==='crouching'));proneButton.setAttribute('aria-pressed',String(walkPosture==='prone'));crouchButton.textContent=walkPosture==='crouching'?'STAND':'CROUCH';proneButton.textContent=walkPosture==='prone'?'GET UP':'PRONE';if(walkCharacter?.userData){walkCharacter.userData.walkPosture=walkPosture;}}
 for(const [button,state] of [[crouchButton,'crouching'],[proneButton,'prone']]){button.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();setWalkPosture(state)});}
function buildEntranceMarkers(points){
 const group=new THREE.Group();group.name='Walkable building entrance markers';
 const pillarMat=mat(0xd8d0bd,.05,.8),signMat=mat(0x176b79,.1,.55),glowMat=new THREE.MeshBasicMaterial({color:0x62edff});
 const candidates=points.filter(p=>['shop','medical','transport','fuel','landmark','leisure'].includes(p.kind)).slice(0,42);
 for(const point of candidates){
  const x=point.x+12,z=point.z+12;
  const left=new THREE.Mesh(new THREE.BoxGeometry(.22,2.5,.25),pillarMat);left.position.set(x-1.25,1.25,z+5.7);group.add(left);
  const right=left.clone();right.position.x=x+1.25;group.add(right);
  const lintel=new THREE.Mesh(new THREE.BoxGeometry(2.75,.25,.3),signMat);lintel.position.set(x,2.55,z+5.7);group.add(lintel);
  const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.28,0),glowMat);marker.position.set(x,3.05,z+5.7);group.add(marker);
 }
 scene.add(group);
}
function makeInterior(point){
 const group=new THREE.Group();group.name='Walkable interior • '+point.name;
 const floorMat=mat(0x77736a,0,.92),wallMat=mat(0xd8d0bd,0,.95),trimMat=mat(0x6a4934,.05,.8),woodMat=mat(0x805638,.05,.75),glassMat2=new THREE.MeshStandardMaterial({color:0x7db4c8,roughness:.25,metalness:.12});
 function part(geo,material,x,y,z){const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh}
 part(new THREE.BoxGeometry(12,.25,12),floorMat,0,-.15,0);
 part(new THREE.BoxGeometry(12,4,.25),wallMat,0,1.85,-6);
 part(new THREE.BoxGeometry(.25,4,12),wallMat,-6,1.85,0);
 part(new THREE.BoxGeometry(.25,4,12),wallMat,6,1.85,0);
 // Split rear wall leaves a proper walk-through doorway on the south side.
 part(new THREE.BoxGeometry(4.1,4,.25),wallMat,-3.95,1.85,6);
 part(new THREE.BoxGeometry(4.1,4,.25),wallMat,3.95,1.85,6);
 part(new THREE.BoxGeometry(3.8,.55,.3),trimMat,0,3.58,6);
 part(new THREE.BoxGeometry(12,.25,12),wallMat,0,3.9,0);
 for(const x of [-4,4]){part(new THREE.BoxGeometry(1.45,1.25,.12),glassMat2,x,2.1,-5.82);part(new THREE.BoxGeometry(1.55,.12,.18),trimMat,x,2.1,-5.72)}
 // Named Damoh landmarks get their own interior layout; other buildings use category layouts.
 const kind=point.kind,name=String(point.name||'').toLowerCase();
 if(kind==='house'||point.interiorStyle==='showcase'){
  // Showcase home interior: connected living room, bedroom, kitchen and bathroom.
  // Keep a clear central walking route from the entrance to every room.
  const wallPaint=mat(0xe5ddce,0,.94),wood=mat(0x79553b,.02,.82),oak=mat(0xa47a50,.02,.76);
  const fabric=mat(0x49636b,0,.96),cushion=mat(0xb9a58c,0,.98),white=mat(0xece8dd,0,.9);
  const tileFloor=mat(0xbab7ad,0,.92),steel=mat(0x69777a,.55,.42),black=mat(0x20282a,.12,.5);
  const greenPlant=mat(0x426c43,0,.98),brass=mat(0xb08a4d,.72,.3),red=mat(0x8c5145,0,.94);
  // Interior floor zones and skirting.
  part(new THREE.BoxGeometry(11.7,.035,11.7),tileFloor,0,-.005,0);
  for(const [x,z,w,d] of [[0,-5.82,11.8,.12],[-5.82,0,.12,11.8],[5.82,0,.12,11.8],[0,5.82,11.8,.12]]){
   part(new THREE.BoxGeometry(w,.16,d),wood,x,.08,z);
  }
  // Room dividers with generous door openings.
  part(new THREE.BoxGeometry(.14,2.9,4.25),wallPaint,-.45,1.45,-3.65);
  part(new THREE.BoxGeometry(.14,2.9,3.6),wallPaint,-.45,1.45,3.95);
  part(new THREE.BoxGeometry(4.15,2.9,.14),wallPaint,3.65,1.45,.35);
  part(new THREE.BoxGeometry(1.35,2.9,.14),wallPaint,4.95,1.45,-3.2);
  part(new THREE.BoxGeometry(1.4,2.9,.14),wallPaint,4.9,1.45,3.2);
  // Living room: rug, sectional sofa, cushions, coffee table and media console.
  part(new THREE.BoxGeometry(4.8,.035,3.4),mat(0x9c8a73),-3.05,.035,1.7);
  part(new THREE.BoxGeometry(3.35,.48,.92),fabric,-3.45,.48,2.55);
  part(new THREE.BoxGeometry(.88,1.05,.92),fabric,-5.0,.68,2.15);
  part(new THREE.BoxGeometry(.88,1.05,.92),fabric,-1.9,.68,2.15);
  for(const x of [-4.45,-3.35,-2.25])part(new THREE.BoxGeometry(.72,.18,.62),cushion,x,.82,2.42);
  part(new THREE.BoxGeometry(1.8,.16,.9),oak,-3.35,.52,.55);
  for(const x of [-4.05,-2.65])for(const z of [.25,.85])part(new THREE.BoxGeometry(.08,.48,.08),wood,x,.25,z);
  part(new THREE.BoxGeometry(2.3,.52,.42),wood,-3.2,.38,-4.65);
  part(new THREE.BoxGeometry(1.55,.95,.08),black,-3.2,1.35,-4.85);
  // Bedroom: bed frame, mattress, pillows, bedside tables and wardrobe.
  part(new THREE.BoxGeometry(2.55,.42,3.1),wood,3.05,.34,-3.45);
  part(new THREE.BoxGeometry(2.42,.22,2.92),white,3.05,.66,-3.45);
  part(new THREE.BoxGeometry(2.46,.9,.16),red,3.05,.86,-4.98);
  for(const x of [2.42,3.62])part(new THREE.BoxGeometry(.82,.16,.42),white,x,.83,-4.55);
  for(const x of [1.65,4.45]){part(new THREE.BoxGeometry(.72,.58,.65),oak,x,.3,-4.35);part(new THREE.CylinderGeometry(.045,.045,.32,8),brass,x,.76,-4.35);}
  part(new THREE.BoxGeometry(1.15,2.1,.72),wood,5.0,1.05,-1.25);
  for(const y of [.45,1.05,1.65])part(new THREE.BoxGeometry(1.18,.045,.75),brass,5.0,y,-1.25);
  // Kitchen: base cabinets, countertop, sink, faucet, fridge and cooking range.
  for(const z of [-1.7,-.55,.6]){part(new THREE.BoxGeometry(2.65,.88,.78),wood,3.25,.48,z);part(new THREE.BoxGeometry(2.72,.12,.84),white,3.25,.98,z);part(new THREE.BoxGeometry(.035,.55,.035),brass,2.7,.48,z);}
  part(new THREE.BoxGeometry(.92,1.95,.82),white,5.0,1.0,2.1);
  part(new THREE.BoxGeometry(.98,.08,.88),steel,5.0,2.0,2.1);
  part(new THREE.BoxGeometry(.78,.08,.62),steel,3.1,1.08,-1.7);
  part(new THREE.TorusGeometry(.18,.025,8,18),steel,3.1,1.15,-1.7);
  part(new THREE.BoxGeometry(.42,.07,.42),black,4.15,1.08,-.55);
  for(const x of [4.02,4.28])part(new THREE.CylinderGeometry(.07,.07,.035,12),steel,x,1.14,-.55);
  // Dining table and four chairs.
  part(new THREE.BoxGeometry(1.8,.14,1.25),oak,1.05,.92,2.95);
  for(const x of [.35,1.75])for(const z of [2.48,3.42]){part(new THREE.BoxGeometry(.12,.82,.12),wood,x,.42,z);part(new THREE.BoxGeometry(.62,.12,.62),wood,x,.85,z);}
  // Bathroom fittings: tiled floor, shower tray, glass screen, basin and toilet.
  part(new THREE.BoxGeometry(1.65,.05,2.1),white,4.8,.08,4.55);
  part(new THREE.BoxGeometry(.9,1.95,.06),glassMat2,4.0,1.0,4.55);
  part(new THREE.BoxGeometry(.72,.28,.62),white,5.0,.32,3.25);
  part(new THREE.BoxGeometry(.78,.12,.7),white,5.0,.54,3.25);
  part(new THREE.CylinderGeometry(.3,.34,.36,16),white,5.0,.82,4.8);
  part(new THREE.BoxGeometry(.62,.08,.48),white,5.0,1.0,4.8);
  part(new THREE.BoxGeometry(.68,.9,.55),oak,3.55,.45,4.75);
  part(new THREE.BoxGeometry(.72,.12,.6),white,3.55,.94,4.75);
  // Ceiling fan, wall clock, framed picture, indoor plants and warm ceiling lamps.
  const fanHub=part(new THREE.CylinderGeometry(.12,.12,.12,12),steel,0,3.45,0);
  for(let i=0;i<4;i++){const a=i*Math.PI/2,blade=part(new THREE.BoxGeometry(1.25,.045,.2),white,Math.cos(a)*.68,3.42,Math.sin(a)*.68);blade.rotation.y=a;}
  part(new THREE.CircleGeometry(.34,24),white,-5.55,2.25,-2.1);
  part(new THREE.TorusGeometry(.36,.045,8,24),brass,-5.55,2.25,-2.1);
  for(const [x,z] of [[-5,-4.5],[-5,4.5],[5,-5.2],[1.8,4.9]]){
   part(new THREE.CylinderGeometry(.22,.28,.42,10),red,x,.21,z);
   const leaves=part(new THREE.SphereGeometry(.38,9,7),greenPlant,x,.67,z);leaves.scale.set(.8,1.4,.8);
  }
  part(new THREE.BoxGeometry(1.3,.06,.08),brass,-3.2,2.45,-5.72);
  // Visible switchboard and door trims give the rooms a lived-in finish.
  part(new THREE.BoxGeometry(.24,.32,.045),white,-.6,1.45,5.72);
  part(new THREE.BoxGeometry(1.35,.12,.16),wood,0,3.55,5.72);
 }else if(name.includes('ghanta')||name.includes('clock tower')){
  part(new THREE.CylinderGeometry(1.05,1.15,2.7,12),trimMat,0,1.35,0);
  part(new THREE.CylinderGeometry(.82,.82,.12,24),mat(0xd6c5a4),0,2.75,0);
  for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.sin(a)*4.55,z=Math.cos(a)*4.55;part(new THREE.BoxGeometry(1.25,1.45,.16),glassMat2,x,2.05,z);part(new THREE.BoxGeometry(1.45,.12,.2),trimMat,x,2.82,z);}
  for(let i=0;i<7;i++){const step=part(new THREE.BoxGeometry(1.35,.18,.72),woodMat,-4.25+i*.42,.2+i*.28,3.65-i*.42);step.rotation.y=-.55;}
  part(new THREE.BoxGeometry(3.5,.35,1.1),woodMat,0,.25,-4.25);
 }else if(name.includes('railway')||name.includes('station')||name.includes('bus stand')||name.includes('bus terminal')){
  part(new THREE.BoxGeometry(4.4,1.05,.9),woodMat,0,.55,-4.35);part(new THREE.BoxGeometry(4.5,.12,1),mat(0xe6dfcf),0,1.12,-4.35);part(new THREE.BoxGeometry(1.4,.65,.12),mat(0x176b79),0,2.35,-5.72);
  for(const x of [-3.8,3.8])for(const z of [-2.6,.2,3])part(new THREE.BoxGeometry(2.1,.18,.72),woodMat,x,.62,z);
  for(const x of [-2.4,2.4]){part(new THREE.CylinderGeometry(.055,.055,1.1,8),trimMat,x,.55,-1.7);part(new THREE.CylinderGeometry(.055,.055,1.1,8),trimMat,x,.55,1.7);part(new THREE.BoxGeometry(.08,.08,3.4),trimMat,x,1.02,0);}
 }else if(name.includes('mandir')||name.includes('temple')||name.includes('jatashankar')){
  part(new THREE.BoxGeometry(3.2,.55,2.5),stone,0,.28,-3.6);part(new THREE.BoxGeometry(2.1,1.65,1.45),mat(0xc8a66d),0,1.35,-4.05);part(new THREE.ConeGeometry(.95,1.05,8),roof,0,2.7,-4.05);
  for(const x of [-4.4,-2.2,2.2,4.4]){part(new THREE.CylinderGeometry(.18,.22,3.25,10),stone,x,1.62,-2.1);part(new THREE.CylinderGeometry(.28,.28,.18,10),roof,x,3.3,-2.1);}
  for(const x of [-3.8,3.8])part(new THREE.BoxGeometry(.5,.9,.5),woodMat,x,.45,1.8);
 }else if(name.includes('bela taal')||name.includes('nehru park')||name.includes('dayal park')||name.includes('joggers')||name.includes('nal damyanti')){
  part(new THREE.BoxGeometry(5,.22,3.2),stone,0,.12,-1.8);
  for(const x of [-2.1,2.1]){part(new THREE.CylinderGeometry(.12,.18,2.8,8),trimMat,x,1.5,-1.8);part(new THREE.BoxGeometry(1.2,.16,1.2),roof,x,2.95,-1.8);}
  for(const x of [-4,0,4]){part(new THREE.BoxGeometry(2.2,.18,.62),woodMat,x,.55,3.1);part(new THREE.BoxGeometry(2.25,.7,.12),woodMat,x,.95,3.35);}
  for(const x of [-4.5,4.5]){part(new THREE.CylinderGeometry(.12,.2,1.5,7),trimMat,x,.75,-4);part(new THREE.SphereGeometry(.85,9,7),grass,x,1.75,-4);}
 }else if(kind==='medical'){
  part(new THREE.BoxGeometry(4.8,1.05,1.1),woodMat,0,.55,-3.8);part(new THREE.BoxGeometry(1.8,.22,.65),mat(0xf2f2ed),0,1.18,-3.8);
  for(const x of [-3.8,3.8]){part(new THREE.BoxGeometry(1.1,.8,2.1),mat(0x9bb7c0),x,.4,1.4);part(new THREE.BoxGeometry(1.1,.12,2.1),mat(0xe9eceb),x,.86,1.4);}
  part(new THREE.BoxGeometry(.35,1.7,.18),mat(0xf4f4f0),0,2.35,-5.7);part(new THREE.BoxGeometry(1.35,.35,.18),mat(0xf4f4f0),0,2.35,-5.7);
 }else if(kind==='shop'||kind==='fuel'){
  for(const x of [-4.2,4.2])for(const z of [-2.8,0,2.8]){part(new THREE.BoxGeometry(1.15,2.25,.75),woodMat,x,1.12,z);for(let y=.55;y<2.2;y+=.55)part(new THREE.BoxGeometry(1.2,.07,.82),trimMat,x,y,z);}
  part(new THREE.BoxGeometry(4.8,1.05,1.15),woodMat,0,.55,-4.2);part(new THREE.BoxGeometry(5,.12,1.25),mat(0xc9b28b),0,1.12,-4.2);
 }else if(kind==='transport'){
  for(const x of [-3.7,0,3.7]){part(new THREE.BoxGeometry(2.5,.18,1),woodMat,x,.65,-2.7);for(const z of [-3.1,-2.3])part(new THREE.BoxGeometry(.12,1.3,.12),trimMat,x,.65,z);}
  part(new THREE.BoxGeometry(5,.8,.22),mat(0x176b79),0,2.55,-5.65);
 }else{
  part(new THREE.BoxGeometry(3.8,.35,2.2),woodMat,0,.35,-2.4);part(new THREE.BoxGeometry(1.2,1.5,1.2),mat(0xc7b38b),-3,.75,1.6);part(new THREE.BoxGeometry(1.2,1.5,1.2),mat(0xc7b38b),3,.75,1.6);
  for(const x of [-2,2]){part(new THREE.CylinderGeometry(.08,.08,2.5,8),trimMat,x,1.25,-4.5);part(new THREE.SphereGeometry(.35,10,8),mat(0xe7c56c),x,2.7,-4.5);}
 }
 const signMat=mat(0x176b79,.05,.6);
 part(new THREE.BoxGeometry(5,.7,.15),signMat,0,3.05,-5.7);
 // Soft ceiling lights make the interior legible on mid-range phones.
 for(const x of [-3.5,0,3.5]){const light=new THREE.PointLight(0xffe8c4,1.25,10);light.position.set(x,3.35,0);group.add(light);part(new THREE.BoxGeometry(1.3,.06,.35),mat(0xfff0ce),x,3.55,0)}
 group.position.set(point.x+12,0,point.z+12);scene.add(group);return group;
}
function enterInterior(){
 const point=interiorState.nearest;if(!point)return;
 interiorState.point=point;interiorState.group=makeInterior(point);interiorState.mode=true;
 interiorState.walkX=0;interiorState.walkZ=1.6;speed=0;lateralVelocity=0;yawRate=0;
 player.visible=false;if(onFoot)walkCharacter.visible=false;vehicleAction.hidden=true;walkHint.hidden=true;interiorPrompt.hidden=true;interiorExit.hidden=false;walkControls.classList.add('active');
 const entrance=interiorState.group.position;
 if(onFoot)walkCameraYaw=walkHeading;else cameraYaw=0;
 cameraPitch=.48;document.body.classList.add('in-interior');
 walkHint.hidden=false;walkHint.textContent='INTERIOR • MOVE AND LOOK';setWalkSpeedMode(0);
 destinationStatus&&(destinationStatus.textContent='INSIDE • '+point.name);
 lookHint.textContent='WALK • DRAG TO LOOK';
}
function exitInterior(){
 if(interiorState.group){scene.remove(interiorState.group);interiorState.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}})}
 interiorState.group=null;interiorState.mode=false;interiorState.point=null;interiorState.nearest=null;
 document.body.classList.remove('in-interior');
 player.visible=true;walkCharacter.visible=onFoot;interiorExit.hidden=true;walkHint.hidden=!onFoot;if(onFoot)walkControls.classList.add('active');else walkControls.classList.remove('active');syncModeUI();
 interiorPrompt.hidden=true;lookHint.textContent='DRAG SCREEN TO LOOK AROUND';
 if(destinationStatus)destinationStatus.textContent='BACK ON DAMOH STREET';
}
let nearbyHouse=null,nearbyHouseWindow=null;
const houseWindowWorld=new THREE.Vector3();
function interactWithNearestBuilding(){
 if(!nearbyHouse)return;
 if(nearbyHouseWindow&&nearbyHouseWindow.distance<2.8){
  const pivot=nearbyHouseWindow.pivot,open=!pivot.userData.open;
  pivot.userData.open=open;pivot.rotation.y=open?(pivot.userData.openRotation||-.95):0;
  $('toast').textContent=open?'WINDOW OPEN':'WINDOW CLOSED';
 }else{
  nearbyHouse.open=true;
  if(nearbyHouse.door){nearbyHouse.door.userData.open=true;nearbyHouse.door.rotation.y=-1.18;}
  for(const leaf of nearbyHouse.gateLeaves||[])leaf.rotation.y=leaf.userData.swing||0;
  interiorState.nearest={id:nearbyHouse.id,name:nearbyHouse.name,kind:'house',interiorStyle:nearbyHouse.interiorStyle||'showcase',x:nearbyHouse.centerX??nearbyHouse.x,z:nearbyHouse.centerZ??nearbyHouse.z};
  enterInterior();return;
 }
 $('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
}
interiorPrompt.addEventListener('click',interactWithNearestBuilding);interiorExit.addEventListener('click',exitInterior);
function updateInterior(dt){
 const autoRun=walkAutoRun&&walkPosture==='standing';
 const forward=autoRun?1:THREE.MathUtils.clamp((keys.ArrowUp||keys.w?1:0)-(keys.ArrowDown||keys.s?1:0)-walkStick.y,-1,1);
 const side=autoRun?0:THREE.MathUtils.clamp((keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0)+walkStick.x,-1,1);
 const inputLength=Math.hypot(forward,side),magnitude=THREE.MathUtils.clamp(inputLength,0,1);
 const f=inputLength>1?forward/inputLength:forward,s=inputLength>1?side/inputLength:side;
 const mode=autoRun||keys.Shift?3:walkSpeedMode,moveSpeed=mode===3?6.8:mode===2?5.35:mode===1?3.65:2.05;
 const viewYaw=onFoot?walkCameraYaw:cameraYaw,move=moveSpeed*magnitude*dt;
 interiorState.walkX=THREE.MathUtils.clamp(interiorState.walkX+(Math.sin(viewYaw)*f+Math.cos(viewYaw)*s)*move,-4.75,4.75);
 interiorState.walkZ=THREE.MathUtils.clamp(interiorState.walkZ+(-Math.cos(viewYaw)*f+Math.sin(viewYaw)*s)*move,-4.75,4.75);
 const base=interiorState.group.position;
 interiorCameraPosition.set(base.x+interiorState.walkX,1.65,base.z+interiorState.walkZ);
 camera.position.lerp(interiorCameraPosition,1-Math.exp(-10*dt));
 camera.lookAt(base.x+interiorState.walkX+Math.sin(viewYaw)*8,1.55,base.z+interiorState.walkZ-Math.cos(viewYaw)*8);
 renderer.render(scene,camera);requestAnimationFrame(loop);
}

// Creta-specific cabin: layered dashboard, instrument binnacle, center display,
// vents, mirror housings and a steering wheel that follows the front-wheel input.
const cockpit=new THREE.Group();player.add(cockpit);
const dashMat=mat(0x18232b,.22,.48),softMat=mat(0x303b43,.12,.62),silverMat=mat(0xaeb9bd,.72,.3),cabinDark=mat(0x111820,.18,.42),mirrorGlass=new THREE.MeshStandardMaterial({color:0x263d4b,metalness:.25,roughness:.18});
const screenMat=new THREE.MeshStandardMaterial({color:0x071b27,emissive:0x06384a,emissiveIntensity:.9,metalness:.15,roughness:.22});
function cabinPart(geo,material,x,y,z,rx=0,ry=0,rz=0){
 const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);cockpit.add(m);return m;
}
cabinPart(new THREE.BoxGeometry(1.78,.22,.52),dashMat,0,1.05,-1.02);
cabinPart(new THREE.BoxGeometry(1.76,.08,.12),softMat,0,1.19,-.83);
cabinPart(new THREE.BoxGeometry(.62,.36,.055),screenMat,.34,1.25,-1.19,-.12);
cabinPart(new THREE.BoxGeometry(.68,.045,.035),silverMat,.34,1.04,-1.18);
for(const x of [-.12,.79]){
 cabinPart(new THREE.BoxGeometry(.22,.08,.045),softMat,x,1.18,-1.2);
 for(let n=0;n<3;n++)cabinPart(new THREE.BoxGeometry(.012,.055,.012),silverMat,x-.06+n*.06,1.18,-1.225);
}
const cluster=cabinPart(new THREE.BoxGeometry(.58,.24,.12),dashMat,-.48,1.28,-.94);
const clusterFace=cabinPart(new THREE.BoxGeometry(.49,.15,.025),screenMat,-.48,1.29,-1.015);
const needlePivot=new THREE.Group();needlePivot.position.set(-.48,1.29,-1.035);cockpit.add(needlePivot);
const needle=new THREE.Mesh(new THREE.BoxGeometry(.012,.105,.012),mat(0xff634f,.2,.3));needle.position.y=.045;needlePivot.add(needle);
const steeringAssembly=new THREE.Group();steeringAssembly.position.set(-.48,1.25,-.72);cockpit.add(steeringAssembly);
const steeringWheel=new THREE.Mesh(new THREE.TorusGeometry(.29,.045,10,32),mat(0x10161b,.2,.42));steeringAssembly.add(steeringWheel);
const wheelHub=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.09,18),silverMat);wheelHub.rotation.x=Math.PI/2;steeringAssembly.add(wheelHub);
for(let n=0;n<3;n++){
 const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,.24,.035),mat(0x252d33,.25,.4));
 spoke.position.y=n===0?.12:-.08;spoke.rotation.z=n===0?0:(n===1?-.95:.95);steeringAssembly.add(spoke);
}
cabinPart(new THREE.BoxGeometry(.3,.08,.16),softMat,-.48,1.06,-.73);
cabinPart(new THREE.BoxGeometry(.18,.055,.1),silverMat,-.48,1.055,-.82);
// Rear-view mirror and both side mirrors are positioned within the Creta cabin.
cabinPart(new THREE.BoxGeometry(.34,.1,.12),cabinDark,0,1.91,-.91);
cabinPart(new THREE.BoxGeometry(.3,.07,.025),mirrorGlass,0,1.91,-.98);
for(const x of [-.86,.86]){
 cabinPart(new THREE.BoxGeometry(.28,.11,.18),cabinDark,x,1.67,-.76);
 cabinPart(new THREE.BoxGeometry(.22,.075,.025),mirrorGlass,x,1.67,-.86);
}
let cameraMode='chase';
const cameraModeButton=document.createElement('button');cameraModeButton.id='camera-mode-toggle';cameraModeButton.type='button';cameraModeButton.textContent='DRIVER VIEW';cameraModeButton.setAttribute('aria-label','Switch camera view');document.body.appendChild(cameraModeButton);
let headlightsOn=false;
const lightButton=document.createElement('button');lightButton.id='headlight-toggle';lightButton.type='button';lightButton.textContent='HEADLIGHTS OFF';lightButton.setAttribute('aria-label','Toggle headlights');document.body.appendChild(lightButton);
function setHeadlights(on){headlightsOn=on;(player.userData.headBeams||[]).forEach(light=>{light.intensity=on?3.2:0});lightButton.textContent=on?'HEADLIGHTS ON':'HEADLIGHTS OFF';}
lightButton.addEventListener('click',()=>setHeadlights(!headlightsOn));
let nightMode=false;
const timeButton=document.createElement('button');timeButton.id='time-mode-toggle';timeButton.type='button';timeButton.textContent='NIGHT MODE OFF';timeButton.setAttribute('aria-label','Toggle day and night lighting');document.body.appendChild(timeButton);
function setNightMode(on){
 nightMode=on;
 const sky=on?0x172638:0x9fc9e4;
 scene.background.setHex(sky);scene.fog.color.setHex(sky);
 hemiLight.intensity=on?.82:2.1;hemiLight.color.setHex(on?0x7895bd:0xd9efff);hemiLight.groundColor.setHex(on?0x242b35:0x59614b);
 sun.intensity=on?.18:2.7;sun.color.setHex(on?0x9bb9e8:0xfff0d6);
 setHeadlights(on);
 scene.traverse(object=>{if(object.isPointLight&&object.userData.nightStreetLight)object.intensity=on?1.35:0});
 timeButton.textContent=on?'DAY MODE':'NIGHT MODE';
}
timeButton.addEventListener('click',()=>setNightMode(!nightMode));
const pauseButton=document.createElement('button');pauseButton.id='pause-toggle';pauseButton.type='button';pauseButton.textContent='PAUSE';pauseButton.setAttribute('aria-label','Pause or resume driving');document.body.appendChild(pauseButton);
const recoverButton=document.createElement('button');recoverButton.id='recover-car';recoverButton.type='button';recoverButton.textContent='RESET CAR';recoverButton.setAttribute('aria-label','Recover car to starting point');document.body.appendChild(recoverButton);
pauseButton.addEventListener('click',()=>{if(!started){start();return}started=false;pauseButton.textContent='RESUME';clearAllInputs();if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});});
recoverButton.addEventListener('click',()=>{speed=0;heading=0;lateralVelocity=0;yawRate=0;steeringAngle=0;bodyRoll=0;bodyPitch=0;suspensionCompression.fill(0);suspensionVelocity.fill(0);for(const key of Object.keys(keys))keys[key]=false;player.position.set(busStand.spawn.x,0,busStand.spawn.z);heading=busStand.spawn.heading??Math.PI;player.rotation.set(0,-heading,0);cameraYaw=0;cameraPitch=.48;distance=0;currentGear=1;engineRPM=850;gearShiftTimer=0;});
cameraModeButton.addEventListener('click',()=>{if(player!==heroVehicle){cameraMode='chase';cameraModeButton.textContent='DRIVER VIEW';return}cameraMode=cameraMode==='chase'?'driver':'chase';cameraModeButton.textContent=cameraMode==='driver'?'CHASE VIEW':'DRIVER VIEW';cameraYaw=0;cameraPitch=.48;lookHint.textContent=cameraMode==='driver'?'DRIVER SEAT • DRAG TO LOOK':'DRAG SCREEN TO LOOK AROUND'});
const traffic=[];const trafficColors=[0xd94432,0xe6e0d2,0x30383f,0xb7a52f,0x288b65,0x8d70a8];
function spawnDamohTraffic(){
 if(traffic.length||!damohMapState.roadNetwork.length)return;
 const routes=damohMapState.roadNetwork.filter(route=>route.length>1);
 for(let i=0;i<22&&routes.length;i++){
  const route=damohMapState.usingFallbackNetwork&&i<5?routes[routes.length-1]:routes[Math.floor(Math.random()*routes.length)];
  const segment=damohMapState.usingFallbackNetwork&&i<5?Math.min(route.length-2,i):Math.floor(Math.random()*(route.length-1));
  const progress=damohMapState.usingFallbackNetwork&&i<5?.22+(i%3)*.18:Math.random();
  const a=route[segment],b=route[segment+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
  const direction=Math.random()<.5?1:-1;
  const offset=(direction>0?-1:1)*(Math.random()<.5?1.65:2.05);
  const car=makeCar(trafficColors[i%trafficColors.length]);
  car.position.set(a.x+dx*progress+(-dz/len)*offset,0,a.z+dz*progress+(dx/len)*offset);
  car.rotation.y=Math.atan2(-dx*direction,-dz*direction);
  scene.add(car);
  traffic.push({mesh:car,route,routeIndex:damohMapState.roadNetwork.indexOf(route),segment,progress,direction,offset,speed:7+Math.random()*9,currentSpeed:7+Math.random()*9,phase:Math.random()*6.28});
 }
}
function roadWidthForTraffic(){return 2.2}
const keys={};let steer=0,steeringAngle=0,speed=0,heading=busStand.spawn.heading??Math.PI,lateralVelocity=0,yawRate=0,started=false,clock=new THREE.Clock(),distance=0,collisions=0,bodyRoll=0,bodyPitch=0,suspensionPhase=0;
player.rotation.y=-heading;
// Four-corner Creta-inspired vehicle parameters. Estimates for gameplay tuning, not OEM calibration.
const vehiclePhysics={mass:1650,yawInertia:2850,wheelbase:2.8,frontAxle:1.18,rearAxle:1.62,track:2.08,cgHeight:.55,frontCorneringPerWheel:38000,rearCorneringPerWheel:41000,tyreMu:.92,drag:.42,rollingResistance:180,springRate:26000};
let vehicleMaxSpeed=48,vehicleAcceleration=8.8,vehicleBrake=9.2,vehicleReverse=8;
const suspensionCompression=[0,0,0,0],suspensionVelocity=[0,0,0,0],wheelNormalLoads=[0,0,0,0];
// Six-speed automatic drivetrain: approximate Creta-class SUV ratios, not OEM calibration.
const forwardGears=[3.60,2.09,1.48,1.00,.75,.62],reverseGearRatio=3.20,finalDrive=4.10,drivetrainEfficiency=.86,wheelRadius=.43;
let currentGear=1,engineRPM=850,gearShiftTimer=0;
const hudSpeed=$('speed'), hudGear=$('gear');
let onFoot=false,activeVehicleKind='creta',nearbyVehicle=null;
let vehicleTransition=false,vehicleState='DRIVING'; // ON_FOOT → ENTERING_VEHICLE → DRIVING → EXITING_VEHICLE
const parkedVehicles=[];
let walkCharacter=null,walkHeading=0;
const walkCameraRaycaster=new THREE.Raycaster(),walkCameraDirection=new THREE.Vector3();
const vehicleCameraRaycaster=new THREE.Raycaster(),vehicleCameraDirection=new THREE.Vector3();
const vehicleCollisionWorldPosition=new THREE.Vector3();
const walkCameraRig={targetHeight:1.22,shoulderOffset:.32,followDamping:12};
let walkCameraRaycastFrame=0,walkCameraSafeDistance=Infinity;
let vehicleCameraRaycastFrame=0,vehicleCameraSafeDistance=Infinity;
const vehicleAction=document.createElement('button');vehicleAction.id='vehicle-action';vehicleAction.type='button';vehicleAction.textContent='EXIT VEHICLE';vehicleAction.hidden=true;document.body.appendChild(vehicleAction);
const walkHint=document.createElement('div');walkHint.id='walk-hint';walkHint.textContent='WALK • FIND A VEHICLE';walkHint.hidden=true;document.body.appendChild(walkHint);
function syncModeUI(){
 const walking=onFoot;
 document.body.classList.toggle('on-foot',walking);
 walkControls.classList.toggle('active',walking);
 walkHint.hidden=!walking||interiorState.mode;
 vehicleAction.hidden=!started||interiorState.mode||(walking&&!nearbyVehicle);
 vehicleAction.textContent=walking?(nearbyVehicle?'ENTER • '+nearbyVehicle.name.toUpperCase():'ENTER VEHICLE'):'EXIT VEHICLE';
 cameraModeButton.hidden=walking;
 lightButton.hidden=walking;
 timeButton.hidden=walking;
 recoverButton.hidden=walking;
}
function makeWalkingCharacter(){
 const g=new THREE.Group(),fallback=new THREE.Group();
 const skin=mat(0xb87955,.08,.76),skinLight=mat(0xc98d68,.04,.72),shirt=mat(0x263f59,.12,.82),shirtLight=mat(0x385a78,.1,.78),pants=mat(0x202a36,.06,.9),pantsLight=mat(0x303c49,.08,.86),shoe=mat(0x171b20,.18,.72),sole=mat(0xb8b8b2,.08,.82),hair=mat(0x211b18,.02,.96),hairLight=mat(0x352a25,.02,.9),eye=mat(0x171311,.02,.45),white=mat(0xf1e8dc,.02,.55),belt=mat(0x171a20,.2,.6),metal=mat(0x9da8ad,.65,.35);
 g.name='Player • human pedestrian';fallback.name='Detailed procedural human fallback';g.add(fallback);
 const part=(geo,ma,x,y,z,parent=fallback)=>{const m=new THREE.Mesh(geo,ma);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
 const ell=(ma,x,y,z,sx,sy,sz,parent=fallback)=>{const m=part(new THREE.SphereGeometry(1,18,14),ma,x,y,z,parent);m.scale.set(sx,sy,sz);return m};
 const pelvis=new THREE.Group();pelvis.position.y=.94;fallback.add(pelvis);
 part(new THREE.CapsuleGeometry(.205,.19,5,12),pants,0,-.015,0,pelvis);
 part(new THREE.CylinderGeometry(.207,.207,.055,20),belt,0,.095,0,pelvis);
 part(new THREE.BoxGeometry(.075,.045,.018),metal,0,.095,-.211,pelvis);
 const torso=new THREE.Group();torso.position.set(0,.11,0);pelvis.add(torso);
 const chest=part(new THREE.CapsuleGeometry(.255,.47,7,16),shirt,0,.355,0,torso);chest.scale.set(1.02,1,.82);
 ell(shirtLight,0,.55,-.012,.235,.24,.205,torso);
 part(new THREE.CylinderGeometry(.092,.105,.12,14),shirtLight,0,.665,0,torso);
 part(new THREE.BoxGeometry(.035,.39,.012),shirtLight,0,.36,-.211,torso);
 for(const y of [.24,.38,.52])ell(metal,0,y,-.222,.012,.012,.008,torso);
 part(new THREE.BoxGeometry(.09,.07,.014),shirtLight,-.135,.53,-.203,torso);
 part(new THREE.CylinderGeometry(.075,.088,.15,14),skin,0,.72,0,torso);
 const headRig=new THREE.Group();headRig.position.set(0,.82,-.012);torso.add(headRig);
 ell(skin,0,.055,0,.174,.222,.157,headRig);ell(skinLight,0,-.035,-.012,.151,.115,.15,headRig);
 for(const side of [-1,1]){
  ell(skinLight,side*.176,.055,0,.037,.065,.045,headRig);ell(skin,side*.178,.055,-.006,.021,.043,.027,headRig);
  ell(white,side*.066,.095,-.143,.032,.023,.014,headRig);ell(eye,side*.066,.095,-.156,.012,.017,.008,headRig);
  const brow=part(new THREE.CapsuleGeometry(.012,.055,3,7),hair,side*.066,.139,-.145,headRig);brow.rotation.z=side*.12;
 }
 ell(skinLight,0,.045,-.166,.026,.043,.034,headRig);ell(skin,0,.018,-.187,.018,.022,.018,headRig);
 part(new THREE.CapsuleGeometry(.009,.045,3,6),mat(0x70433a,.04,.8),0,-.045,-.151,headRig);
 ell(hair,0,.176,.008,.181,.112,.164,headRig);ell(hairLight,0,.207,-.045,.15,.055,.112,headRig);
 for(const side of [-1,1])ell(hair,side*.153,.11,.025,.035,.105,.105,headRig);
 ell(hair,0,.055,.125,.145,.13,.045,headRig);
 const legs=[],arms=[];
 for(const side of [-1,1]){
  const hip=new THREE.Group();hip.position.set(side*.125,-.11,0);pelvis.add(hip);
  part(new THREE.CapsuleGeometry(.105,.34,6,12),pants,0,-.225,0,hip);
  ell(pantsLight,side*.014,-.18,-.092,.068,.16,.018,hip);
  const knee=new THREE.Group();knee.position.set(0,-.445,0);hip.add(knee);ell(pantsLight,0,.005,-.004,.085,.085,.087,knee);
  part(new THREE.CapsuleGeometry(.078,.34,6,12),pants,0,-.19,0,knee);
  const foot=new THREE.Group();foot.position.set(0,-.39,-.025);knee.add(foot);
  part(new THREE.BoxGeometry(.174,.045,.34),sole,0,-.055,-.09,foot);
  part(new THREE.BoxGeometry(.17,.105,.29),shoe,0,-.006,-.09,foot);
  part(new THREE.BoxGeometry(.12,.012,.15),metal,0,.05,-.12,foot);
  legs.push({hip,knee,foot});
  const shoulder=new THREE.Group();shoulder.position.set(side*.285,.58,0);torso.add(shoulder);
  ell(shirtLight,0,-.005,0,.112,.115,.115,shoulder);
  part(new THREE.CapsuleGeometry(.078,.29,6,12),shirt,0,-.205,0,shoulder);
  const elbow=new THREE.Group();elbow.position.set(0,-.39,0);shoulder.add(elbow);ell(skin,0,0,0,.071,.073,.072,elbow);
  part(new THREE.CapsuleGeometry(.061,.27,6,12),skin,0,-.16,0,elbow);
  const hand=new THREE.Group();hand.position.set(0,-.34,-.012);elbow.add(hand);ell(skinLight,0,-.015,-.008,.067,.083,.045,hand);
  for(let finger=0;finger<4;finger++){const f=part(new THREE.CapsuleGeometry(.012,.055,3,6),skin,(-.039+finger*.026),-.088,-.014,hand);f.rotation.z=(finger-1.5)*-.055;}
  const thumb=part(new THREE.CapsuleGeometry(.014,.045,3,6),skin,side*.071,-.035,-.006,hand);thumb.rotation.z=side*.65;
  arms.push({shoulder,elbow,hand});
 }
 for(const side of [-1,1]){const seam=part(new THREE.CapsuleGeometry(.008,.22,3,5),shirtLight,side*.19,.48,-.13,torso);seam.rotation.z=side*.2;}
 g.userData.walkRig={pelvis,torso,headRig,legs,arms};g.userData.walkFallback=fallback;g.userData.walkMixer=null;g.userData.walkActions={};g.userData.walkActiveAction=null;g.userData.walkAvatar=null;g.userData.walkPosture='standing';
 g.userData.walkVelocity=new THREE.Vector3();g.userData.walkVerticalVelocity=0;g.userData.walkGroundY=0;g.userData.walkJumping=false;g.userData.walkLandingTimer=0;g.userData.walkAnimationState='idle';
 return g;
}
walkCharacter=makeWalkingCharacter();walkCharacter.visible=false;scene.add(walkCharacter);
const proceduralHumanoid=createProceduralHumanoid(THREE);
walkCharacter.add(proceduralHumanoid);
walkCharacter.userData.walkProceduralHumanoid=proceduralHumanoid;
walkCharacter.userData.walkSlopeNormal=new THREE.Vector3(0,1,0);
walkCharacter.userData.walkGroundY=0;
function updatePunchFocus(dt=0){
 if(!onFoot||interiorState.mode||!started){punchFocusDot.classList.remove('visible','locked');punchAimTarget=null;punchTargetDistance=Infinity;return;}
 punchFocusDot.classList.add('visible');
 if((punchAimFrame++%2)===0){
  camera.updateMatrixWorld();
  punchRaycaster.setFromCamera(punchAimCenter,camera);
  punchRaycaster.far=8.5;
  punchAimTarget=null;punchAimHumanRoot=null;punchTargetDistance=Infinity;
  // Melee focus is restricted to explicitly identified human/NPC targets.
  // Ground, roads, buildings, vehicles and scenery can never lock the reticle.
  const hits=punchRaycaster.intersectObjects(scene.children,true);
  for(const hit of hits){
   const humanRoot=findPunchHumanRoot(hit.object);
   if(!humanRoot)continue;
   const distance=hit.point.distanceTo(walkCharacter.position);
   if(distance<=5){
    punchAimTarget=hit;punchAimHumanRoot=humanRoot;punchTargetDistance=distance;
    break;
   }
  }
 }
 const inRange=!!punchAimTarget&&punchTargetDistance<=5;
 punchFocusDot.classList.toggle('locked',inRange);
 punchFocusDot.classList.toggle('out-of-range',!inRange);
 if(punchTimer>0&&!punchHitResolved&&punchTimer<=.245){
  punchHitResolved=true;
  const impactDistance=punchAimTarget? punchAimTarget.point.distanceTo(walkCharacter.position):Infinity;
  const stillHuman=!!punchAimTarget&&!!punchAimHumanRoot&&!!findPunchHumanRoot(punchAimTarget.object);
  const hit=inRange&&stillHuman&&impactDistance<=2.35;
  $('toast').textContent=hit?'PUNCH HIT':inRange?'PUNCH MISS':'OUT OF RANGE';
  if(hit)punchFocusDot.classList.add('hit');
  $('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
  walkPunchButton.classList.remove('is-pressed');
  walkPunchButton.classList.add('hit-feedback');
  walkPunchButton.setAttribute('aria-label',hit?'Punch hit':'Punch missed');
 }
 if(punchTimer===0){walkPunchButton.classList.remove('hit-feedback');punchFocusDot.classList.remove('hit');walkPunchButton.setAttribute('aria-label','Punch with fist');}
}
walkCharacter.userData.walkFallback.visible=false;
// Release the superseded primitive fallback; the continuous weighted humanoid
// above is the self-contained offline character used by the player.
const retiredFallback=walkCharacter.userData.walkFallback;
if(retiredFallback){
 retiredFallback.traverse(object=>{
  if(!object.isMesh)return;
  object.geometry?.dispose();
  if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());
  else object.material?.dispose();
 });
 walkCharacter.remove(retiredFallback);
}
// The self-contained continuous weighted procedural humanoid is the primary
// player model. It loads offline and cannot silently swap to an unverified CDN asset.
function vehicleCandidates(){
 const out=[];
 for(const t of traffic){if(!t.driven)out.push({mesh:t.mesh,kind:'car',name:'City Car',trafficRef:t});}
 for(const v of drivableBuses){if(!v.driven)out.push({mesh:v.mesh,kind:'bus',name:v.moving?'Moving Bus':'Parked Bus',busRef:v});}
 for(const v of drivableAutos){if(!v.driven)out.push({mesh:v.mesh,kind:'auto',name:'Auto Rickshaw',vehicleRef:v});}
 for(const v of drivableBikes){if(!v.driven)out.push({mesh:v.mesh,kind:'bike',name:'Motorcycle',vehicleRef:v});}
 for(const v of parkedVehicles)out.push(v);
 return out;
}
function worldPosition(mesh){const p=new THREE.Vector3();mesh.getWorldPosition(p);return p;}
const nearestVehiclePosition=new THREE.Vector3(),walkCollisionVehiclePosition=new THREE.Vector3();
function nearestVehicleTo(x,z,maxDistance=7){
 let best=null,bestD=maxDistance;
 const consider=(mesh,kind,name,extra)=>{
  if(!mesh||!mesh.visible)return;
  mesh.getWorldPosition(nearestVehiclePosition);
  const d=Math.hypot(nearestVehiclePosition.x-x,nearestVehiclePosition.z-z);
  if(d<bestD){bestD=d;best={mesh,kind,name,distance:d,...extra};}
 };
 for(const t of traffic)if(!t.driven)consider(t.mesh,'car','City Car',{trafficRef:t});
 for(const v of drivableBuses)if(!v.driven)consider(v.mesh,'bus',v.moving?'Moving Bus':'Parked Bus',{busRef:v});
 for(const v of drivableAutos)if(!v.driven)consider(v.mesh,'auto','Auto Rickshaw',{vehicleRef:v});
 for(const v of drivableBikes)if(!v.driven)consider(v.mesh,'bike','Motorcycle',{vehicleRef:v});
 for(const v of parkedVehicles)consider(v.mesh,v.kind,v.name,{});
 return best;
}
function setVehicleProfile(kind){
 activeVehicleKind=kind;
 const profile=kind==='bus'?{mass:9000,yawInertia:18000,wheelbase:5.8,frontAxle:2.4,rearAxle:3.4,track:2.25,cgHeight:1.05,frontCorneringPerWheel:72000,rearCorneringPerWheel:76000,tyreMu:.68,drag:.9,rollingResistance:900,springRate:90000,maxSpeed:24,accel:3.25,brake:6.2,reverse:3.5}:kind==='auto'?{mass:720,yawInertia:820,wheelbase:2.05,frontAxle:.95,rearAxle:1.1,track:1.28,cgHeight:.78,frontCorneringPerWheel:15000,rearCorneringPerWheel:16000,tyreMu:.78,drag:.34,rollingResistance:85,springRate:15000,maxSpeed:18,accel:4.7,brake:7.2,reverse:4.5}:kind==='bike'?{mass:185,yawInertia:190,wheelbase:1.34,frontAxle:.67,rearAxle:.67,track:.72,cgHeight:.72,frontCorneringPerWheel:9500,rearCorneringPerWheel:10500,tyreMu:.9,drag:.28,rollingResistance:38,springRate:9500,maxSpeed:34,accel:5.8,brake:8,reverse:3.5}:{mass:1450,yawInertia:2500,wheelbase:2.65,frontAxle:1.12,rearAxle:1.53,track:1.82,cgHeight:.52,frontCorneringPerWheel:35000,rearCorneringPerWheel:37000,tyreMu:.88,drag:.4,rollingResistance:165,springRate:23500,maxSpeed:43,accel:34,brake:48,reverse:7};
 Object.assign(vehiclePhysics,profile);vehicleMaxSpeed=profile.maxSpeed;vehicleAcceleration=profile.accel;vehicleBrake=profile.brake;vehicleReverse=profile.reverse;
 if(kind==='creta'){Object.assign(vehiclePhysics,{mass:1650,yawInertia:2850,wheelbase:2.8,frontAxle:1.18,rearAxle:1.62,track:2.08,cgHeight:.55,frontCorneringPerWheel:38000,rearCorneringPerWheel:41000,tyreMu:.92,drag:.42,rollingResistance:180,springRate:26000});vehicleMaxSpeed=48;vehicleAcceleration=34;vehicleBrake=48;vehicleReverse=8;}
}
function exitCurrentVehicle(){
 if(vehicleTransition||onFoot||!player)return;
 vehicleTransition=true;vehicleState='EXITING_VEHICLE';humanStateMachine.transition('exiting-vehicle');
 walkCameraSafeDistance=Infinity;walkCameraRaycastFrame=0;vehicleCameraSafeDistance=Infinity;vehicleCameraRaycastFrame=0;
 speed=0;lateralVelocity=0;yawRate=0;steeringAngle=0;resetWalkStick();
 const mesh=player,kind=activeVehicleKind,origin=worldPosition(mesh);
 if(!parkedVehicles.some(v=>v.mesh===mesh))parkedVehicles.push({mesh,kind,name:kind==='bus'?'Parked Bus':kind==='auto'?'Auto Rickshaw':kind==='bike'?'Motorcycle':'Parked Car'});
 const busRef=drivableBuses.find(v=>v.mesh===mesh);if(busRef){scene.attach(mesh);busRef.driven=true;}
 // Pick a genuinely clear spot around the vehicle instead of always placing
 // the pedestrian at one fixed offset (which could land inside a wall/prop).
 const base=kind==='bus'?7.4:kind==='auto'?4.5:kind==='bike'?3.6:4.8;
 const forward={x:Math.sin(heading),z:-Math.cos(heading)},right={x:Math.cos(heading),z:Math.sin(heading)};
 const directions=[
  {x:right.x,z:right.z},{x:-right.x,z:-right.z},
  {x:forward.x,z:forward.z},{x:-forward.x,z:-forward.z},
  {x:(right.x+forward.x)*.7071,z:(right.z+forward.z)*.7071},
  {x:(-right.x+forward.x)*.7071,z:(-right.z+forward.z)*.7071},
  {x:(right.x-forward.x)*.7071,z:(right.z-forward.z)*.7071},
  {x:(-right.x-forward.x)*.7071,z:(-right.z-forward.z)*.7071}
 ];
 const otherVehicles=vehicleCandidates().filter(v=>v.mesh!==mesh);
 let chosen=null,bestScore=-Infinity;
 for(const dir of directions){
  for(const distance of [base,base+1.8,base+3.5]){
   const x=origin.x+dir.x*distance,z=origin.z+dir.z*distance;
   const collision=resolveWalkCollision(x,z,mesh);if(collision.blocked)continue;
   let clearance=Infinity;
   for(const v of otherVehicles){const p=worldPosition(v.mesh);clearance=Math.min(clearance,Math.hypot(p.x-x,p.z-z));}
   const ownClearance=Math.hypot(x-origin.x,z-origin.z);
   if(ownClearance<(kind==='bus'?6.2:kind==='car'||kind==='creta'?3.8:2.8)||clearance<2.8)continue;
   const score=Math.min(clearance,18)-Math.abs(distance-base)*.18;
   if(score>bestScore){bestScore=score;chosen={x,z};}
  }
 }
 // Last-resort safe-side placement if every sampled direction is obstructed.
 if(!chosen)chosen={x:origin.x+right.x*(base+3.5),z:origin.z+right.z*(base+3.5)};
 walkCharacter.position.set(chosen.x,0,chosen.z);walkHeading=heading;walkCharacter.rotation.y=-walkHeading;walkCharacter.visible=true;
 onFoot=true;vehicleState='ON_FOOT';humanStateMachine.transition('idle');walkControls.classList.add('active');document.body.classList.add('on-foot');walkHint.hidden=false;walkHint.textContent='YOU ARE OUTSIDE • WALK TO ANY VEHICLE';
 interiorPrompt.hidden=true;lookHint.textContent='WALK MODE • 360° LOOK';walkCameraYaw=walkHeading;cameraPitch=.32;
 if(hudSpeed)hudSpeed.textContent='0';if(hudGear)hudGear.textContent='WALK';
 clearAllInputs();
 nearbyVehicle=nearestVehicleTo(walkCharacter.position.x,walkCharacter.position.z,9);
 vehicleAction.hidden=!nearbyVehicle;vehicleAction.textContent=nearbyVehicle?'ENTER • '+nearbyVehicle.name.toUpperCase():'ENTER VEHICLE';
 syncModeUI();vehicleTransition=false;
}
function enterNearbyVehicle(){
 if(vehicleTransition||!onFoot||!nearbyVehicle)return;
 vehicleTransition=true;vehicleState='ENTERING_VEHICLE';humanStateMachine.transition('entering-vehicle');
 walkCameraSafeDistance=Infinity;walkCameraRaycastFrame=0;vehicleCameraSafeDistance=Infinity;vehicleCameraRaycastFrame=0;
 const v=nearbyVehicle,mesh=v.mesh;clearAllInputs();
 const parkedIndex=parkedVehicles.findIndex(item=>item.mesh===mesh);if(parkedIndex>=0)parkedVehicles.splice(parkedIndex,1);
 if(v.trafficRef)v.trafficRef.driven=true;
 if(v.busRef){v.busRef.driven=true;scene.attach(mesh);}
 if(v.vehicleRef)v.vehicleRef.driven=true;
 else if(mesh.parent!==scene)scene.attach(mesh);
 player=mesh;setVehicleProfile(v.kind);
 heading=-player.rotation.y;speed=0;lateralVelocity=0;yawRate=0;steeringAngle=0;
 bodyRoll=player.rotation.z||0;bodyPitch=player.rotation.x||0;suspensionCompression.fill(0);suspensionVelocity.fill(0);suspensionPhase=0;
 (player.userData.frontWheels||[]).forEach(w=>w.rotation.y=0);
 currentGear=1;engineRPM=850;gearShiftTimer=0;
 // Keep the hidden pedestrian anchored at the correct seat while driving;
 // the exit transition will move them to a clear roadside dismount point.
 const seatOffset=v.kind==='bus'?new THREE.Vector3(-.62,0,-1.15):v.kind==='auto'?new THREE.Vector3(-.22,0,.12):v.kind==='bike'?new THREE.Vector3(0,.12,.08):new THREE.Vector3(-.48,0,.08);
 walkCharacter.position.copy(player.localToWorld(seatOffset));walkCharacter.rotation.y=-heading;
 onFoot=false;vehicleState='DRIVING';humanStateMachine.transition('driving');setWalkSpeedMode(0);walkCharacter.visible=false;walkControls.classList.remove('active');document.body.classList.remove('on-foot');walkHint.hidden=true;vehicleAction.hidden=false;vehicleAction.textContent='EXIT VEHICLE';
 cameraYaw=0;walkCameraYaw=0;cameraPitch=.48;cameraMode='chase';cameraModeButton.textContent='DRIVER VIEW';if(hudSpeed)hudSpeed.textContent='0';if(hudGear)hudGear.textContent='1';lookHint.textContent='DRAG SCREEN TO LOOK AROUND';
 if(destinationStatus)destinationStatus.textContent='DRIVING • '+v.name.toUpperCase();nearbyVehicle=null;syncModeUI();vehicleTransition=false;
}
function resolveStaticVehicleCollision(){
 const playerRadius=activeVehicleKind==='bus'?3.0:activeVehicleKind==='bike'?.9:activeVehicleKind==='auto'?1.15:1.48;
 let collided=false;
 const test=(mesh,kind)=>{
  if(!mesh||mesh===player||!mesh.visible)return;
  mesh.getWorldPosition(vehicleCollisionWorldPosition);
  const px=vehicleCollisionWorldPosition.x,pz=vehicleCollisionWorldPosition.z;
  const otherRadius=kind==='bus'?3.15:kind==='bike'?.82:kind==='auto'?1.12:1.48;
  const minDistance=playerRadius+otherRadius,dx=player.position.x-px,dz=player.position.z-pz,d=Math.hypot(dx,dz);
  if(d>=minDistance)return;
  const fallbackX=Math.cos(mesh.rotation.y||0),fallbackZ=Math.sin(mesh.rotation.y||0);
  const nx=d>.001?dx/d:fallbackX,nz=d>.001?dz/d:fallbackZ;
  player.position.x=px+nx*minDistance;player.position.z=pz+nz*minDistance;
  const impact=Math.abs(speed);
  if(impact>1.2){
   speed*=impact>14?-.2:.55;
   lateralVelocity+=Math.sign(nx*Math.cos(heading)+nz*Math.sin(heading)||1)*Math.min(2.4,impact*.13);
   yawRate+=Math.sign(nx*Math.cos(heading)+nz*Math.sin(heading)||1)*Math.min(.16,impact*.009);
   collisions++;collided=true;
  }else{speed=0;lateralVelocity*=.2;yawRate*=.35;}
 };
 for(const v of drivableBuses)if(!v.driven)test(v.mesh,'bus');
 for(const v of drivableAutos)if(!v.driven)test(v.mesh,'auto');
 for(const v of drivableBikes)if(!v.driven)test(v.mesh,'bike');
 for(const v of parkedVehicles)test(v.mesh,v.kind);
 if(collided){$('toast').textContent='VEHICLE IMPACT';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');}
}
function resolveWalkCollision(x,z,ignoreVehicle=null){
 // Upright capsule footprint changes with stance; the vertical capsule height
 // is also used by camera clearance and the stand-up test.
 const capsule=capsuleForPosture(walkPosture),radius=capsule.radius;
 // OSM building footprints are polygonal, so use their nearest edge rather than
 // an oversized axis-aligned box that would make narrow streets feel blocked.
 for(const b of damohMapState.buildingCollision||[]){
  if(x<b.minX-radius||x>b.maxX+radius||z<b.minZ-radius||z>b.maxZ+radius)continue;
  let inside=false,best=Infinity,bx=x,bz=z;
  for(let i=0,j=b.points.length-1;i<b.points.length;j=i++){
   const a=b.points[i],c=b.points[j];
   if(((a.z>z)!==(c.z>z))&&(x<(c.x-a.x)*(z-a.z)/(c.z-a.z)+a.x))inside=!inside;
   const dx=c.x-a.x,dz=c.z-a.z,len2=dx*dx+dz*dz,t=len2?THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/len2,0,1):0,qx=a.x+dx*t,qz=a.z+dz*t,d=Math.hypot(x-qx,z-qz);
   if(d<best){best=d;bx=qx;bz=qz;}
  }
  if(inside||best<radius){let nx=x-bx,nz=z-bz,n=Math.hypot(nx,nz);if(n<.001){nx=x-(b.minX+b.maxX)/2;nz=z-(b.minZ+b.maxZ)/2;n=Math.hypot(nx,nz)||1;}return {x:bx+nx/n*radius,z:bz+nz/n*radius,blocked:true};}
 }
 // Pedestrians must collide with parked and moving traffic too. Ignore the
 // vehicle currently being exited while searching for a safe dismount position.
 const testVehicle=(mesh,kind)=>{
  if(!mesh||mesh===ignoreVehicle||!mesh.visible)return null;
  mesh.getWorldPosition(walkCollisionVehiclePosition);
  const px=walkCollisionVehiclePosition.x,pz=walkCollisionVehiclePosition.z;
  const vehicleRadius=kind==='bus'?3.15:kind==='bike'?.82:kind==='auto'?1.12:1.48;
  const minDistance=radius+vehicleRadius,dx=x-px,dz=z-pz,d=Math.hypot(dx,dz);
  if(d>=minDistance)return null;
  const fallbackX=Math.cos(mesh.rotation.y||0),fallbackZ=Math.sin(mesh.rotation.y||0);
  const nx=d>.001?dx/d:fallbackX,nz=d>.001?dz/d:fallbackZ;
  return {x:px+nx*minDistance,z:pz+nz*minDistance,blocked:true};
 };
 for(const t of traffic)if(!t.driven){const hit=testVehicle(t.mesh,'car');if(hit)return hit;}
 for(const v of drivableBuses)if(!v.driven){const hit=testVehicle(v.mesh,'bus');if(hit)return hit;}
 for(const v of drivableAutos)if(!v.driven){const hit=testVehicle(v.mesh,'auto');if(hit)return hit;}
 for(const v of drivableBikes)if(!v.driven){const hit=testVehicle(v.mesh,'bike');if(hit)return hit;}
 for(const v of parkedVehicles){const hit=testVehicle(v.mesh,v.kind);if(hit)return hit;}
 return {x,z,blocked:false};
}
let walkCycle=0;
const humanStateMachine=new HumanCharacterStateMachine();
const walkGroundRaycaster=new THREE.Raycaster(),walkCeilingRaycaster=new THREE.Raycaster();
const walkGroundOrigin=new THREE.Vector3(0,4,0),walkGroundDown=new THREE.Vector3(0,-1,0),walkCeilingOrigin=new THREE.Vector3(),walkCeilingUp=new THREE.Vector3(0,1,0);
const walkGroundTargets=[],walkGroundNormal=new THREE.Vector3(0,1,0);
const walkFootNormals=[new THREE.Vector3(),new THREE.Vector3()];
const walkFootTargets=[{y:.16,z:0,normalY:1,normalZ:0},{y:.16,z:0,normalY:1,normalZ:0}];
let walkGroundTargetsReady=false,walkGroundMapTargetsAdded=false;
function refreshWalkGroundTargets(){
 walkGroundTargets.length=0;walkGroundTargets.push(ground,roadGroup);
 scene.traverse(object=>{if(object.isMesh&&object.userData.walkableGround)walkGroundTargets.push(object);});
 walkGroundTargetsReady=true;walkGroundMapTargetsAdded=damohMapState.loaded;
}
function sampleWalkGround(x,z,normalTarget=walkGroundNormal){
 walkGroundOrigin.set(x,4,z);
 if(!walkGroundTargetsReady||(damohMapState.loaded&&!walkGroundMapTargetsAdded))refreshWalkGroundTargets();
 walkGroundRaycaster.set(walkGroundOrigin,walkGroundDown);walkGroundRaycaster.far=8;
 const hits=walkGroundRaycaster.intersectObjects(walkGroundTargets,true);
 if(hits.length){if(hits[0].face)normalTarget.copy(hits[0].face.normal).transformDirection(hits[0].object.matrixWorld);else normalTarget.set(0,1,0);return Math.max(-.02,hits[0].point.y);}
 normalTarget.set(0,1,0);return -.02;
}
function updateStreetWalk(dt){
 punchCooldown=Math.max(0,punchCooldown-dt);
 punchTimer=Math.max(0,punchTimer-dt);
 const punchProgress=punchTimer>0?1-punchTimer/.64:1;
 const punchPhase=THREE.MathUtils.clamp(punchProgress,0,1);
 const punchWeight=punchTimer>0?Math.sin(Math.PI*punchPhase):0;
 const punchWindup=punchTimer>0?1-THREE.MathUtils.smoothstep(punchPhase,0,.30):0;
 const punchExtension=punchTimer>0?THREE.MathUtils.smoothstep(punchPhase,.18,.48)*(1-THREE.MathUtils.smoothstep(punchPhase,.72,.98)):0;
 // Keep ambient traffic and signals alive while the player is walking.
 updateSignals(dt);
 for(const t of traffic){
  if(t.driven||!t.route||t.route.length<2)continue;
  let remaining=t.currentSpeed*dt,guard=0;
  while(remaining>.0001&&guard++<5){
   const a=t.route[t.segment],b=t.route[t.segment+1],edgeLength=Math.hypot(b.x-a.x,b.z-a.z)||1;
   const available=(t.direction>0?1-t.progress:t.progress)*edgeLength,step=Math.min(remaining,available);
   t.progress+=t.direction*step/edgeLength;remaining-=step;
   if(t.progress>=.9999&&t.direction>0){t.segment++;t.progress=0;}
   else if(t.progress<=.0001&&t.direction<0){t.segment--;t.progress=1;}
   if(t.segment>=t.route.length-1){t.direction=-1;t.segment=t.route.length-2;t.progress=1;}
   else if(t.segment<0){t.direction=1;t.segment=0;t.progress=0;}
  }
  const a=t.route[t.segment],b=t.route[t.segment+1],dx=b.x-a.x,dz=b.z-a.z,edgeLength=Math.hypot(dx,dz)||1;
  const px=a.x+dx*t.progress+(-dz/edgeLength)*t.offset,pz=a.z+dz*t.progress+(dx/edgeLength)*t.offset;
  t.mesh.position.set(px,0,pz);t.mesh.rotation.y=Math.atan2(-dx*t.direction,-dz*t.direction);
  (t.mesh.userData.wheels||[]).forEach(w=>w.rotation.x-=t.direction*t.currentSpeed*dt/.43);
 }
 const autoRun=walkAutoRun&&walkPosture==='standing';
 const forward=autoRun?1:THREE.MathUtils.clamp((keys.ArrowUp||keys.w?1:0)-(keys.ArrowDown||keys.s?1:0)-walkStick.y,-1,1),side=autoRun?0:THREE.MathUtils.clamp((keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0)+walkStick.x,-1,1);
 const inputLength=Math.hypot(forward,side),inputMagnitude=THREE.MathUtils.clamp(inputLength,0,1);
 const normalizedForward=inputLength>1?forward/inputLength:forward,normalizedSide=inputLength>1?side/inputLength:side;
 const posture=walkPosture,movementMode=posture==='standing'?(autoRun||keys.Shift?3:walkSpeedMode):0,jogging=movementMode===1,running=movementMode>=2,sprinting=movementMode===3;
 const postureSpeed=posture==='prone'?.62:posture==='crouching'?1.35:1,walkSpeed=(movementMode===3?6.8:movementMode===2?5.35:movementMode===1?2.85:2.05)*postureSpeed,rig=walkCharacter.userData.walkRig,velocity=walkCharacter.userData.walkVelocity;
 const moving=inputMagnitude>.035;
 // Camera yaw is world-space and independent of character facing, exactly as in a third-person shooter.
 const walkViewYaw=walkCameraYaw;
 // Preserve analog stick magnitude once (the previous double multiplication
 // made small thumb movements disproportionately weak). Diagonals are normalized.
 const desiredX=moving?(Math.sin(walkViewYaw)*normalizedForward+Math.cos(walkViewYaw)*normalizedSide)*walkSpeed:0;
 const desiredZ=moving?(-Math.cos(walkViewYaw)*normalizedForward+Math.sin(walkViewYaw)*normalizedSide)*walkSpeed:0;
 const airborne=walkCharacter.userData.walkJumping;
 const airControl=airborne?.34:1;
 const response=moving?(sprinting?11.5:running?9.5:jogging?10:10.5):14.5;
 velocity.x=THREE.MathUtils.damp(velocity.x,desiredX*airControl,airborne?2.8:response,dt);
 velocity.z=THREE.MathUtils.damp(velocity.z,desiredZ*airControl,airborne?2.8:response,dt);
 const oldX=walkCharacter.position.x,oldZ=walkCharacter.position.z;
 // Fixed-size movement substeps prevent fast sprinting from tunnelling through
 // narrow building footprints while retaining axis-separated wall sliding.
 const travel=Math.hypot(velocity.x,velocity.z)*dt;
 const steps=Math.max(1,Math.min(8,Math.ceil(travel/.28)));
 const stepX=velocity.x*dt/steps,stepZ=velocity.z*dt/steps;
 let resolvedX=oldX,resolvedZ=oldZ;
 for(let step=0;step<steps;step++){
  const candidateX=resolvedX+stepX,candidateZ=resolvedZ+stepZ;
  const candidateGround=sampleWalkGround(candidateX,candidateZ);
  const currentGround=walkCharacter.userData.walkGroundY??walkCharacter.position.y;
  const steep=walkGroundNormal.y<.48;
  const blockedStep=!airborne&&(candidateGround-currentGround)>.30;
  const hitX=resolveWalkCollision(candidateX,resolvedZ);
  if(!hitX.blocked&&!steep&&!blockedStep)resolvedX=hitX.x;else velocity.x=0;
  const hitZ=resolveWalkCollision(resolvedX,candidateZ);
  if(!hitZ.blocked&&!steep&&!blockedStep)resolvedZ=hitZ.z;else velocity.z=0;
 }
 walkCharacter.position.x=resolvedX;walkCharacter.position.z=resolvedZ;
 // A medium-range punch adds a short forward lunge; close-range punches stay planted.
 if(punchLungeRemaining>0&&punchTimer>0&&!punchHitResolved){
  const lungeStep=Math.min(punchLungeRemaining,punchLungeRemaining*Math.min(1,dt/Math.max(.001,punchLungeTime)));
  const beforeX=walkCharacter.position.x,beforeZ=walkCharacter.position.z;
  const lx=punchLungeDirection.x*lungeStep,lz=punchLungeDirection.z*lungeStep;
  const lungeX=resolveWalkCollision(beforeX+lx,beforeZ);
  if(!lungeX.blocked)walkCharacter.position.x=lungeX.x;
  const lungeZ=resolveWalkCollision(walkCharacter.position.x,beforeZ+lz);
  if(!lungeZ.blocked)walkCharacter.position.z=lungeZ.z;
  const travelled=Math.hypot(walkCharacter.position.x-beforeX,walkCharacter.position.z-beforeZ);
  punchLungeRemaining=Math.max(0,punchLungeRemaining-travelled);
  punchLungeTime=Math.max(0,punchLungeTime-dt);
 }
 const actualSpeed=Math.hypot(velocity.x,velocity.z),movingNow=actualSpeed>.18;
 let movementTurnAmount=0,movementTurnDirection=0;
 // One authoritative facing vector for the pedestrian: the player's camera
 // yaw. The body keeps facing the viewed direction even while standing still;
 // forward movement, auto-run and the follow camera therefore cannot disagree.
 const facingDelta=Math.atan2(Math.sin(walkViewYaw-walkHeading),Math.cos(walkViewYaw-walkHeading));
 movementTurnAmount=Math.abs(facingDelta);
 movementTurnDirection=Math.sign(facingDelta);
 walkHeading+=facingDelta*(1-Math.exp(-(sprinting?7.2:running?8.5:10.5)*dt));
 walkCharacter.rotation.y=-walkHeading;
 walkCycle+=dt*(sprinting?18.2:running?14.2:jogging?12.2:10.1)*(movingNow?THREE.MathUtils.clamp(actualSpeed/walkSpeed,0,1):0);
 const phase=walkCycle,blend=THREE.MathUtils.clamp(actualSpeed/2.4,0,1),stride=sprinting?.72:running?.58:jogging?.51:.43;
 // Drive the real humanoid skeleton with authored idle, walk and run clips.
 const ud=walkCharacter.userData,actions=ud.walkActions||{},mixer=ud.walkMixer;
 const animationState=humanStateMachine.update(dt,{
  posture,jumping:ud.walkJumping,verticalVelocity:ud.walkVerticalVelocity,
  landing:ud.walkLandingTimer>0,moving:movingNow,turning:movementTurnAmount>.62,
  sprinting,running,jogging,turnDirection:movementTurnDirection,turn180:movementTurnAmount>2.65
 });
 ud.walkAnimationState=animationState;
 ud.walkStateRevision=humanStateMachine.revision;
 if(ud.walkProceduralHumanoid?.visible){
  let footTargets=null;
  if((posture==='standing'||posture==='crouching')&&!ud.walkJumping&&ud.walkLandingTimer<=0){
   const yaw=walkCharacter.rotation.y,cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw);
   const locks=ud.walkFootLocks||(ud.walkFootLocks=[{active:false,x:0,z:0},{active:false,x:0,z:0}]);
   for(let i=0;i<2;i++){
    const side=i===0?-1:1,cycle=phase+(i===0?0:Math.PI),gait=Math.sin(cycle);
    const localX=side*.115,lock=locks[i];
    let soleLocalZ=gait*.075-.105;
    if(gait<=0){
     // Capture the foot in world space at stance entry, then keep that contact
     // point fixed while the pelvis travels over it to eliminate planted-foot slide.
     if(!lock.active){
      lock.x=walkCharacter.position.x+cosYaw*localX+sinYaw*soleLocalZ;
      lock.z=walkCharacter.position.z-sinYaw*localX+cosYaw*soleLocalZ;
      lock.active=true;
     }
     const dx=lock.x-walkCharacter.position.x,dz=lock.z-walkCharacter.position.z;
     soleLocalZ=sinYaw*dx+cosYaw*dz;
    }else lock.active=false;
    const ankleLocalZ=soleLocalZ+.105;
    const worldX=lock.active?lock.x:walkCharacter.position.x+cosYaw*localX+sinYaw*soleLocalZ;
    const worldZ=lock.active?lock.z:walkCharacter.position.z-sinYaw*localX+cosYaw*soleLocalZ;
    const groundY=sampleWalkGround(worldX,worldZ,walkFootNormals[i]),normal=walkFootNormals[i],target=walkFootTargets[i];
    const legReach=.749;
    const swingLift=getSwingFootLift(gait,actualSpeed/Math.max(.1,walkSpeed),posture);
    target.y=groundY-walkCharacter.position.y+.885-Math.sqrt(Math.max(.0001,legReach*legReach-ankleLocalZ*ankleLocalZ))+swingLift;
    target.z=ankleLocalZ;
    target.normalY=normal.y;
    target.normalX=cosYaw*normal.x-sinYaw*normal.z;
    target.normalZ=sinYaw*normal.x+cosYaw*normal.z;
   }
   footTargets=walkFootTargets;
  }else if(ud.walkFootLocks){
   ud.walkFootLocks.forEach(lock=>{lock.active=false});
  }
  ud.walkProceduralHumanoid.userData.updatePose(animationState,dt,phase,actualSpeed/Math.max(.1,walkSpeed),posture,ud.walkVerticalVelocity,normalizedSide,footTargets,{yaw:Math.atan2(Math.sin(walkCameraYaw-walkHeading),Math.cos(walkCameraYaw-walkHeading)),pitch:.32-cameraPitch},{amount:THREE.MathUtils.clamp(movementTurnAmount/1.15,0,1),direction:movementTurnDirection},{weight:punchWeight,windup:punchWindup,extension:punchExtension});
 }
 if(mixer){
  const walkAction=actions.walk||actions.run||actions.sprint;
  const jogAction=actions.jog||actions.run||walkAction;
  const runAction=actions.run||actions.sprint||walkAction;
  const sprintAction=actions.sprint||actions.run||actions.walk;
  const fallbackMove=sprinting?sprintAction:running?runAction:jogging?jogAction:walkAction;
  const next=animationState==='jump'?(actions.jump||fallbackMove):animationState==='falling'?(actions.falling||actions.jump||fallbackMove):animationState==='landing'?(actions.landing||actions.idle||fallbackMove):animationState.startsWith('turn')?(actions.turn||fallbackMove):animationState==='start'?(actions.start||fallbackMove):animationState==='stop'?(actions.stop||actions.idle||fallbackMove):animationState==='landing-recovery'?(actions.idle||fallbackMove):animationState==='crouch-walk'?(actions.crawl||actions.crouch||walkAction):animationState==='prone'?(actions.prone||actions.crouch||actions.idle):animationState==='crawl'?(actions.crawl||actions.crouch||walkAction):animationState==='crouch'?(actions.crouch||walkAction):animationState==='sprint'?sprintAction:animationState==='run'?runAction:animationState==='jog'?jogAction:animationState==='walk'?walkAction:actions.idle;
  if(next&&next!==ud.walkActiveAction){if(ud.walkActiveAction)ud.walkActiveAction.fadeOut(.16);next.reset().fadeIn(.16).play();ud.walkActiveAction=next;}
  if(!next&&ud.walkActiveAction){ud.walkActiveAction.fadeOut(.2);ud.walkActiveAction=null;}
  mixer.update(dt);
 }
 if(ud.walkAvatar){const avatar=ud.walkAvatar;avatar.rotation.x=THREE.MathUtils.damp(avatar.rotation.x,posture==='prone'?-Math.PI/2:0,9,dt);avatar.scale.y=THREE.MathUtils.damp(avatar.scale.y,posture==='crouching'?.76:posture==='prone'?.48:1,9,dt);avatar.position.y=THREE.MathUtils.damp(avatar.position.y,posture==='prone'?.22:0,9,dt);}if(ud.walkFallback){ud.walkFallback.rotation.x=ud.walkAvatar?0:(posture==='prone'?-Math.PI/2:0);ud.walkFallback.position.y=ud.walkAvatar?0:(posture==='prone'?.2:0);}
 if(rig&&ud.walkFallback?.visible){
  const legSwing=Math.sin(phase)*stride*blend;
  if(ud.walkJumping){
   rig.legs.forEach(leg=>{leg.hip.rotation.x=THREE.MathUtils.damp(leg.hip.rotation.x,-.28,10,dt);leg.knee.rotation.x=THREE.MathUtils.damp(leg.knee.rotation.x,.72,10,dt);leg.foot.rotation.x=THREE.MathUtils.damp(leg.foot.rotation.x,-.18,10,dt)});
   rig.arms.forEach(arm=>{arm.shoulder.rotation.x=THREE.MathUtils.damp(arm.shoulder.rotation.x,-.9,9,dt);arm.elbow.rotation.x=THREE.MathUtils.damp(arm.elbow.rotation.x,-.55,9,dt)});
   rig.torso.rotation.x=THREE.MathUtils.damp(rig.torso.rotation.x,-.12,8,dt);
  }else{
  rig.legs.forEach((leg,i)=>{
   const sign=i===0?1:-1,cycle=phase+(i===0?0:Math.PI);
   leg.hip.rotation.x=Math.sin(cycle)*stride*blend;
   leg.knee.rotation.x=Math.max(0,-Math.sin(cycle+.55))*(running?.95:.62)*blend;
   leg.foot.rotation.x=-leg.knee.rotation.x*.45-Math.max(0,Math.sin(cycle))* .12*blend;
  });
  rig.arms.forEach((arm,i)=>{
   const sign=i===0?1:-1,cycle=phase+(i===0?Math.PI:0);
   arm.shoulder.rotation.x=-Math.sin(cycle)*(running?.58:.38)*blend;
   arm.shoulder.rotation.z=sign*(running?-.08:.035);
   arm.elbow.rotation.x=running?-.72*blend:-.18*blend;
  });
  const bob=movingNow?Math.abs(Math.sin(phase*2))*(running?.075:.045):0;
  rig.pelvis.position.y=(posture==='crouching'?.68:.91)+bob;
  if(posture==='crouching'){rig.legs.forEach(l=>{l.hip.rotation.x=THREE.MathUtils.damp(l.hip.rotation.x,-.18,8,dt);l.knee.rotation.x=THREE.MathUtils.damp(l.knee.rotation.x,.82,8,dt)});rig.torso.rotation.x=THREE.MathUtils.damp(rig.torso.rotation.x,.12,7,dt);}
  rig.torso.rotation.x=(running?-.055:-.025)*blend+Math.sin(phase)*.018*blend;
  rig.torso.rotation.z=THREE.MathUtils.damp(rig.torso.rotation.z,-side*.045,7,dt);
  rig.headRig.rotation.x=THREE.MathUtils.damp(rig.headRig.rotation.x,0,6,dt);
  if(!movingNow){rig.torso.rotation.x=THREE.MathUtils.damp(rig.torso.rotation.x,Math.sin(performance.now()*.0018)*.012,3,dt);rig.arms.forEach(a=>{a.shoulder.rotation.x=THREE.MathUtils.damp(a.shoulder.rotation.x,0,7,dt);a.shoulder.rotation.z=THREE.MathUtils.damp(a.shoulder.rotation.z,0,7,dt);a.elbow.rotation.x=THREE.MathUtils.damp(a.elbow.rotation.x,0,7,dt)});rig.legs.forEach(l=>{l.hip.rotation.x=THREE.MathUtils.damp(l.hip.rotation.x,0,8,dt);l.knee.rotation.x=THREE.MathUtils.damp(l.knee.rotation.x,0,8,dt);l.foot.rotation.x=THREE.MathUtils.damp(l.foot.rotation.x,0,8,dt)})}
  }
 }
 // Queue a tap until the next simulation frame so very short touch presses
 // are not lost between pointerdown and pointerup.
 if((keys[' ']||walkJumpRequested)&&posture==='standing'&&!walkCharacter.userData.walkJumping){walkCharacter.userData.walkJumping=true;walkCharacter.userData.walkVerticalVelocity=5.1;}
 if(keys[' ']||walkJumpRequested){keys[' ']=false;walkJumpRequested=false;}
 const groundY=sampleWalkGround(walkCharacter.position.x,walkCharacter.position.z);
 if(walkCharacter.userData.walkJumping){
  if(walkCharacter.userData.walkVerticalVelocity>0){walkCeilingOrigin.set(walkCharacter.position.x,walkCharacter.position.y+1.92,walkCharacter.position.z);walkCeilingRaycaster.set(walkCeilingOrigin,walkCeilingUp);walkCeilingRaycaster.far=.24;const ceilingHits=walkCeilingRaycaster.intersectObjects(scene.children,true);if(ceilingHits.some(hit=>{let node=hit.object;while(node){if(node===walkCharacter)return false;node=node.parent;}return hit.distance<.24;}))walkCharacter.userData.walkVerticalVelocity=0;}
  walkCharacter.userData.walkVerticalVelocity-=14.5*dt;
  walkCharacter.position.y+=walkCharacter.userData.walkVerticalVelocity*dt;
  if(walkCharacter.position.y<=groundY){walkCharacter.position.y=groundY;walkCharacter.userData.walkVerticalVelocity=0;walkCharacter.userData.walkJumping=false;walkCharacter.userData.walkLandingTimer=.22}
 }else walkCharacter.position.y=THREE.MathUtils.damp(walkCharacter.position.y,groundY,18,dt);
 walkCharacter.userData.walkGroundY=groundY;
 walkCharacter.userData.walkSlopeNormal.copy(walkGroundNormal);
 walkCharacter.userData.walkLandingTimer=Math.max(0,walkCharacter.userData.walkLandingTimer-dt);
 if(hudSpeed)hudSpeed.textContent=String(Math.round(actualSpeed*3.6));if(hudGear)hudGear.textContent=sprinting?'SPRINT':running?'RUN':jogging?'JOG':'WALK';
 nearbyVehicle=nearestVehicleTo(walkCharacter.position.x,walkCharacter.position.z,7);
 nearbyHouse=null;nearnearbyHouse=null;nearbyHouseWindow=null;let nearestHouseDistance=Infinity;
  for(const building of damohMapState.interactiveBuildings||[]){
   const distance=Math.hypot(walkCharacter.position.x-building.x,walkCharacter.position.z-building.z);
   if(distance<nearestHouseDistance){nearestHouseDistance=distance;nearbyHouse=building;}
   for(const pivot of building.windows||[]){pivot.getWorldPosition(houseWindowWorld);const wd=Math.hypot(walkCharacter.position.x-houseWindowWorld.x,walkCharacter.position.z-houseWindowWorld.z);if(wd<2.8&&(!nearbyHouseWindow||wd<nearbyHouseWindow.distance))nearbyHouseWindow={pivot,distance:wd};}
  }
  const houseInRange=nearbyHouse&&nearestHouseDistance<8.5;
  if(houseInRange){
   if(!nearbyHouse.open&&nearestHouseDistance<4.8){
    nearbyHouse.open=true;
    if(nearbyHouse.door){nearbyHouse.door.userData.open=true;nearbyHouse.door.rotation.y=-1.18;}
    for(const leaf of nearbyHouse.gateLeaves||[])leaf.rotation.y=leaf.userData.swing||0;
   }
   interiorPrompt.hidden=false;
   if(nearbyHouseWindow&&nearbyHouseWindow.distance<2.8)interiorPrompt.textContent=nearbyHouseWindow.pivot.userData.open?'CLOSE WINDOW':'OPEN WINDOW';
   else interiorPrompt.textContent='ENTER HOUSE • '+String(nearbyHouse.name||'HOME').toUpperCase().slice(0,18);
  }else interiorPrompt.hidden=true;n=!nearbyVehicle;vehicleAction.textContent=nearbyVehicle?'ENTER • '+nearbyVehicle.name.toUpperCase():'ENTER VEHICLE';
 walkHint.textContent=nearbyVehicle?'NEARBY VEHICLE • TAP ENTER':'WALK • FIND A VEHICLE';
 if(destinationStatus&&activeDestination){
  const dx=activeDestination.x-walkCharacter.position.x,dz=activeDestination.z-walkCharacter.position.z,d=Math.hypot(dx,dz);
  if(d<18){activeDestination.item.classList.add('discovered');activeDestination.item.querySelector('small').textContent='DISCOVERED';if(!activeDestination.discovered){discoveredCount++;updateExploreTitle();discoveredIds.add(String(activeDestination.id));try{localStorage.setItem(discoveryKey,JSON.stringify([...discoveredIds]));}catch{}}destinationStatus.textContent='DISCOVERED: '+activeDestination.name;activeDestination=null;if(destinationMarker)destinationMarker.visible=false;if(destinationArrow)destinationArrow.style.opacity='0';}
  else{destinationStatus.textContent=activeDestination.name+' • '+(d<1000?Math.round(d)+' m':(d/1000).toFixed(2)+' km')+' STRAIGHT-LINE';if(destinationArrow){destinationArrow.style.transform='rotate('+(Math.atan2(dx,-dz)-walkHeading)+'rad)';destinationArrow.style.opacity='1';}}
 }
 // Close third-person human camera: keep the avatar readable while orbiting
 // independently from the vehicle camera. Raycast shortens the boom near walls.
 const postureCameraHeight=capsuleForPosture(posture).eyeHeight;
 walkCameraPitchCurrent=THREE.MathUtils.damp(walkCameraPitchCurrent,cameraPitch,8,dt);
 const smoothedPitch=walkCameraPitchCurrent;
 const target=walkCharacter.position.clone().add(new THREE.Vector3(0,postureCameraHeight,0));
 const radius=THREE.MathUtils.lerp(4.15,4.85,THREE.MathUtils.clamp(actualSpeed/5.35,0,1));
 const horizontal=Math.cos(smoothedPitch)*radius;
 const shoulderX=Math.cos(walkViewYaw)*walkCameraRig.shoulderOffset,shoulderZ=Math.sin(walkViewYaw)*walkCameraRig.shoulderOffset;
 const desired=target.clone().add(new THREE.Vector3(-Math.sin(walkViewYaw)*horizontal+shoulderX,Math.sin(smoothedPitch)*radius,Math.cos(walkViewYaw)*horizontal+shoulderZ));
 walkCameraDirection.copy(desired).sub(target);
 const desiredDistance=walkCameraDirection.length();
 walkCameraDirection.normalize();
 walkCameraRaycaster.set(target,walkCameraDirection);
 walkCameraRaycaster.far=desiredDistance;
 // Raycast on alternating frames; camera follow remains full-rate and damped.
 if((walkCameraRaycastFrame++%2)===0||!Number.isFinite(walkCameraSafeDistance)){
  const cameraHits=walkCameraRaycaster.intersectObjects(scene.children,true);
  walkCameraSafeDistance=desiredDistance;
  for(const hit of cameraHits){
   let node=hit.object,belongsToAvatar=false;
   while(node){if(node===walkCharacter){belongsToAvatar=true;break;}node=node.parent;}
   if(!belongsToAvatar&&hit.distance>.22){walkCameraSafeDistance=Math.max(1.05,hit.distance-.34);break;}
  }
 }
 const safeDistance=Math.min(desiredDistance,walkCameraSafeDistance);
 const safePosition=target.clone().addScaledVector(walkCameraDirection,safeDistance);
 camera.up.set(0,1,0);
 camera.position.lerp(safePosition,1-Math.exp(-walkCameraRig.followDamping*dt));
 // Keep the centre reticle aimed beyond the avatar, as in a third-person melee HUD.
 const punchAimForward=new THREE.Vector3(Math.sin(walkViewYaw),0,-Math.cos(walkViewYaw));
 const punchLookTarget=target.clone().addScaledVector(punchAimForward,3.1);
 updateNavigationMap();camera.lookAt(punchLookTarget);updatePunchFocus(dt);renderer.render(scene,camera);
 // Walking mode returns early from the main loop, so it must schedule its own next frame.
 requestAnimationFrame(loop);
}
vehicleAction.addEventListener('click',()=>{if(onFoot)enterNearbyVehicle();else exitCurrentVehicle();});

async function start(e){
 if(e){e.preventDefault();e.stopPropagation()}
 if(started||startLoading)return;
 if(!graphicsReady){setLoadingProgress(cityReady?78:18,cityReady?'Preparing graphics…':'Loading Damoh city…');return}
 startLoading=true;
 try{await cityReadyPromise}catch(error){startLoading=false;showStartupError(error);return}
 if(!graphicsReady){startLoading=false;return}
 startLoading=false;
 started=true;vehicleAction.hidden=false;syncModeUI();
 // Enter immersive landscape mode from the player's Start tap (supported Android browsers).
 try{
  const enterFullscreen=document.documentElement.requestFullscreen?document.documentElement.requestFullscreen():Promise.resolve();
  Promise.resolve(enterFullscreen).then(()=>{if(screen.orientation?.lock)return screen.orientation.lock('landscape')}).catch(error=>console.info('Landscape lock unavailable in this browser:',error));
 }catch(error){console.info('Fullscreen landscape unavailable:',error)}
 if(typeof pauseButton!=='undefined')pauseButton.textContent='PAUSE';
 window.__streetRacerPendingStart=false;
 const menu=$('menu');
 menu.classList.add('hidden');
 menu.style.display='none';
 menu.setAttribute('aria-hidden','true');
 try{startEngineAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume()}catch(error){console.warn('Audio could not start:',error)}
 clock.start();
 clock.getDelta();
 requestAnimationFrame(loop);
}
const keyPointerSources=new Map(),keyboardSources=new Set();
function setKey(k,v,source='keyboard'){
 if(source==='keyboard'){if(v)keyboardSources.add(k);else keyboardSources.delete(k);}
 else{
  let sources=keyPointerSources.get(k);if(!sources){sources=new Set();keyPointerSources.set(k,sources);}
  if(v)sources.add(source);else sources.delete(source);
 }
 const pointers=keyPointerSources.get(k);
 keys[k]=keyboardSources.has(k)||!!(pointers&&pointers.size);
}
function clearAllInputs(){
 keyboardSources.clear();keyPointerSources.clear();
 for(const key of Object.keys(keys))keys[key]=false;
 walkJumpRequested=false;resetWalkStick();
}
for(const [id,k,label] of [['up','ArrowUp','Accelerate'],['down','ArrowDown','Brake and reverse'],['left','ArrowLeft','Steer left'],['right','ArrowRight','Steer right']]){
 const el=$(id),activePointers=new Set();
 el.setAttribute('aria-label',label);el.setAttribute('aria-pressed','false');
 const release=e=>{if(activePointers.delete(e.pointerId)){setKey(k,false,'pointer:'+e.pointerId);el.classList.toggle('is-held',activePointers.size>0);el.setAttribute('aria-pressed',String(activePointers.size>0));}};
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();activePointers.add(e.pointerId);setKey(k,true,'pointer:'+e.pointerId);el.classList.add('is-held');el.setAttribute('aria-pressed','true');try{el.setPointerCapture(e.pointerId)}catch{}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
}
addEventListener('keydown',e=>{
 if(started&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
 if(e.code==='Space'){if(!e.repeat){if(onFoot)walkJumpRequested=true;else setKey('Space',true);}}
 else setKey(e.key,true);
 if(!e.repeat&&e.key==='Enter'&&!started)start();
 if(!e.repeat&&e.key.toLowerCase()==='e'&&started){if(onFoot)enterNearbyVehicle();else exitCurrentVehicle()}
 if(!e.repeat&&onFoot&&e.key.toLowerCase()==='c')setWalkPosture('crouching');
 if(!e.repeat&&onFoot&&e.key.toLowerCase()==='p')setWalkPosture('prone');
 if(!e.repeat&&onFoot&&e.key.toLowerCase()==='f')triggerPunch();
 if(!e.repeat&&e.key.toLowerCase()==='l')setHeadlights(!headlightsOn);
});
addEventListener('keyup',e=>{
 if(e.code==='Space'){keys[' ']=false;setKey('Space',false);}
 else setKey(e.key,false);
});
const startButton=$('start');
const menuElement=$('menu');
// Use native click/touch handlers as well as pointer events for mobile browsers/WebViews.
window.__streetRacerStart=start;

startButton.ontouchend=start;
startButton.addEventListener('pointerup',start,{passive:false});
menuElement.addEventListener('click',event=>{
 if(event.target.closest('#start'))start(event);
});
function loop(){try{if(!started||gameHidden||contextLost)return;const dt=Math.min(clock.getDelta(),.04);busStand.update(dt);
 if(interiorState.mode){updateInterior(dt);return;}
 if(onFoot){updateStreetWalk(dt);return;}
 const forward=keys.ArrowUp||keys.w,back=keys.ArrowDown||keys.s,left=keys.ArrowLeft||keys.a,right=keys.ArrowRight||keys.d;
 const accelerating=forward,braking=back&&speed>.8,reversing=back&&speed<=.8;
 // Responsive SUV dynamics: acceleration, braking, yaw inertia and tyre-limited
 // lateral motion. Values are gameplay estimates, not manufacturer calibration.
 const steeringInput=(right?1:0)-(left?1:0);
 const previousSpeed=speed;
 if(accelerating){
  // Sport-mode launch calibration: strong low-speed torque, then a smooth
  // taper as aerodynamic load and gearing take over at higher road speeds.
  const forwardSpeed=Math.max(0,speed);
  const torqueCurve=vehicleAcceleration*(1-.18*Math.pow(THREE.MathUtils.clamp(forwardSpeed/27.78,0,1),.82));
  const launchTorque=forwardSpeed<8?1.04:1;
  const driveAccel=speed<0?vehicleReverse:Math.max(vehicleAcceleration*.72,torqueCurve*launchTorque);
  speed+=driveAccel*dt;
 }else if(braking){
  speed=Math.max(0,speed-vehicleBrake*dt);
 }else if(reversing){
  speed-=Math.max(1.2,vehicleReverse*(1-Math.abs(speed)/Math.max(4,vehicleReverse+2)))*dt;
 }else{
  const coastLoss=(.16+Math.abs(speed)*.018)*dt;
  speed-=Math.sign(speed)*Math.min(Math.abs(speed),coastLoss);
 }
 speed=THREE.MathUtils.clamp(speed,-vehicleReverse,vehicleMaxSpeed);
 if(Math.abs(speed)<.06)speed=0;
 const handbraking=!!keys.Space;
 if(handbraking&&Math.abs(speed)>.05)speed-=Math.sign(speed)*Math.min(Math.abs(speed),vehicleBrake*.42*dt);
 const longitudinalAccel=(speed-previousSpeed)/Math.max(dt,.001);
 const speedFactor=THREE.MathUtils.clamp(Math.abs(speed)/vehicleMaxSpeed,0,1);
 const maxSteerAngle=THREE.MathUtils.lerp(.48,.105,speedFactor);
 steeringAngle=THREE.MathUtils.damp(steeringAngle,steeringInput*maxSteerAngle,8.5,dt);
 const desiredYawRate=Math.abs(speed)>.35?THREE.MathUtils.clamp(Math.tan(steeringAngle)*speed/vehiclePhysics.wheelbase,-1.25,1.25):0;
 yawRate=THREE.MathUtils.damp(yawRate,desiredYawRate,Math.abs(speed)>1?5.8:8.5,dt);
 heading+=yawRate*dt;
 // A small, grip-limited slip angle gives the body inertia without the numb,
 // over-damped feeling of the earlier full tyre-force experiment.
 const gripLimit=vehiclePhysics.tyreMu*9.81*THREE.MathUtils.clamp(1-Math.abs(speed)/180,.72,1)*(handbraking?.58:1);
 const lateralDamping=handbraking?1.15:3.0+speedFactor*.8;
 const lateralAccel=THREE.MathUtils.clamp(-yawRate*speed-lateralVelocity*lateralDamping,-gripLimit,gripLimit);
 lateralVelocity+=lateralAccel*dt;
 const lateralLimit=Math.max(1.2,Math.abs(speed)*(handbraking?.36:.22));
 lateralVelocity=THREE.MathUtils.clamp(lateralVelocity,-lateralLimit,lateralLimit);
 if(Math.abs(speed)<.3){lateralVelocity=THREE.MathUtils.damp(lateralVelocity,0,5,dt);yawRate=THREE.MathUtils.damp(yawRate,0,5,dt)}
 gearShiftTimer=Math.max(0,gearShiftTimer-dt);
 const wheelRPM=Math.abs(speed)/wheelRadius*60/(2*Math.PI);
 engineRPM=Math.max(850,wheelRPM*forwardGears[currentGear-1]*finalDrive+(accelerating||reversing?1150:0));
 if(gearShiftTimer<=0&&speed>3&&engineRPM>5700&&currentGear<6){currentGear++;gearShiftTimer=.24}
 else if(gearShiftTimer<=0&&currentGear>1&&engineRPM<2050){currentGear--;gearShiftTimer=.22}
 engineRPM=Math.max(850,wheelRPM*forwardGears[currentGear-1]*finalDrive+(accelerating||reversing?1150:0));
 const lateralG=THREE.MathUtils.clamp(yawRate*speed/9.81,-.85,.85);
 const rollTarget=-lateralG*.105;
 const pitchTarget=THREE.MathUtils.clamp(-longitudinalAccel*.008,-.055,.085);
 bodyRoll=THREE.MathUtils.damp(bodyRoll,rollTarget,4.8,dt);
 bodyPitch=THREE.MathUtils.damp(bodyPitch,pitchTarget,4.6,dt);
 suspensionPhase+=dt*(5+Math.abs(speed)*.22);
 // Four independent damped suspension corners react to subtle road-height changes.
 let suspensionMean=0;
 for(let i=0;i<4;i++){
  const localX=i<2?-1.04:1.04,localZ=i%2===0?-1.4:1.4;
  const wx=player.position.x+Math.cos(heading)*localX-Math.sin(heading)*localZ;
  const wz=player.position.z+Math.sin(heading)*localX+Math.cos(heading)*localZ;
  const roadInput=(Math.sin(wx*.31+wz*.17)+Math.sin(wz*.27-wx*.13))*.012;
  const springAccel=(roadInput-suspensionCompression[i])*34-suspensionVelocity[i]*8.5;
  suspensionVelocity[i]+=springAccel*dt;
  suspensionCompression[i]=THREE.MathUtils.clamp(suspensionCompression[i]+suspensionVelocity[i]*dt,-.035,.045);
  suspensionMean+=suspensionCompression[i]*.25;
 }
 player.position.y=THREE.MathUtils.damp(player.position.y,suspensionMean,7,dt);
 player.rotation.y=-heading;
 player.rotation.z=bodyRoll;
 player.rotation.x=bodyPitch+Math.sin(suspensionPhase)*Math.min(speedFactor,.7)*.007;
 (player.userData.wheels||[]).forEach((w,index)=>{w.rotation.x-=speed*dt/.43;if(activeVehicleKind!=='bus')w.position.y=.48+(suspensionCompression[index]||0)-suspensionMean});
 (player.userData.frontWheels||[]).forEach(w=>{w.rotation.y=THREE.MathUtils.damp(w.rotation.y,-steeringAngle,10,dt)});
 (player.userData.tailLights||[]).forEach(l=>{const m=l.material;m.emissive.setHex(braking?0xff1717:0x240000);m.emissiveIntensity=braking?1.8:.25});
 const indicatorOn=Math.abs(steeringInput)>.1&&Math.sin(performance.now()*.012)>0;
 (player.userData.indicators||[]).forEach(light=>{light.material.emissive.setHex(indicatorOn?0xff8a12:0x000000);light.material.emissiveIntensity=indicatorOn?2.2:0});
 // Integrate forward and lateral velocity in the car's local frame.
 player.position.x+=(Math.sin(heading)*speed+Math.cos(heading)*lateralVelocity)*dt;
 player.position.z+=(-Math.cos(heading)*speed+Math.sin(heading)*lateralVelocity)*dt;
 resolveBuildingCollision();
 resolveStaticVehicleCollision();
 distance+=Math.abs(speed)*dt;
 // The player is free to explore the imported Damoh street network without an artificial grid lock.
 // Traffic obeys the central junction's alternating signal.
 updateSignals(dt);
 // traffic follows streets and stops at red lights
 for(const t of traffic){if(t.driven)continue;const p=t.mesh.position;t.phase+=dt*.35;
  if(t.route){
   // Mapped traffic lights: slow approaching vehicles and stop them during red phase.
   const aNow=t.route[t.segment],bNow=t.route[t.segment+1];
   const routeX=aNow.x+(bNow.x-aNow.x)*t.progress,routeZ=aNow.z+(bNow.z-aNow.z)*t.progress;
   let targetSpeed=t.speed;
   const trafficDirX=(bNow.x-aNow.x)*t.direction;
   const trafficDirZ=(bNow.z-aNow.z)*t.direction;
   const trafficDirLen=Math.hypot(trafficDirX,trafficDirZ)||1;
   const dirX=trafficDirX/trafficDirLen,dirZ=trafficDirZ/trafficDirLen;
   // Follow the player and other traffic ahead in the same lane.
   const playerDX=player.position.x-routeX,playerDZ=player.position.z-routeZ;
   const playerAhead=playerDX*dirX+playerDZ*dirZ;
   const playerSide=playerDX*(-dirZ)+playerDZ*dirX;
   if(playerAhead>0&&playerAhead<17&&Math.abs(playerSide)<2.8){
    const safeGap=4.8+Math.max(0,t.currentSpeed)*.72;
    const followSpeed=THREE.MathUtils.clamp((playerAhead-safeGap)*1.35,0,targetSpeed);
    targetSpeed=Math.min(targetSpeed,followSpeed);
   }
   // Vehicle-to-vehicle gap control prevents traffic bunching and rear-end
   // overlaps, including where two OSM roads feed into the same junction.
   for(const other of traffic){
    if(other===t)continue;
    const ox=other.mesh.position.x-routeX,oz=other.mesh.position.z-routeZ;
    const ahead=ox*dirX+oz*dirZ,side=ox*(-dirZ)+oz*dirX;
    if(ahead>0&&ahead<22&&Math.abs(side)<2.35){
     const gap=5.5+Math.max(0,t.currentSpeed)*.8;
     targetSpeed=Math.min(targetSpeed,THREE.MathUtils.clamp((ahead-gap)*1.15,0,targetSpeed));
    }
   }
   for(const light of damohMapState.trafficSignals){
    const lightDX=light.x-routeX,lightDZ=light.z-routeZ;
    const lightDistance=Math.hypot(lightDX,lightDZ);
    if(lightDistance<18){
     const toward=lightDX*dirX+lightDZ*dirZ;
     if(toward>0){const phase=(signalClock+(light.phaseOffset||0))%24,redPhase=phase<10;
      if(redPhase)targetSpeed=lightDistance<4.5?0:Math.min(targetSpeed,Math.max(0,(lightDistance-4.5)*1.65));
      break;
     }
    }
   }
   t.currentSpeed=THREE.MathUtils.damp(t.currentSpeed,targetSpeed,targetSpeed<t.currentSpeed?4.8:2.5,dt);
   let remaining=t.currentSpeed*dt;
   let guard=0;
   while(remaining>0.0001&&guard++<5){
    const a=t.route[t.segment],b=t.route[t.segment+1];
    const len=Math.hypot(b.x-a.x,b.z-a.z)||1;
    const available=(t.direction>0?1-t.progress:t.progress)*len;
    const step=Math.min(remaining,available);
    t.progress+=t.direction*step/len;
    remaining-=step;
    if(t.progress>=.9999&&t.direction>0){t.segment++;t.progress=0}
    else if(t.progress<=.0001&&t.direction<0){t.segment--;t.progress=1}
    if(t.segment>=t.route.length-1||t.segment<0){
     const endpoint=t.segment>=t.route.length-1?'end':'start';
     const links=damohMapState.roadConnections[t.routeIndex]?.[endpoint]||[];
     if(links.length){
      // Prefer a forward continuation at junctions; allow natural turns,
      // but strongly avoid an immediate U-turn back down the same street.
      const oldRoute=t.route;
      // At an endpoint, t.segment has already advanced outside the route.
      // Derive the incoming vector from the final valid edge, never from an
      // out-of-range route index (which previously caused "reading 'x'").
      const oldA=endpoint==='end'?oldRoute[oldRoute.length-2]:oldRoute[0];
      const oldB=endpoint==='end'?oldRoute[oldRoute.length-1]:oldRoute[1];
      const travelSign=endpoint==='end'?1:-1;
      const incoming={x:(oldB.x-oldA.x)*travelSign,z:(oldB.z-oldA.z)*travelSign};
      const candidates=links.map(link=>{const route=damohMapState.roadNetwork[link.routeIndex],atStart=link.endpoint==='start',next=atStart?route[1]:route[route.length-2],edge=atStart?route[0]:route[route.length-1],dx=next.x-edge.x,dz=next.z-edge.z,len=Math.hypot(dx,dz)||1;return {...link,score:(incoming.x*dx+incoming.z*dz)/len}});
      const forward=candidates.filter(c=>c.score>-.35),pool=forward.length?forward:candidates;
      const straight=pool.filter(c=>c.score>.72),choicePool=straight.length&&Math.random()<.68?straight:pool;
      const link=choicePool[Math.floor(Math.random()*choicePool.length)];
      t.routeIndex=link.routeIndex;t.route=damohMapState.roadNetwork[link.routeIndex];
      if(link.endpoint==='start'){t.direction=1;t.segment=0;t.progress=0}
      else{t.direction=-1;t.segment=t.route.length-2;t.progress=1}
      t.offset=(Math.random()<.5?-1:1)*2.0;
     }else if(endpoint==='end'){t.direction=-1;t.segment=t.route.length-2;t.progress=1}
     else{t.direction=1;t.segment=0;t.progress=0}
    }
   }
   const next=t.route[Math.min(t.segment+1,t.route.length-1)],prev=t.route[t.segment];
   const dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz)||1;
   const px=prev.x+dx*t.progress+(-dz/len)*t.offset,pz=prev.z+dz*t.progress+(dx/len)*t.offset;
   t.mesh.position.set(px,0,pz);t.mesh.rotation.y=Math.atan2(-dx*t.direction,-dz*t.direction);
  }
  t.mesh.userData.wheels.forEach(w=>w.rotation.x-=t.direction*t.currentSpeed*dt/.43);
  const dx=player.position.x-p.x,dz=player.position.z-p.z;
  const dist=Math.hypot(dx,dz);
  if(dist<3.25&&Math.abs(speed)>4&&t.lastHit!==true){
   const impact=Math.abs(speed-t.currentSpeed);
   speed*=impact>12?-.28:.58;
   const sideImpulse=(dx*Math.cos(heading)+dz*Math.sin(heading))>0?1:-1;
   lateralVelocity+=sideImpulse*Math.min(3.2,impact*.16);
   yawRate+=sideImpulse*Math.min(.22,impact*.012);
   t.currentSpeed=Math.max(0,t.currentSpeed*.55);
   t.lastHit=true;collisions++;
   $('toast').textContent='VEHICLE IMPACT';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
  }else if(dist>5){t.lastHit=false}
 }
 // Resolve low-speed contact as well as the high-speed impact handled above.
 // This keeps the player car from ghosting through traffic while manoeuvring.
 const movingVehicleRadius=activeVehicleKind==='bus'?3.0:activeVehicleKind==='bike'?.9:activeVehicleKind==='auto'?1.15:1.48;
 for(const t of traffic){
  if(t.driven)continue;
  const dx=player.position.x-t.mesh.position.x,dz=player.position.z-t.mesh.position.z,d=Math.hypot(dx,dz),minDistance=movingVehicleRadius+1.48;
  if(d>=minDistance)continue;
  const nx=d>.001?dx/d:Math.cos(t.mesh.rotation.y||0),nz=d>.001?dz/d:Math.sin(t.mesh.rotation.y||0);
  player.position.x=t.mesh.position.x+nx*minDistance;player.position.z=t.mesh.position.z+nz*minDistance;
  if(!t.lastHit){
   const impact=Math.abs(speed);
   if(impact>1.2){speed*=.55;lateralVelocity+=Math.sign(nx*Math.cos(heading)+nz*Math.sin(heading)||1)*Math.min(2,impact*.12);yawRate*=.55;collisions++;}
   else{speed=0;lateralVelocity*=.2;yawRate*=.35;}
   t.lastHit=true;
   $('toast').textContent='VEHICLE IMPACT';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
  }
 }
 // Switch between 360-degree chase view and an in-car driver-seat view.
 const viewHeading=heading+cameraYaw;
 if(cameraMode==='driver'&&player===heroVehicle){
  const driverPos=player.localToWorld(new THREE.Vector3(-.48,1.55,.08));
  const driverLook=player.localToWorld(new THREE.Vector3(Math.sin(cameraYaw)*12,1.52+Math.sin(cameraPitch-.48)*5,-Math.cos(cameraYaw)*12));
  camera.position.lerp(driverPos,1-Math.exp(-9*dt));camera.lookAt(driverLook);
 }else{
  // True orbit camera: rotate the camera around a fixed point on the car.
  // The aim point stays attached to the vehicle; never rotate the world or move the aim point with the swipe.
  const orbitRadius=8.6+Math.min(Math.abs(speed)*.018,1.5),horizontalRadius=Math.cos(cameraPitch)*orbitRadius;
  const targetHeight=THREE.MathUtils.lerp(2.12,1.45,THREE.MathUtils.clamp(cameraPitch/.48,0,1));
  const orbitTarget=player.position.clone().add(new THREE.Vector3(0,targetHeight,0));
  const behind=new THREE.Vector3(-Math.sin(viewHeading)*horizontalRadius,Math.sin(cameraPitch)*orbitRadius,Math.cos(viewHeading)*horizontalRadius);
  // A small shoulder offset gives a readable chase view without changing vehicle heading.
  const desired=orbitTarget.clone().add(behind).add(new THREE.Vector3(Math.cos(viewHeading)*.48,0,Math.sin(viewHeading)*.48));
  desired.y+=Math.sin(distance*.035)*Math.min(Math.abs(speed)/1800,.018);
  vehicleCameraDirection.copy(desired).sub(orbitTarget);
  const desiredDistance=vehicleCameraDirection.length();
  vehicleCameraDirection.normalize();
  vehicleCameraRaycaster.set(orbitTarget,vehicleCameraDirection);
  vehicleCameraRaycaster.far=desiredDistance;
  // Scene-wide camera occlusion is the most expensive camera operation. Run it
  // at 30 Hz and interpolate the camera every frame for stable mobile motion.
  if((vehicleCameraRaycastFrame++%2)===0||!Number.isFinite(vehicleCameraSafeDistance)){
   const cameraHits=vehicleCameraRaycaster.intersectObjects(scene.children,true);
   vehicleCameraSafeDistance=desiredDistance;
   for(const hit of cameraHits){
    let node=hit.object,belongsToVehicle=false;
    while(node){if(node===player){belongsToVehicle=true;break;}node=node.parent;}
    if(!belongsToVehicle&&hit.distance>.35){vehicleCameraSafeDistance=Math.max(1.15,hit.distance-.42);break;}
   }
  }
  const safeDistance=Math.min(desiredDistance,vehicleCameraSafeDistance);
  const safePosition=orbitTarget.clone().addScaledVector(vehicleCameraDirection,safeDistance);
  camera.up.set(0,1,0);
  camera.position.lerp(safePosition,1-Math.exp(-6.8*dt));
  camera.lookAt(orbitTarget);
 }
 camera.fov=THREE.MathUtils.damp(camera.fov,66+Math.min(Math.abs(speed)*.12,7),2.8,dt);camera.updateProjectionMatrix();
 // Keep the shadow camera centred on the player: the bus stand is far from world origin.
 sun.position.set(player.position.x-65,player.position.y+105,player.position.z+55);sun.target.position.set(player.position.x,0,player.position.z);sun.target.updateMatrixWorld();
 if(engineOsc&&audioCtx){engineOsc.frequency.setTargetAtTime(32+engineRPM*.018,audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(.012+Math.min(engineRPM/150000,.035),audioCtx.currentTime,.1)}
 hudSpeed.textContent=Math.round(Math.abs(speed)*3.6);hudGear.textContent=speed<-.5?'R':String(currentGear);
 $('distance').textContent=(distance/1000).toFixed(2)+' km';
 // Detect a safe roadside entrance to a nearby mapped public place.
 let nearest=null,nearestDistance=Infinity;
 for(const point of damohMapState.points){if(!['shop','medical','transport','fuel','landmark','leisure'].includes(point.kind))continue;const ex=point.x+12,ez=point.z+12,d=Math.hypot(player.position.x-ex,player.position.z-ez);if(d<nearestDistance){nearestDistance=d;nearest={...point,entranceX:ex,entranceZ:ez}}}
 interiorState.nearest=nearest&&nearestDistance<10&&Math.abs(speed)<1.2?nearest:null;
 interiorPrompt.hidden=!interiorState.nearest;
 if(interiorState.nearest)interiorPrompt.textContent='ENTER • '+interiorState.nearest.name.toUpperCase().slice(0,24);
 
 if(destinationStatus&&activeDestination){
  const dx=activeDestination.x-player.position.x,dz=activeDestination.z-player.position.z,d=Math.hypot(dx,dz);
  if(d<18){
   activeDestination.item.classList.add('discovered');
   activeDestination.item.querySelector('small').textContent='DISCOVERED';
   if(!activeDestination.discovered){
    discoveredCount++;updateExploreTitle();
    discoveredIds.add(String(activeDestination.id));
    try{localStorage.setItem(discoveryKey,JSON.stringify([...discoveredIds]));}catch{}
   }
   $('toast').textContent='LOCATION DISCOVERED';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop');
   destinationStatus.textContent='DISCOVERED: '+activeDestination.name;
   activeDestination=null;if(destinationMarker)destinationMarker.visible=false;if(destinationArrow)destinationArrow.style.opacity='0';
  }else{
  destinationStatus.textContent=activeDestination.name+' • '+(d<1000?Math.round(d)+' m':(d/1000).toFixed(2)+' km')+' STRAIGHT-LINE';
  if(destinationArrow){const bearing=Math.atan2(dx,-dz);destinationArrow.style.transform='rotate('+(bearing-heading)+'rad)';destinationArrow.style.opacity='1';}
  if(destinationMarker){destinationMarker.position.set(activeDestination.x,Math.sin(performance.now()*.003)*.18,activeDestination.z);destinationMarker.rotation.y+=dt*.65;}
  }
 }else if(destinationArrow){destinationArrow.style.opacity='0';}
 updateNavigationMap();renderer.render(scene,camera);
 fpsFrames++;
 const fpsNow=performance.now();if(fpsNow-lastFpsCheck>=2200){const fps=fpsFrames*1000/(fpsNow-lastFpsCheck);if(fps<29&&renderScale>.78){renderScale=Math.max(.78,renderScale-.08);applyRenderSize()}else if(fps>50&&renderScale<1){renderScale=Math.min(1,renderScale+.04);applyRenderSize()}fpsFrames=0;lastFpsCheck=fpsNow}
 requestAnimationFrame(loop);
 }catch(error){
  console.error('Street Racer game loop failed:',error);
  started=false;
  const menu=$('menu');
  menu.style.display='grid';
  menu.classList.remove('hidden');
  menu.removeAttribute('aria-hidden');
  const panel=menu.querySelector('.panel');
  if(panel)panel.innerHTML='<p class="eyebrow">GAME ERROR</p><h1>COULD NOT START</h1><p id="game-error-message"></p><button id="retry-start">TRY AGAIN</button>';
  const msg=$('game-error-message');if(msg)msg.textContent=error?.message||String(error);
  const retry=$('retry-start');if(retry)retry.addEventListener('click',()=>location.reload());
 }
}
camera.position.set(0,7.2,13);camera.lookAt(0,1,-8);renderer.render(scene,camera);
// The player can enter only after the city and graphics warm-up have completed.
window.__streetRacerPendingStart=false;
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyRenderSize()});
document.addEventListener('visibilitychange',()=>{gameHidden=document.hidden;if(gameHidden){if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});return}if(started&&!contextLost){clock.start();lastFpsCheck=performance.now();fpsFrames=0;requestAnimationFrame(loop)}});
