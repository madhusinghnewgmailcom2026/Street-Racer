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
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x9fc9e4); scene.fog=new THREE.Fog(0x9fc9e4,90,430);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,900);
const isMobile=matchMedia('(max-width: 700px)').matches;
const renderer=new THREE.WebGLRenderer({canvas,antialias:!isMobile,powerPreference:'default',failIfMajorPerformanceCaveat:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=!isMobile; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.1;
scene.add(new THREE.HemisphereLight(0xd9efff,0x59614b,2.1));
const sun=new THREE.DirectionalLight(0xfff0d6,2.7); sun.position.set(-80,140,80); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;scene.add(sun);
const mat=(c,m=0,r=.7)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const asphalt=mat(0x343a40,0,.92), concrete=mat(0xb9b7ad), white=mat(0xf4f0df), yellow=mat(0xe7bd43), grass=mat(0x58764b), glass=mat(0x243e50,.3,.22);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),grass); ground.rotation.x=-Math.PI/2;ground.position.y=-.18;scene.add(ground);
const roadGroup=new THREE.Group();scene.add(roadGroup);
function road(x,z,w,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.16,d),asphalt);m.position.set(x,-.06,z);m.receiveShadow=true;roadGroup.add(m)}
// City street grid: wide avenues, intersections and sidewalks
for(let n=-4;n<=4;n++){let p=n*90; road(p,0,15,900);road(0,p,900,15);
 for(let s of [-1,1]){const sw=new THREE.Mesh(new THREE.BoxGeometry(2,.25,900),concrete);sw.position.set(p+s*9,.02,0);roadGroup.add(sw);const sh=new THREE.Mesh(new THREE.BoxGeometry(900,.25,2),concrete);sh.position.set(0,.02,p+s*9);roadGroup.add(sh)}
 for(let k=-4;k<=4;k++){let z=k*90; for(let x of [-3.7,3.7]){let dash=new THREE.Mesh(new THREE.BoxGeometry(.16,.025,5),white);dash.position.set(p+x,.04,z+12);roadGroup.add(dash)}}
 for(let k=-4;k<=4;k++){let x=k*90;for(let z of [-3.7,3.7]){let dash=new THREE.Mesh(new THREE.BoxGeometry(5,.025,.16),white);dash.position.set(x,.04,p+z+12);roadGroup.add(dash)}}
}
// buildings on city blocks, varied heights, windows and roofs
const buildings=[];
for(let gx=-4;gx<=4;gx++)for(let gz=-4;gz<=4;gz++){
 if(Math.abs(gx)<=0&&Math.abs(gz)<=0)continue;
 for(let sx of [-1,1])for(let sz of [-1,1]){
  const x=gx*90+sx*(22+Math.random()*8), z=gz*90+sz*(22+Math.random()*8);
  const w=15+Math.random()*13,d=15+Math.random()*13,h=10+Math.random()*48;
  const colors=[0xc8b9a1,0x9daeb4,0xd4d0c5,0x8b9b9f,0xb7a58f];
  const b=new THREE.Group();b.position.set(x,0,z);
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(colors[Math.floor(Math.random()*colors.length)]));body.position.y=h/2;body.castShadow=true;body.receiveShadow=true;b.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(w+0.5,.6,d+0.5),mat(0x5c6264));roof.position.y=h+.25;b.add(roof);
  const winmat=mat(0x42677a,.25,.35);
  for(let y=3;y<h-1;y+=4)for(let xx=-w/2+2;xx<w/2-1;xx+=3.8){
   for(let side of [-1,1]){const win=new THREE.Mesh(new THREE.BoxGeometry(1.35,1.6,.08),winmat);win.position.set(xx,y,side*(d/2+.045));b.add(win)}
  }
  scene.add(b);buildings.push(b);
 }
}
// trees, streetlights, signs
const props=[];
function tree(x,z){const g=new THREE.Group();g.position.set(x,0,z);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,2.5,7),mat(0x60442b));trunk.position.y=1.25;g.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(2.1,9,8),mat(0x2f633c));crown.position.y=3.5;crown.scale.y=1.2;crown.castShadow=true;g.add(crown);scene.add(g);props.push(g)}
for(let p=-360;p<=360;p+=30)for(let s of [-1,1]){tree(p+s*13,42);tree(42,p+s*13)}
function makeCar(color=0x167ac0,player=false){
 const g=new THREE.Group(), bodyMat=mat(color,.55,.27);
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.62,4.35),bodyMat);body.position.y=.85;body.castShadow=true;g.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(1.9,.22,1.2),bodyMat);hood.position.set(0,1.18,-1.35);g.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.78,2.05),glass);cabin.position.set(0,1.48,.25);g.add(cabin);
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

const player=makeCar(0x167ee7,true);player.position.set(0,0,0);scene.add(player);
const traffic=[];const trafficColors=[0xd94432,0xe6e0d2,0x30383f,0xb7a52f,0x288b65,0x8d70a8];
for(let i=0;i<32;i++){let car=makeCar(trafficColors[i%trafficColors.length]);let axis=i%2?'x':'z',direction=i%4<2?1:-1,lane=direction>0?-4:4,pos=(Math.random()-.5)*700;car.position.set(axis==='x'?pos:lane,0,axis==='z'?pos:lane);car.rotation.y=axis==='z'?(direction>0?Math.PI:0):(direction>0?-Math.PI/2:Math.PI/2);scene.add(car);traffic.push({mesh:car,axis,direction,lane,speed:8+Math.random()*13,currentSpeed:8+Math.random()*13,phase:Math.random()*6.28})}
const keys={};let steer=0,speed=0,heading=0,started=false,clock=new THREE.Clock(),distance=0,collisions=0,bodyRoll=0,bodyPitch=0,suspensionPhase=0;
const hudSpeed=$('speed'), hudGear=$('gear');
function start(e){
 if(e){e.preventDefault();e.stopPropagation()}
 if(started)return;
 started=true;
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
addEventListener('keydown',e=>{setKey(e.key,true);if(e.key==='Enter'&&!started)start()});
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
function loop(){try{if(!started)return;const dt=Math.min(clock.getDelta(),.04);
 const forward=keys.ArrowUp||keys.w, back=keys.ArrowDown||keys.s, left=keys.ArrowLeft||keys.a,right=keys.ArrowRight||keys.d;
 const accelerating=forward?1:0, braking=back?1:0;
 speed=THREE.MathUtils.damp(speed,accelerating?42:braking?-8:0,accelerating?1.35:braking?3.5:0.7,dt);
 if(Math.abs(speed)>1){const turn=(right?1:0)-(left?1:0);heading+=turn*dt*(.85+Math.abs(speed)/45)*Math.sign(speed); }
 const steeringInput=(right?1:0)-(left?1:0);
 const rollTarget=-steeringInput*Math.min(Math.abs(speed)/42,1)*.075;
 const pitchTarget=braking?.035:accelerating?-.018:0;
 bodyRoll=THREE.MathUtils.damp(bodyRoll,rollTarget,5.5,dt);bodyPitch=THREE.MathUtils.damp(bodyPitch,pitchTarget,4.2,dt);
 suspensionPhase+=dt*(5+Math.abs(speed)*.22);
 player.rotation.y=heading;player.rotation.z=bodyRoll;player.rotation.x=bodyPitch+Math.sin(suspensionPhase)*Math.min(Math.abs(speed)/42,.65)*.006;player.position.y= Math.abs(speed)>2?Math.abs(Math.sin(suspensionPhase*1.7))*.025*Math.min(Math.abs(speed)/35,1):0;player.userData.wheels.forEach(w=>w.rotation.x-=speed*dt/.43);player.userData.frontWheels.forEach(w=>w.rotation.y=((right?1:0)-(left?1:0))*.38);player.userData.tailLights.forEach(l=>{const m=l.material;m.emissive.setHex(braking?0xff1717:0x240000);m.emissiveIntensity=braking?1.8:.25});player.position.x+=Math.sin(heading)*speed*dt;player.position.z-=Math.cos(heading)*speed*dt;distance+=Math.abs(speed)*dt;
 // Soft road-edge guidance on the city grid
 const nearestX=Math.round(player.position.x/90)*90,nearestZ=Math.round(player.position.z/90)*90;
 const dx=Math.abs(player.position.x-nearestX),dz=Math.abs(player.position.z-nearestZ);
 const onVertical=dx<7.5,onHorizontal=dz<7.5;
 if(!onVertical&&!onHorizontal){speed*=.975;}
 // Traffic obeys the central junction's alternating signal.
 updateSignals(dt);
 // traffic follows streets and stops at red lights
 for(const t of traffic){const p=t.mesh.position;t.phase+=dt*.35;
  const redForThisRoad=t.axis==='z'?!verticalGreen:verticalGreen;
  const coordinate=t.axis==='z'?p.z:p.x;
  const distanceToStop=t.direction>0?(-19-coordinate):(coordinate-19);
  const inApproach=distanceToStop>-15&&distanceToStop<18;
  const targetSpeed=redForThisRoad&&inApproach?0:t.speed;
  t.currentSpeed=THREE.MathUtils.damp(t.currentSpeed,targetSpeed,targetSpeed===0?4.5:2.2,dt);
  if(redForThisRoad&&distanceToStop>=-1&&distanceToStop<0){if(t.axis==='z')p.z=t.direction>0?-19:19;else p.x=t.direction>0?-19:19;t.currentSpeed=0}
  if(t.axis==='z'){p.z+=t.direction*t.currentSpeed*dt;if(Math.abs(p.z-player.position.z)>430)p.z=player.position.z-t.direction*(430+Math.random()*120);p.x=t.lane+Math.sin(t.phase)*.18;}
  else{p.x+=t.direction*t.currentSpeed*dt;if(Math.abs(p.x-player.position.x)>430)p.x=player.position.x-t.direction*(430+Math.random()*120);p.z=t.lane+Math.sin(t.phase)*.18;}
  t.mesh.userData.wheels.forEach(w=>w.rotation.x-=t.direction*t.currentSpeed*dt/.43);
  const dist=p.distanceTo(player.position);if(dist<3.1&&Math.abs(speed)>4&&t.lastHit!==true){speed*=-.35;t.lastHit=true;collisions++;$('toast').textContent='COLLISION';$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop')}else if(dist>5){t.lastHit=false}
 }
 // Camera follows smoothly with a look-ahead view and gentle speed-based FOV
 const behind=new THREE.Vector3(Math.sin(heading)*-13,7.2,Math.cos(heading)*13);
 const desired=player.position.clone().add(behind);desired.y+=Math.sin(distance*.08)*Math.min(Math.abs(speed)/900,.045);camera.position.lerp(desired,1-Math.exp(-4.2*dt));
 const look=player.position.clone().add(new THREE.Vector3(Math.sin(heading)*8,1.6+Math.sin(distance*.08)*Math.min(Math.abs(speed)/1300,.025),-Math.cos(heading)*8));camera.lookAt(look);
 camera.fov=THREE.MathUtils.damp(camera.fov,66+Math.min(Math.abs(speed)*.18,8),3,dt);camera.updateProjectionMatrix();
 if(engineOsc&&audioCtx){engineOsc.frequency.setTargetAtTime(42+Math.abs(speed)*2.15,audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(.012+Math.min(Math.abs(speed)/55,.035),audioCtx.currentTime,.1)}
 hudSpeed.textContent=Math.round(Math.abs(speed)*3.6);hudGear.textContent=speed<-.5?'R':speed<1?'N':Math.min(5,Math.floor(speed/9)+1);
 $('distance').textContent=(distance/1000).toFixed(2)+' km';
 renderer.render(scene,camera);requestAnimationFrame(loop);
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
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
