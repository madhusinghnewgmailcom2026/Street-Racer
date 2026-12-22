import * as THREE from 'three';
import './style.css';

const $=id=>document.getElementById(id), canvas=$('game');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x081321);scene.fog=new THREE.Fog(0x081321,35,190);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,260);camera.position.set(0,5.2,10.8);camera.lookAt(0,0,-12);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true, powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
scene.add(new THREE.HemisphereLight(0xa8dfff,0x17202b,2));
const sun=new THREE.DirectionalLight(0xffffff,2.6);sun.position.set(-5,12,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const mat=(color,metalness=0,roughness=.55)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const roadMat=mat(0x252c36,.1,.8),lineMat=mat(0xe8f1fa,.1,.5),cyan=mat(0x23dfff,.25,.25),glass=mat(0x102b40,.35,.2);
const road=new THREE.Mesh(new THREE.PlaneGeometry(13,260),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,-.06,-92);road.receiveShadow=true;scene.add(road);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,300),mat(0x0a1c25));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.14,-90);scene.add(ground);
const laneMarks=[];for(let z=-220;z<18;z+=9){for(let x of [-2.15,2.15]){let m=new THREE.Mesh(new THREE.BoxGeometry(.11,.025,4.2),lineMat);m.position.set(x,.015,z);scene.add(m);laneMarks.push(m)}}
const edgeMat=mat(0xffa43c,.25,.35);for(let x of [-6.15,6.15]){let e=new THREE.Mesh(new THREE.BoxGeometry(.13,.04,260),edgeMat);e.position.set(x,.01,-92);scene.add(e)}
// Repeating neon roadside lamps and silhouettes
const scenery=[];for(let z=-220;z<20;z+=13)for(let side of [-1,1]){const group=new THREE.Group();group.position.set(side*(8+Math.random()*3),0,z);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,4.8,6),mat(0x354b5d));pole.position.y=2.4;group.add(pole);const lamp=new THREE.Mesh(new THREE.BoxGeometry(.8,.13,.22),cyan);lamp.position.set(-side*.28,4.8,0);group.add(lamp);scene.add(group);scenery.push(group)}
function buildCar(color=0x16cde9,playerCar=false){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(1.55,.48,2.9),mat(color,.55,.27));body.position.y=.62;body.castShadow=true;g.add(body);const hood=new THREE.Mesh(new THREE.BoxGeometry(1.42,.2,.9),mat(color,.45,.25));hood.position.set(0,.88,-.85);g.add(hood);const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.12,.56,1.35),glass);cabin.position.set(0,1.08,.18);g.add(cabin);const roof=new THREE.Mesh(new THREE.BoxGeometry(1.05,.1,.9),mat(playerCar?0x0b718e:0x263848,.3,.3));roof.position.set(0,1.39,.18);g.add(roof);
for(let x of [-.83,.83])for(let z of [-.92,.94]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.18,12),mat(0x080b10));w.rotation.z=Math.PI/2;w.position.set(x,.39,z);g.add(w)}
const head=mat(0xd9faff,.1,.2),tail=mat(0xff304b,.1,.2);for(let x of [-.48,.48]){let h=new THREE.Mesh(new THREE.BoxGeometry(.28,.12,.07),playerCar?cyan:head);h.position.set(x,.72,-1.47);g.add(h);let t=new THREE.Mesh(new THREE.BoxGeometry(.3,.12,.07),tail);t.position.set(x,.72,1.47);g.add(t)}
if(playerCar){const glow=new THREE.PointLight(0x20dfff,2.5,7);glow.position.set(0,.5,1.8);g.add(glow)}return g}
const player=buildCar(0x10c9ed,true);player.position.set(0,0,3.2);scene.add(player);
const traffic=[],coins=[],particles=[];const laneX=[-4.1,0,4.1];let lane=1,targetX=0,score=0,best=+(localStorage.getItem('streetRacer3DBest')||0),nitro=100,running=false,boosting=false,spawn=0,coinSpawn=0,last=0,shake=0,soundOn=true,audioCtx=null;
$('best').textContent=best;$('menuBest').textContent=best;
function sound(f=440,d=.09,type='sine',vol=.035){if(!soundOn)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();let o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+d);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+d)}catch{}}
function makeTraffic(){let colors=[0xff554d,0xf5b93c,0x488de9,0x9b73df,0xe5eaf0,0x32b88a];let car=buildCar(colors[Math.floor(Math.random()*colors.length)]);let ln=Math.floor(Math.random()*3);car.scale.setScalar(.9+Math.random()*.13);car.position.set(laneX[ln],0,-125);scene.add(car);traffic.push({mesh:car,lane:ln,z:-125,speed:26+Math.random()*9,passed:false})}
function makeCoin(){let ln=Math.floor(Math.random()*3),m=new THREE.Mesh(new THREE.TorusGeometry(.42,.13,8,18),mat(0xffd84b,.7,.2));m.position.set(laneX[ln],1.1,-125);scene.add(m);coins.push({mesh:m,lane:ln,z:-125})}
function burst(pos,color=0xff9b37){for(let i=0;i<18;i++){let m=new THREE.Mesh(new THREE.SphereGeometry(.07,5,5),mat(color));m.position.copy(pos);scene.add(m);particles.push({mesh:m,v:new THREE.Vector3((Math.random()-.5)*8,Math.random()*6,(Math.random()-.5)*8),life:.7})}}
function announce(text){$('toast').textContent=text;$('toast').classList.remove('pop');void $('toast').offsetWidth;$('toast').classList.add('pop')}
function cleanup(){for(let o of traffic)scene.remove(o.mesh);for(let o of coins)scene.remove(o.mesh);for(let p of particles)scene.remove(p.mesh);traffic.length=coins.length=particles.length=0}
function start(){cleanup();score=0;nitro=100;lane=1;targetX=0;player.position.x=0;spawn=coinSpawn=0;running=true;boosting=false;$('menu').classList.add('hidden');$('gameover').classList.add('hidden');last=performance.now();sound(520,.18,'sawtooth');requestAnimationFrame(loop)}
function finish(){if(!running)return;running=false;boosting=false;burst(player.position,0xff4b32);let s=Math.floor(score);best=Math.max(best,s);localStorage.setItem('streetRacer3DBest',best);$('finalScore').textContent=s;$('finalBest').textContent=best;$('best').textContent=best;$('menuBest').textContent=best;$('gameover').classList.remove('hidden');sound(100,.35,'sawtooth')}
function changeLane(d){if(!running)return;lane=Math.max(0,Math.min(2,lane+d));targetX=laneX[lane];sound(260+d*40,.04,'square',.015)}
function update(dt){let base=1+Math.min(score/1600,1.5),mult=boosting&&nitro>0?2.15:1;if(boosting&&nitro>0)nitro=Math.max(0,nitro-dt*19);else nitro=Math.min(100,nitro+dt*5.5);$('nitroFill').style.width=nitro+'%';score+=dt*10*base*mult;$('score').textContent=Math.floor(score);
spawn+=dt;if(spawn>(Math.max(.48,1.15-score/4500))){spawn=0;makeTraffic()}coinSpawn+=dt;if(coinSpawn>1.55){coinSpawn=0;makeCoin()}
player.position.x=THREE.MathUtils.damp(player.position.x,targetX,13,dt);player.rotation.z=THREE.MathUtils.damp(player.rotation.z,(targetX-player.position.x)*-.045,8,dt);camera.position.x=THREE.MathUtils.damp(camera.position.x,player.position.x*.24,2.8,dt);camera.lookAt(player.position.x*.2,.2,-13);
let velocity=29*base*mult;for(let o of traffic){o.z+=dt*(velocity-o.speed);o.mesh.position.z=o.z;if(!o.passed&&o.z>1.8){o.passed=true;if(Math.abs(o.mesh.position.x-player.position.x)<1.5){score+=85;announce('NEAR MISS +85');sound(880,.12,'triangle')}}if(Math.abs(o.z-player.position.z)<2.25&&Math.abs(o.mesh.position.x-player.position.x)<1.48){burst(player.position,0xff5038);shake=.28;finish();return}}
for(let i=traffic.length-1;i>=0;i--)if(traffic[i].z>18){scene.remove(traffic[i].mesh);traffic.splice(i,1)}
for(let i=coins.length-1;i>=0;i--){let o=coins[i];o.z+=dt*velocity;o.mesh.position.z=o.z;o.mesh.rotation.y+=dt*4;if(Math.abs(o.z-player.position.z)<2&&Math.abs(o.mesh.position.x-player.position.x)<1.6){score+=150;nitro=Math.min(100,nitro+20);burst(o.mesh.position,0xffd84b);scene.remove(o.mesh);coins.splice(i,1);sound(1050,.1);announce('COIN +150')}else if(o.z>18){scene.remove(o.mesh);coins.splice(i,1)}}
for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.life-=dt;p.mesh.position.addScaledVector(p.v,dt);p.v.y-=12*dt;if(p.life<=0){scene.remove(p.mesh);particles.splice(i,1)}}
for(let m of laneMarks){m.position.z+=dt*velocity;if(m.position.z>15)m.position.z-=234}
for(let s of scenery){s.position.z+=dt*velocity;if(s.position.z>18)s.position.z-=234}
shake=Math.max(0,shake-dt);if(shake)camera.position.x+=(Math.random()-.5)*shake*1.8;
}
function draw(){renderer.render(scene,camera)}
function loop(t){if(!running)return;let dt=Math.min(.04,(t-last)/1000||.016);last=t;update(dt);draw();if(running)requestAnimationFrame(loop)}
$('start').onclick=start;$('restart').onclick=start;
$('left').addEventListener('pointerdown',e=>{e.preventDefault();changeLane(-1)});$('right').addEventListener('pointerdown',e=>{e.preventDefault();changeLane(1)});
$('boost').addEventListener('pointerdown',e=>{e.preventDefault();boosting=true;$('boost').style.filter='brightness(1.5)'});for(let ev of ['pointerup','pointercancel','lostpointercapture'])$('boost').addEventListener(ev,()=>{$('boost').style.filter='';boosting=false});
addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')changeLane(-1);if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')changeLane(1);if(e.code==='Space')boosting=true;if(e.key==='Enter'&&!running)start()});addEventListener('keyup',e=>{if(e.code==='Space')boosting=false});
let tx=0;canvas.addEventListener('touchstart',e=>{tx=e.changedTouches[0].clientX},{passive:true});canvas.addEventListener('touchend',e=>{let dx=e.changedTouches[0].clientX-tx;if(Math.abs(dx)>35)changeLane(dx>0?1:-1)},{passive:true});
$('sound').onclick=()=>{soundOn=!soundOn;$('sound').textContent=soundOn?'🔊':'🔇';if(soundOn)sound(600,.07)};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.8))});
draw();