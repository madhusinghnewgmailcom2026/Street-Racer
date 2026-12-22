import { loadDamohCity } from './damoh-map.js';
import * as THREE from 'three';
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
let cameraYaw=0,cameraPitch=.48,lookPointer=null,lastLookX=0,lastLookY=0,lastTapAt=0;
const lookHint=document.createElement('div');
lookHint.id='camera-look-hint';
lookHint.textContent='DRAG SCREEN TO LOOK AROUND';
document.body.appendChild(lookHint);
canvas.addEventListener('pointerdown',event=>{
 if(event.pointerType==='mouse'&&event.button!==0)return;
 lookPointer=event.pointerId;lastLookX=event.clientX;lastLookY=event.clientY;
 try{canvas.setPointerCapture(event.pointerId)}catch{}
 const now=Date.now();
 if(now-lastTapAt<320){cameraYaw=0;cameraPitch=.48;lookHint.textContent='CAMERA RESET'}
 lastTapAt=now;
});
canvas.addEventListener('pointermove',event=>{
 if(lookPointer!==event.pointerId)return;
 const dx=event.clientX-lastLookX,dy=event.clientY-lastLookY;
 lastLookX=event.clientX;lastLookY=event.clientY;
 cameraYaw-=dx*.006;
 cameraPitch=THREE.MathUtils.clamp(cameraPitch+dy*.004,.12,1.18);
 lookHint.textContent='360° FREE LOOK';
});
const stopCameraLook=event=>{if(lookPointer===event.pointerId)lookPointer=null};
canvas.addEventListener('pointerup',stopCameraLook);
canvas.addEventListener('pointercancel',stopCameraLook);
canvas.addEventListener('lostpointercapture',stopCameraLook);

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x9fc9e4); scene.fog=new THREE.Fog(0x9fc9e4,90,430);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,900);
const isMobile=matchMedia('(max-width: 700px)').matches;
const renderer=new THREE.WebGLRenderer({canvas,antialias:!isMobile,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false});
let renderScale=isMobile ? 0.85 : 1;
function applyRenderSize(){renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile?1.15:1.5)*renderScale);renderer.setSize(innerWidth,innerHeight,false)}
applyRenderSize();
let contextLost=false,gameHidden=document.hidden,lastFpsCheck=performance.now(),fpsFrames=0;
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;started=false;mapNotice.textContent='GRAPHICS PAUSED • REOPEN GAME AFTER DEVICE RECOVERS';mapNotice.classList.remove('map-ready')});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;mapNotice.textContent='GRAPHICS RESTORED • TAP START DRIVING';mapNotice.classList.remove('map-ready');renderer.setSize(innerWidth,innerHeight);renderer.render(scene,camera)});
renderer.shadowMap.enabled=!isMobile; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.1;
scene.add(new THREE.HemisphereLight(0xd9efff,0x59614b,2.1));
const sun=new THREE.DirectionalLight(0xfff0d6,2.7); sun.position.set(-80,140,80); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;scene.add(sun);
const mat=(c,m=0,r=.7)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const asphalt=mat(0x343a40,0,.92), concrete=mat(0xb9b7ad), white=mat(0xf4f0df), yellow=mat(0xe7bd43), grass=mat(0x58764b), glass=mat(0x243e50,.3,.22);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),grass); ground.rotation.x=-Math.PI/2;ground.position.y=-.18;scene.add(ground);
const roadGroup=new THREE.Group();scene.add(roadGroup);
function road(x,z,w,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.16,d),asphalt);m.position.set(x,-.06,z);m.receiveShadow=true;roadGroup.add(m)}
// Damoh city map: load real OpenStreetMap roads and building footprints.
// Keep the previous procedural city only as an offline fallback.
const buildings=[];
const damohMapState={loaded:false,error:null,roadNetwork:[],roadConnections:[],trafficSignals:[],buildingCollision:[]};
const mapNotice=document.createElement('div');mapNotice.id='city-map-status';mapNotice.textContent='LOADING DAMOH CITY MAP…';document.body.appendChild(mapNotice);
loadDamohCity(scene,THREE).then(result=>{
 damohMapState.loaded=true;
 damohMapState.roadNetwork=result.roadNetwork||[];
 damohMapState.roadConnections=result.roadConnections||[];
 damohMapState.trafficSignals=result.trafficSignals||[];
 damohMapState.buildingCollision=result.buildingCollision||[];
 if(typeof spawnDamohTraffic==='function')spawnDamohTraffic();
 mapNotice.textContent='DAMOH • OPENSTREETMAP DATA';
 mapNotice.classList.add('map-ready');
 console.info('Damoh map loaded:',result);
}).catch(error=>{
 damohMapState.error=error;
 mapNotice.textContent='DAMOH MAP OFFLINE • CONNECT TO INTERNET';
 console.warn('Damoh OSM map could not load:',error);
 // A minimal road grid keeps the game playable if the free map service is unavailable.
 for(let n=-3;n<=3;n++){const p=n*90;road(p,0,13,700);road(0,p,700,13)}
});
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
function tree(x,z){const g=new THREE.Group();g.position.set(x,0,z);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,2.5,7),mat(0x60442b));trunk.position.y=1.25;g.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(2.1,9,8),mat(0x2f633c));crown.position.y=3.5;crown.scale.y=1.2;crown.castShadow=true;g.add(crown);scene.add(g);props.push(g)}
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
$('horn').addEventListener('pointerdown',e=>{e.preventDefault();honk()});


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
 part(new THREE.BoxGeometry(2.02,.66,4.28),paint,0,.82,0);
 part(new THREE.BoxGeometry(1.94,.2,1.18),paint,0,1.2,-1.48);
 part(new THREE.BoxGeometry(1.94,.22,1.12),paint,0,1.18,1.48);
 part(new THREE.BoxGeometry(1.78,.78,2.22),paint,0,1.48,.12);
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
const player=makeHyundaiCreta();player.position.set(0,0,0);scene.add(player);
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
function setHeadlights(on){headlightsOn=on;player.userData.headBeams.forEach(light=>{light.intensity=on?3.2:0});lightButton.textContent=on?'HEADLIGHTS ON':'HEADLIGHTS OFF';}
lightButton.addEventListener('click',()=>setHeadlights(!headlightsOn));
const pauseButton=document.createElement('button');pauseButton.id='pause-toggle';pauseButton.type='button';pauseButton.textContent='PAUSE';pauseButton.setAttribute('aria-label','Pause or resume driving');document.body.appendChild(pauseButton);
const recoverButton=document.createElement('button');recoverButton.id='recover-car';recoverButton.type='button';recoverButton.textContent='RESET CAR';recoverButton.setAttribute('aria-label','Recover car to starting point');document.body.appendChild(recoverButton);
pauseButton.addEventListener('click',()=>{if(!started){start();return}started=false;pauseButton.textContent='RESUME';for(const key of Object.keys(keys))keys[key]=false;if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});});
recoverButton.addEventListener('click',()=>{speed=0;heading=0;lateralVelocity=0;yawRate=0;steeringAngle=0;bodyRoll=0;bodyPitch=0;suspensionCompression.fill(0);suspensionVelocity.fill(0);for(const key of Object.keys(keys))keys[key]=false;player.position.set(0,0,0);player.rotation.set(0,0,0);cameraYaw=0;cameraPitch=.48;distance=0;currentGear=1;engineRPM=850;gearShiftTimer=0;});
cameraModeButton.addEventListener('click',()=>{cameraMode=cameraMode==='chase'?'driver':'chase';cameraModeButton.textContent=cameraMode==='driver'?'CHASE VIEW':'DRIVER VIEW';cameraYaw=0;cameraPitch=.48;lookHint.textContent=cameraMode==='driver'?'DRIVER SEAT • DRAG TO LOOK':'DRAG SCREEN TO LOOK AROUND'});
const traffic=[];const trafficColors=[0xd94432,0xe6e0d2,0x30383f,0xb7a52f,0x288b65,0x8d70a8];
function spawnDamohTraffic(){
 if(traffic.length||!damohMapState.roadNetwork.length)return;
 const routes=damohMapState.roadNetwork.filter(route=>route.length>3);
 for(let i=0;i<22&&routes.length;i++){
  const route=routes[Math.floor(Math.random()*routes.length)];
  const segment=Math.floor(Math.random()*(route.length-1));
  const progress=Math.random();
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
const keys={};let steer=0,steeringAngle=0,speed=0,heading=0,lateralVelocity=0,yawRate=0,started=false,clock=new THREE.Clock(),distance=0,collisions=0,bodyRoll=0,bodyPitch=0,suspensionPhase=0;
// Four-corner Creta-inspired vehicle parameters. Estimates for gameplay tuning, not OEM calibration.
const vehiclePhysics={mass:1650,yawInertia:2850,wheelbase:2.8,frontAxle:1.18,rearAxle:1.62,track:2.08,cgHeight:.55,frontCorneringPerWheel:38000,rearCorneringPerWheel:41000,tyreMu:.92,drag:.42,rollingResistance:180,springRate:26000};
const suspensionCompression=[0,0,0,0],suspensionVelocity=[0,0,0,0],wheelNormalLoads=[0,0,0,0];
// Six-speed automatic drivetrain: approximate Creta-class SUV ratios, not OEM calibration.
const forwardGears=[3.60,2.09,1.48,1.00,.75,.62],reverseGearRatio=3.20,finalDrive=4.10,drivetrainEfficiency=.86,wheelRadius=.43;
let currentGear=1,engineRPM=850,gearShiftTimer=0;
const hudSpeed=$('speed'), hudGear=$('gear');
function start(e){
 if(e){e.preventDefault();e.stopPropagation()}
 if(started)return;
 started=true;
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
function setKey(k,v){keys[k]=v}
for(const [id,k] of [['up','ArrowUp'],['down','ArrowDown'],['left','ArrowLeft'],['right','ArrowRight']]){
 const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();setKey(k,true);el.setPointerCapture(e.pointerId)});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>setKey(k,false));
}
addEventListener('keydown',e=>{setKey(e.key,true);if(e.key==='Enter'&&!started)start();if(e.key.toLowerCase()==='l')setHeadlights(!headlightsOn)});
addEventListener('keyup',e=>setKey(e.key,false));
const startButton=$('start');
const menuElement=$('menu');
// Use native click/touch handlers as well as pointer events for mobile browsers/WebViews.
window.__streetRacerStart=start;

startButton.ontouchend=start;
startButton.addEventListener('pointerup',start,{passive:false});
menuElement.addEventListener('click',event=>{
 if(event.target.closest('#start'))start(event);
});
function loop(){try{if(!started||gameHidden||contextLost)return;const rawDt=clock.getDelta(),dt=Math.min(rawDt,.025);
 const forward=keys.ArrowUp||keys.w, back=keys.ArrowDown||keys.s, left=keys.ArrowLeft||keys.a,right=keys.ArrowRight||keys.d;
 const accelerating=forward&&speed>-.8;
 const reversing=back&&speed<.8;
 const braking=(back&&speed>.8)||(forward&&speed<-.8);
 const steeringInput=(right?1:0)-(left?1:0);
 const speedFactor=THREE.MathUtils.clamp(Math.abs(speed)/42,0,1);
 const maxSteerAngle=THREE.MathUtils.lerp(.48,.045,speedFactor);
 gearShiftTimer=Math.max(0,gearShiftTimer-dt);
 const throttle=accelerating||reversing?1:0;
 const wheelRPM=Math.abs(speed)/wheelRadius*60/(2*Math.PI);
 let selectedRatio=speed<-.5?reverseGearRatio:forwardGears[currentGear-1];
 engineRPM=Math.max(850,wheelRPM*selectedRatio*finalDrive+throttle*950*(1-THREE.MathUtils.clamp(Math.abs(speed)/7,0,1)));
 if(gearShiftTimer<=0&&speed>2&&engineRPM>5100&&currentGear<6){currentGear++;gearShiftTimer=.38}
 else if(gearShiftTimer<=0&&currentGear>1&&engineRPM<1850){currentGear--;gearShiftTimer=.32}
 selectedRatio=speed<-.5?reverseGearRatio:forwardGears[currentGear-1];
 engineRPM=Math.max(850,wheelRPM*selectedRatio*finalDrive+throttle*950*(1-THREE.MathUtils.clamp(Math.abs(speed)/7,0,1)));
 const engineTorque=engineRPM<2400?205+40*THREE.MathUtils.clamp((engineRPM-850)/1550,0,1):245-55*THREE.MathUtils.clamp((engineRPM-2400)/2800,0,1);
 steeringAngle=THREE.MathUtils.damp(steeringAngle,steeringInput*maxSteerAngle,7.5,dt);
 // Engine torque passes through the selected automatic gear and final drive.
 const driveForce=engineTorque*selectedRatio*finalDrive*drivetrainEfficiency/wheelRadius;
 const reverseForce=engineTorque*reverseGearRatio*finalDrive*drivetrainEfficiency/wheelRadius*.48;
 const engineForce=accelerating?driveForce*(1-speedFactor*.12):reversing?-reverseForce*(1-speedFactor*.2):0;
 // Longitudinal force balance: engine/brake force, aerodynamic drag and rolling resistance.
 const tyreLongitudinalLimit=vehiclePhysics.mass*9.81*vehiclePhysics.tyreMu*.94;
 const tractionLimitedEngineForce=THREE.MathUtils.clamp(engineForce,-tyreLongitudinalLimit*.72,tyreLongitudinalLimit*.72);
 // Brake force is capped by available tyre-road grip to avoid impossible stopping forces.
 const brakeForce=braking?Math.min(10500,tyreLongitudinalLimit*.88)*Math.sign(speed):0;
 const dragForce=vehiclePhysics.drag*speed*Math.abs(speed);
 const rollingForce=Math.abs(speed)>.12?vehiclePhysics.rollingResistance*Math.sign(speed):0;
 const longitudinalAcceleration=(tractionLimitedEngineForce-brakeForce-dragForce-rollingForce)/vehiclePhysics.mass;
 speed+=longitudinalAcceleration*dt;
 if(!accelerating&&!braking&&Math.abs(speed)<.18)speed=0;
 speed=THREE.MathUtils.clamp(speed,-8,42);
 // Four independent tyre contact patches: each wheel gets its own slip angle,
 // vertical load, friction limit and suspension response.
 const vx=speed,vy=lateralVelocity,r=yawRate;
 const safeVx=Math.abs(vx)<2.2?Math.sign(vx||1)*2.2:vx;
 const staticFrontLoad=vehiclePhysics.mass*9.81*vehiclePhysics.rearAxle/vehiclePhysics.wheelbase;
 const staticRearLoad=vehiclePhysics.mass*9.81*vehiclePhysics.frontAxle/vehiclePhysics.wheelbase;
 const longitudinalLoadTransfer=vehiclePhysics.mass*longitudinalAcceleration*vehiclePhysics.cgHeight/vehiclePhysics.wheelbase;
 const frontAxleLoad=Math.max(500,staticFrontLoad-longitudinalLoadTransfer);
 const rearAxleLoad=Math.max(500,staticRearLoad+longitudinalLoadTransfer);
 const lateralLoadTransfer=vehiclePhysics.mass*(yawRate*vx)*vehiclePhysics.cgHeight/vehiclePhysics.track;
 const frontWheelForces=[],rearWheelForces=[];
 let totalLateralForce=0,yawMoment=0;
 for(let i=0;i<4;i++){
  const front=(i===0||i===2),left=(i===0||i===1);
  const x=left?-vehiclePhysics.track/2:vehiclePhysics.track/2;
  const axleDistance=front?vehiclePhysics.frontAxle:-vehiclePhysics.rearAxle;
  const axleBase=(front?frontAxleLoad:rearAxleLoad)/2;
  const axleTransfer=lateralLoadTransfer*(front?.55:.45)*.5;
  const normalLoad=Math.max(180,axleBase+(left?axleTransfer:-axleTransfer));
  wheelNormalLoads[i]=normalLoad;
  let wheelSteer=0;
  if(front&&Math.abs(steeringAngle)>.0001){
   const radius=vehiclePhysics.wheelbase/Math.tan(Math.abs(steeringAngle));
   const inside=Math.sign(steeringAngle)===Math.sign(x);
   wheelSteer=Math.sign(steeringAngle)*Math.atan(vehiclePhysics.wheelbase/Math.max(1.1,radius+(inside?-vehiclePhysics.track/2:vehiclePhysics.track/2)));
  }
  const wheelLateralVelocity=vy+axleDistance*r;
  const slipAngle=wheelSteer-Math.atan2(wheelLateralVelocity,safeVx);
  const cornering=front?vehiclePhysics.frontCorneringPerWheel:vehiclePhysics.rearCorneringPerWheel;
  const lateralForce=THREE.MathUtils.clamp(cornering*slipAngle,-vehiclePhysics.tyreMu*normalLoad,vehiclePhysics.tyreMu*normalLoad);
  if(front)frontWheelForces.push(lateralForce);else rearWheelForces.push(lateralForce);
  totalLateralForce+=lateralForce;
  yawMoment+=axleDistance*lateralForce;
  // A spring-damper response converts each corner's changing tyre load into suspension travel.
  const staticCornerLoad=(front?staticFrontLoad:staticRearLoad)/2;
  const targetCompression=THREE.MathUtils.clamp((normalLoad-staticCornerLoad)/vehiclePhysics.springRate,-.035,.055);
  const springAcceleration=(targetCompression-suspensionCompression[i])*115-suspensionVelocity[i]*17;
  suspensionVelocity[i]+=springAcceleration*dt;
  suspensionCompression[i]=THREE.MathUtils.clamp(suspensionCompression[i]+suspensionVelocity[i]*dt,-.04,.06);
 }
 const lateralAcceleration=totalLateralForce/vehiclePhysics.mass-yawRate*vx;
 const yawAcceleration=yawMoment/vehiclePhysics.yawInertia;
 lateralVelocity+=lateralAcceleration*dt;
 yawRate+=yawAcceleration*dt;
 yawRate=THREE.MathUtils.clamp(yawRate,-1.8,1.8);
 if(Math.abs(vx)<1){lateralVelocity*=Math.exp(-3.8*dt);yawRate*=Math.exp(-4.5*dt)}
 heading+=yawRate*dt;
 const wheelbase=vehiclePhysics.wheelbase;
 const indicatorOn=Math.abs(steeringInput)>.1&&Math.sin(performance.now()*.012)>0;
 player.userData.indicators.forEach(light=>{light.material.emissive.setHex(indicatorOn?0xff8a12:0x000000);light.material.emissiveIntensity=indicatorOn?2.2:0});
 steeringAssembly.rotation.z=THREE.MathUtils.damp(steeringAssembly.rotation.z,-steeringAngle*1.35,9,dt);
 needlePivot.rotation.z=-Math.min(Math.abs(speed)/42,1)*2.25;
 const rollTarget=-steeringInput*Math.min(Math.abs(speed)/42,1)*.075;
 const pitchTarget=braking?.035:accelerating?-.018:0;
 bodyRoll=THREE.MathUtils.damp(bodyRoll,rollTarget,5.5,dt);bodyPitch=THREE.MathUtils.damp(bodyPitch,pitchTarget,4.2,dt);
 suspensionPhase+=dt*(5+Math.abs(speed)*.22);
 player.rotation.y=-heading;player.rotation.z=bodyRoll;player.rotation.x=bodyPitch+Math.sin(suspensionPhase)*Math.min(Math.abs(speed)/42,.65)*.003;player.position.y=THREE.MathUtils.damp(player.position.y,Math.max(0,(suspensionCompression[0]+suspensionCompression[1]+suspensionCompression[2]+suspensionCompression[3])*.22),7,dt);player.userData.wheels.forEach((w,index)=>{w.rotation.x-=speed*dt/.43;w.position.y=.48+suspensionCompression[index]});player.userData.frontWheels.forEach(w=>{if(Math.abs(steeringAngle)<.001){w.rotation.y=THREE.MathUtils.damp(w.rotation.y,0,8,dt);return;}const radius=wheelbase/Math.tan(Math.abs(steeringAngle));const inside=Math.sign(steeringAngle)===Math.sign(w.position.x);const track=2.08;const wheelAngle=Math.atan(wheelbase/Math.max(1.1,radius+(inside?-track/2:track/2)));const target=-Math.sign(steeringAngle)*wheelAngle;w.rotation.y=THREE.MathUtils.damp(w.rotation.y,target,9,dt)});player.userData.tailLights.forEach(l=>{const m=l.material;m.emissive.setHex(braking?0xff1717:0x240000);m.emissiveIntensity=braking?1.8:.25});player.position.x+=(Math.sin(heading)*speed+Math.cos(heading)*lateralVelocity)*dt;player.position.z+=(-Math.cos(heading)*speed+Math.sin(heading)*lateralVelocity)*dt;resolveBuildingCollision();distance+=Math.hypot(speed,lateralVelocity)*dt;
 // The player is free to explore the imported Damoh street network without an artificial grid lock.
 // Traffic obeys the central junction's alternating signal.
 updateSignals(dt);
 // traffic follows streets and stops at red lights
 for(const t of traffic){const p=t.mesh.position;t.phase+=dt*.35;
  if(t.route){
   // Mapped traffic lights: slow approaching vehicles and stop them during red phase.
   const aNow=t.route[t.segment],bNow=t.route[t.segment+1];
   const routeX=aNow.x+(bNow.x-aNow.x)*t.progress,routeZ=aNow.z+(bNow.z-aNow.z)*t.progress;
   let targetSpeed=t.speed;
   for(const light of damohMapState.trafficSignals){
    const lightDistance=Math.hypot(light.x-routeX,light.z-routeZ);
    if(lightDistance<18){
     const segX=(bNow.x-aNow.x)*t.direction,segZ=(bNow.z-aNow.z)*t.direction;
     const toward=(light.x-routeX)*segX+(light.z-routeZ)*segZ;
     if(toward>0){const phase=(signalClock+(light.phaseOffset||0))%24,redPhase=phase<10;
      if(redPhase)targetSpeed=lightDistance<4.5?0:Math.min(targetSpeed,Math.max(0,(lightDistance-4.5)*1.65));
      break;
     }
    }
   }
   t.currentSpeed=THREE.MathUtils.damp(t.currentSpeed,targetSpeed,3.2,dt);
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
      const link=links[Math.floor(Math.random()*links.length)];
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
  const dist=p.distanceTo(player.position);if(dist<3.1&&Math.abs(speed)>4&&t.lastHit!==true){speed*=-.35;t.lastHit=true;collisions++;$('toast').textContent='COLLISION';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop')}else if(dist>5){t.lastHit=false}
 }
 // Switch between 360-degree chase view and an in-car driver-seat view.
 const viewHeading=heading+cameraYaw;
 if(cameraMode==='driver'){
  const driverPos=player.localToWorld(new THREE.Vector3(-.48,1.55,.08));
  const driverLook=player.localToWorld(new THREE.Vector3(Math.sin(cameraYaw)*12,1.52+Math.sin(cameraPitch-.48)*5,-Math.cos(cameraYaw)*12));
  camera.position.lerp(driverPos,1-Math.exp(-9*dt));camera.lookAt(driverLook);
 }else{
  const orbitRadius=15,horizontalRadius=Math.cos(cameraPitch)*orbitRadius;
  const behind=new THREE.Vector3(-Math.sin(viewHeading)*horizontalRadius,Math.sin(cameraPitch)*orbitRadius,Math.cos(viewHeading)*horizontalRadius);
  const desired=player.position.clone().add(behind);desired.y+=Math.sin(distance*.08)*Math.min(Math.abs(speed)/900,.045);camera.position.lerp(desired,1-Math.exp(-4.2*dt));
  const look=player.position.clone().add(new THREE.Vector3(Math.sin(viewHeading)*8,1.6+Math.sin(distance*.08)*Math.min(Math.abs(speed)/1300,.025),-Math.cos(viewHeading)*8));camera.lookAt(look);
 }
 camera.fov=THREE.MathUtils.damp(camera.fov,66+Math.min(Math.abs(speed)*.18,8),3,dt);camera.updateProjectionMatrix();
 if(engineOsc&&audioCtx){engineOsc.frequency.setTargetAtTime(32+engineRPM*.018,audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(.012+Math.min(engineRPM/150000,.035),audioCtx.currentTime,.1)}
 hudSpeed.textContent=Math.round(Math.abs(speed)*3.6);hudGear.textContent=speed<-.5?'R':String(currentGear);
 $('distance').textContent=(distance/1000).toFixed(2)+' km';
 renderer.render(scene,camera);
 fpsFrames++;
 const fpsNow=performance.now();if(fpsNow-lastFpsCheck>=2200){const fps=fpsFrames*1000/(fpsNow-lastFpsCheck);if(isMobile){if(fps<34&&renderScale>.62){renderScale=Math.max(.62,renderScale-.1);applyRenderSize()}else if(fps>54&&renderScale<.85){renderScale=Math.min(.85,renderScale+.05);applyRenderSize()}}fpsFrames=0;lastFpsCheck=fpsNow}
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
// Honour a tap made while the city scene was still being constructed.
if(window.__streetRacerPendingStart){window.__streetRacerPendingStart=false;start();}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyRenderSize()});
document.addEventListener('visibilitychange',()=>{gameHidden=document.hidden;if(gameHidden){if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});return}if(started&&!contextLost){clock.start();lastFpsCheck=performance.now();fpsFrames=0;requestAnimationFrame(loop)}});
