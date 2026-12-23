import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Procedural, locally anchored recreation of Damoh's central bus stand.
export function buildDamohBusStand(scene, THREE) {
 const root=new THREE.Group();root.name='Damoh Central Bus Stand';
 const origin={x:-570,z:735};root.position.set(origin.x,0,origin.z);
 const mat=(c,r=.85,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const asphalt=mat(0x35393c,.98),concrete=mat(0xbab6aa),curb=mat(0xd4cbb9),blue=mat(0x15577d),cream=mat(0xe5d8c2),roof=mat(0x92958f),steel=mat(0x68747b,.4,.5),glass=mat(0x243c48,.25,.2),white=mat(0xf4f0e4),yellow=mat(0xf0c64c),seat=mat(0x315c70),dark=mat(0x20272b,.5,.1);
 const box=(ma,x,y,z,w,h,d,ry=0,p=root)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),ma);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
 const cyl=(ma,x,y,z,r,h)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,12),ma);o.position.set(x,y,z);root.add(o);return o};
 // Terminal compound, forecourt, entrance apron and kerbed boundary.
 box(asphalt,0,-.14,0,154,.25,126);box(concrete,0,-.015,0,148,.08,120);box(asphalt,0,.035,2,138,.08,106);
 for(const x of [-73,73])box(curb,x,.13,0,1,.25,120);
 for(const z of [-59,59])box(curb,0,.13,z,146,.25,1);
 box(concrete,0,.08,53,46,.12,12);
 for(const x of [-22,22]){box(blue,x,2,58,1.2,4,.7);box(white,x,4.1,58,1.3,.2,.8)}
 box(blue,0,5.1,58,48,1,.9);
 // Bus Stand Road approach, kerbs, lane divider and nearby roadside businesses.
 box(asphalt,0,-.09,108,42,.18,98);
 box(concrete,-22,.01,108,1,.08,98);box(concrete,22,.01,108,1,.08,98);
 for(let z=66;z<154;z+=12)box(white,0,.035,z,.22,.035,5.5);
 for(const x of [-18,18])for(const z of [78,105,132])box(yellow,x,.04,z,.18,.035,7);
 const shopColors=[0x24734e,0x9b3b2f,0x15577d,0xb68a2f];
 const shopNames=['TRAVELS','PUNCTURE REPAIR','TEA & NASHTA','MOBILE & GENERAL'];
 for(let i=0;i<4;i++){
  const side=i<2?-1:1,row=i%2,x=side*27,z=84+row*45,paint=mat(shopColors[i]);
  box(cream,x,2.2,z,10,4.4,9);box(paint,x,4.55,z,10,.45,9);
  box(dark,x,1.65,z-4.58,8.6,2.6,.16);box(steel,x,2.35,z-4.46,2.7,.12,.14);
  const c=document.createElement('canvas');c.width=320;c.height=80;const q=c.getContext('2d');q.fillStyle='#174d70';q.fillRect(0,0,320,80);q.fillStyle='#fff';q.font='bold 31px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(shopNames[i],160,42);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(8.5,1.4),new THREE.MeshBasicMaterial({map:t}));p.position.set(x,4.55,z-4.48);root.add(p);
 }
 // Street lamps and a simple entry/exit sign over the approach road.
 for(const x of [-19,19])for(const z of [76,112,148]){
  cyl(steel,x,4,z,.12,8);const lamp=new THREE.PointLight(0xffd6a0,0,16,2);lamp.position.set(x,7.7,z);lamp.userData.nightStreetLight=true;root.add(lamp);
 }
 box(blue,0,5.8,65,34,1.1,.8);
 const gateCanvas=document.createElement('canvas');gateCanvas.width=900;gateCanvas.height=120;const gc=gateCanvas.getContext('2d');gc.fillStyle='#123e5a';gc.fillRect(0,0,900,120);gc.fillStyle='#fff';gc.font='bold 58px Arial';gc.textAlign='center';gc.textBaseline='middle';gc.fillText('BUS STAND  •  ENTRY / EXIT',450,62);const gateTex=new THREE.CanvasTexture(gateCanvas);gateTex.colorSpace=THREE.SRGBColorSpace;const gateSign=new THREE.Mesh(new THREE.PlaneGeometry(24,3.2),new THREE.MeshBasicMaterial({map:gateTex}));gateSign.position.set(0,5.8,64.55);root.add(gateSign);
 // Existing old waiting-hall block: aged plaster, patched roof and sealed entrances.
 const oldWall=mat(0x9b927f),stain=mat(0x625d52),rust=mat(0x754b35),sheet=mat(0x727b7d,.72,.35);
 box(oldWall,0,4,-49,104,8,17);box(roof,0,8.2,-49,108,.55,19);
 box(mat(0x77776f),-29,8.53,-49,25,.08,17);box(mat(0x77776f),29,8.53,-49,25,.08,17);
 for(let i=0;i<17;i++){const x=-48+i*6;box(stain,x,4.3,-40.28,.25,6.7,.08);box(rust,x,1.2,-40.17,.13,2.2,.06)}
 for(let i=0;i<7;i++){const x=-39+i*13;box(sheet,x,2.15,-40.05,7.4,3.9,.18);box(rust,x,4.15,-39.92,7.5,.12,.12)}
 // Sheet-metal closure across the unsafe old waiting hall, as reported in 2025.
 for(let i=0;i<18;i++){const x=-49+i*5.75;box(sheet,x,2.25,-39.6,5.45,4.2,.18);box(rust,x,4.42,-39.47,5.5,.1,.12)}
 for(const x of [-51,51]){box(steel,x,2.4,-39.45,.24,4.8,.24);box(steel,x,2.4,-39.45,.24,4.8,.24)}
 const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=160;const sc=signCanvas.getContext('2d');sc.fillStyle='#124e78';sc.fillRect(0,0,1024,160);sc.strokeStyle='#f4d17a';sc.lineWidth=10;sc.strokeRect(8,8,1008,144);sc.fillStyle='#fff';sc.font='bold 76px Arial';sc.textAlign='center';sc.textBaseline='middle';sc.fillText('DAMOH BUS STAND',512,82);
 const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(28,4.2),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(0,6.25,-40.05);root.add(sign);
 const warningCanvas=document.createElement('canvas');warningCanvas.width=640;warningCanvas.height=130;const wc=warningCanvas.getContext('2d');wc.fillStyle='#b72d24';wc.fillRect(0,0,640,130);wc.fillStyle='#fff';wc.font='bold 46px Arial';wc.textAlign='center';wc.textBaseline='middle';wc.fillText('JARJARIT BHAVAN • PRAVESH NISHEDH',320,67);const warningTex=new THREE.CanvasTexture(warningCanvas);warningTex.colorSpace=THREE.SRGBColorSpace;const warning=new THREE.Mesh(new THREE.PlaneGeometry(18,3.6),new THREE.MeshBasicMaterial({map:warningTex}));warning.position.set(0,3.3,-39.36);root.add(warning);
 // Five covered platforms with bay signage, pillars, benches and safety markings.
 for(let b=0;b<5;b++){const x=-48+b*24;box(roof,x,5.25,-13,22,.45,14);
  for(const dx of [-9.5,9.5])for(const z of [-18,-7])box(steel,x+dx,2.65,z,.3,5.2,.3);
  box(blue,x,4.75,-6.1,21,.42,.25);box(yellow,x,4.68,-5.92,20,.08,.08);
  // Corrugated temporary roof ribs and destination board for each bay.
  for(let rib=-9;rib<=9;rib+=1.5)box(steel,x+rib,5.52,-13,.055,.08,13);
  box(blue,x,3.75,-5.85,2.3,1.1,.2);
  const c=document.createElement('canvas');c.width=128;c.height=128;const q=c.getContext('2d');q.fillStyle='#124e78';q.fillRect(0,0,128,128);q.fillStyle='#fff';q.font='bold 84px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(String(b+1),64,68);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const n=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t}));n.position.set(x,3.75,-5.72);root.add(n);
  const destinations=['SAGAR • JABALPUR','BHOPAL • INDORE','CHHATARPUR • PANNA','KATNI • TIKAMGARH','NAGPUR • ALLAHABAD'];
  const dc=document.createElement('canvas');dc.width=500;dc.height=90;const dq=dc.getContext('2d');dq.fillStyle='#173f57';dq.fillRect(0,0,500,90);dq.fillStyle='#fff';dq.font='bold 30px Arial';dq.textAlign='center';dq.textBaseline='middle';dq.fillText(destinations[b],250,48);const dtex=new THREE.CanvasTexture(dc);dtex.colorSpace=THREE.SRGBColorSpace;const dp=new THREE.Mesh(new THREE.PlaneGeometry(8.5,1.5),new THREE.MeshBasicMaterial({map:dtex}));dp.position.set(x,4.25,-5.66);root.add(dp);
  for(let s=0;s<3;s++){const z=-18+s*4;box(seat,x,1,z,5,.25,.7);box(seat,x,1.55,z+.28,5,.85,.18);for(const dx of [-2.3,2.3])box(steel,x+dx,.55,z,.12,.85,.12)}
  box(yellow,x,.12,-1,20,.035,.16);
 }
 for(let i=0;i<6;i++)box(white,-60+i*24,.09,14,.14,.035,43);
 for(let i=0;i<12;i++)box(white,-51+i*9.3,.09,44,5.5,.035,.25);
 // Water/toilet blocks, bins, clock feature, trees and night lamps.
 box(cream,-61,2,-35,10,4,9);box(blue,-61,3,-30.3,10,.8,.2);box(cream,61,2,-35,10,4,9);box(blue,61,3,-30.3,10,.8,.2);
 for(const x of [-67,-43,43,67]){cyl(steel,x,3,35,.13,6);const l=new THREE.PointLight(0xffd6a0,0,18,2);l.position.set(x,5.5,35);l.userData.nightStreetLight=true;root.add(l)}
 box(cream,-65,5,48,5,10,5);box(blue,-65,10.4,48,5.4,.6,5.4);const face=new THREE.Mesh(new THREE.CircleGeometry(1.3,24),white);face.position.set(-65,7.7,45.42);root.add(face);
 for(const x of [-69,69])for(const z of [-43,35]){cyl(mat(0x76563a),x,1.5,z,.35,3);const crown=new THREE.Mesh(new THREE.SphereGeometry(2,8,7),mat(0x426b43));crown.position.set(x,3.8,z);root.add(crown)}
 // Small roadside tea/snack/travel stalls typical of a busy town bus stand.
 const stallNames=['TEA & POHA','SNACKS','TRAVEL BOOKING','COLD DRINKS'];
 for(let i=0;i<4;i++){
  const x=i<2?-65:65,z=i%2?19:-2,shade=[0xb83b30,0x24734e,0x15577d,0xd2a13a][i];
  box(cream,x,1.55,z,9,3.1,5.5);box(mat(shade),x,3.2,z,9,.35,5.6);
  box(dark,x,1.35,z-2.82,8.5,2.35,.12);box(steel,x,2.25,z-2.72,3.1,.13,.12);
  const c=document.createElement('canvas');c.width=300;c.height=72;const q=c.getContext('2d');q.fillStyle='#174d70';q.fillRect(0,0,300,72);q.fillStyle='#fff';q.font='bold 27px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(stallNames[i],150,38);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(7.5,1.2),new THREE.MeshBasicMaterial({map:t}));p.position.set(x,3.1,z-2.9);root.add(p);
 }
 // Three-wheel auto-rickshaw rank near the passenger entrance.
 function makeAuto(color){
  const g=new THREE.Group(),paint=mat(color,.55),black=mat(0x171b1c,.95),vinyl=mat(0x273d42,.35),chrome=mat(0xb8c0c3,.3,.6),wheels=[];
  const part=(geo,ma,x,y,z)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  part(new THREE.BoxGeometry(1.45,.9,2.5),paint,0,1.0,0);part(new THREE.BoxGeometry(1.38,1.05,1.25),vinyl,0,1.75,.25);
  part(new THREE.BoxGeometry(1.35,.75,.08),vinyl,0,1.75,-.4);part(new THREE.BoxGeometry(1.55,.15,2.6),black,0,.52,0);
  for(const x of [-.76,.76]){part(new THREE.BoxGeometry(.07,.9,.08),chrome,x,1.65,-.42);const w=part(new THREE.CylinderGeometry(.34,.34,.18,12),black,x,.4,-.68);w.rotation.z=Math.PI/2;wheels.push(w)}
  const front=part(new THREE.CylinderGeometry(.34,.34,.18,12),black,0,.4,1.0);front.rotation.z=Math.PI/2;wheels.push(front);
  part(new THREE.BoxGeometry(.35,.18,.1),chrome,-.42,1.0,-1.27);part(new THREE.BoxGeometry(.35,.18,.1),chrome,.42,1.0,-1.27);
  g.userData.wheels=wheels;return g;
 }
 const autos=[];
 for(const [i,x] of [-53,-43,53].entries()){const a=makeAuto([0x168b55,0xe2b52c,0x237aa0][i]);a.position.set(x,0,43);a.rotation.y=i===1?Math.PI:0;root.add(a);autos.push({mesh:a,driven:false})}
 // Dedicated two-wheeler parking row with locally common commuter motorcycles.
 const bikePaints=[0x202a31,0x9b2e26,0x1d4d7b,0x4b4f53,0xc1a02c,0x26734c];
 function makeBike(color){
  const g=new THREE.Group(),paint=mat(color,.42,.12),rubber=mat(0x101315,.98),chrome=mat(0xb9c0c3,.28,.7),seatMat=mat(0x242629),tailLamp=mat(0xd52b20,.3),wheels=[];
  const part=(geo,ma,x,y,z)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  for(const z of [-.82,.82]){const w=part(new THREE.TorusGeometry(.31,.095,8,16),rubber,0,.36,z);w.rotation.y=Math.PI/2;wheels.push(w);const hub=part(new THREE.CylinderGeometry(.13,.13,.13,12),chrome,0,.36,z);hub.rotation.z=Math.PI/2}
  part(new THREE.BoxGeometry(.12,.13,1.25),chrome,0,.72,0);
  part(new THREE.BoxGeometry(.5,.27,.55),paint,0,.95,-.12);
  part(new THREE.BoxGeometry(.34,.16,.62),seatMat,0,1.08,.47);
  part(new THREE.BoxGeometry(.13,.58,.13),chrome,0,.67,-.7);
  part(new THREE.BoxGeometry(.72,.08,.12),chrome,0,1.22,-.78);
  part(new THREE.SphereGeometry(.14,10,8),mat(0xffe6a5),0,1.05,-.92);
  part(new THREE.BoxGeometry(.12,.1,.18),tailLamp,0,.78,.85);
  g.userData.wheels=wheels;return g;
 }
 const bikes=[];
 for(let i=0;i<6;i++){const bike=makeBike(bikePaints[i]);bike.position.set(-25+i*10,0,31);bike.rotation.y=Math.PI;root.add(bike);bikes.push({mesh:bike,driven:false})}
 // Low-poly waiting passengers standing near bays and shops.
 const skin=mat(0x986c50),shirts=[mat(0x315f8a),mat(0xb84b36),mat(0x47744b),mat(0xd0a64c),mat(0x8a6b9b)],trousers=mat(0x303943);
 for(let i=0;i<18;i++){
  const g=new THREE.Group(),x=-53+(i*19)%106,z=-1+(i%4)*6;
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.55,4,8),shirts[i%shirts.length]);torso.position.y=1.28;torso.castShadow=true;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.19,12,10),skin);head.position.y=1.9;head.castShadow=true;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.195,10,8,0,Math.PI*2,0,Math.PI*.48),dark);hair.position.y=1.97;g.add(hair);
  for(const dx of [-.13,.13]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.7,8),trousers);leg.position.set(dx,.48,0);leg.castShadow=true;g.add(leg);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.065,.48,3,7),shirts[i%shirts.length]);arm.position.set(dx<0?-.29:.29,1.32,0);arm.rotation.z=dx<0?-.16:.16;g.add(arm)}
  const bag=new THREE.Mesh(new THREE.BoxGeometry(.25,.35,.16),dark);bag.position.set(.29,1.2,.06);g.add(bag);
  g.position.set(x,0,z);root.add(g);
 }
 // Distinct regional buses with side windows, windshield, wheel sets and destination boards.
 function makeBus(color,destination){const g=new THREE.Group(),paint=mat(color,.34,.18),win=new THREE.MeshPhysicalMaterial({color:0x132a36,metalness:.18,roughness:.12,clearcoat:.8,clearcoatRoughness:.12}),rubber=mat(0x111416,.98),rim=mat(0xb8c0c3,.3,.7),lamp=new THREE.MeshStandardMaterial({color:0xffe6a3,emissive:0xffb94d,emissiveIntensity:.55,roughness:.18}),tail=new THREE.MeshStandardMaterial({color:0xd52b20,emissive:0x8a0808,emissiveIntensity:.65});
  const wheels=[];
  const part=(geo,ma,x,y,z)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  part(new RoundedBoxGeometry(2.72,2.65,10.4,4,.18),paint,0,1.75,0);part(new RoundedBoxGeometry(2.78,.38,10.15,3,.09),dark,0,.48,0);part(new RoundedBoxGeometry(2.55,.2,9.95,3,.08),roof,0,3.12,0);
  // Large glazed windscreens and visible roof-mounted air-conditioning equipment.
  part(new RoundedBoxGeometry(2.48,1.43,.16,3,.09),win,0,2.12,-5.18);part(new RoundedBoxGeometry(2.48,1.3,.16,3,.09),win,0,2.08,5.18);
  part(new THREE.BoxGeometry(2.1,.08,.07),dark,0,2.85,-5.28);part(new THREE.BoxGeometry(2.1,.08,.07),dark,0,2.78,5.28);
  part(new RoundedBoxGeometry(1.35,.22,1.65,2,.08),steel,0,3.31,.7);part(new THREE.BoxGeometry(1.1,.08,1.35),dark,0,3.45,.7);
  for(const x of [-.92,.92]){part(new THREE.BoxGeometry(.08,.045,.78),dark,x,3.24,-2.2);part(new THREE.BoxGeometry(.08,.045,.78),dark,x,3.24,2.2)}
  part(new THREE.BoxGeometry(2.55,.14,.12),steel,0,1.15,-5.3);part(new THREE.BoxGeometry(2.55,.14,.12),steel,0,1.15,5.3);
  for(const side of [-1,1]){for(let n=0;n<8;n++){const z=-3.8+n*1.08;part(new THREE.BoxGeometry(.1,1.1,.9),win,side*1.37,2.2,z);part(new THREE.BoxGeometry(.08,.08,.94),steel,side*1.43,2.83,z)}
   // Passenger door, grab rail and side mirrors.
   part(new THREE.BoxGeometry(.1,2.1,.9),paint,side*1.4,1.45,-4.45);part(new THREE.BoxGeometry(.12,.12,.12),steel,side*1.48,2.5,-4.1);
   part(new THREE.BoxGeometry(.12,.08,.8),steel,side*1.48,1.1,-4.45);
   part(new THREE.BoxGeometry(.12,.12,.5),steel,side*1.55,2.55,-5.15);
   for(const z of [-3.25,3.25]){const w=part(new THREE.CylinderGeometry(.58,.58,.24,18),rubber,side*1.38,.65,z);w.rotation.z=Math.PI/2;const h=part(new THREE.CylinderGeometry(.28,.28,.26,16),rim,side*1.38,.65,z);h.rotation.z=Math.PI/2;wheels.push(w)}}
  part(new THREE.BoxGeometry(1.6,.75,.16),dark,0,1.2,-5.3);
  for(const x of [-.92,.92]){part(new THREE.BoxGeometry(.38,.28,.12),lamp,x,1.15,-5.36);part(new THREE.BoxGeometry(.32,.25,.12),tail,x,1.15,5.36)}
  part(new THREE.BoxGeometry(1.25,.16,.18),steel,0,.62,-5.36);
  const c=document.createElement('canvas');c.width=512;c.height=100;const q=c.getContext('2d');q.fillStyle='#102b3d';q.fillRect(0,0,512,100);q.fillStyle='#ffe27c';q.font='bold 48px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(destination,256,52,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const board=new THREE.Mesh(new THREE.PlaneGeometry(2,.42),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));board.position.set(0,2.65,-5.31);board.rotation.y=Math.PI;g.add(board);g.userData.wheels=wheels;return g;
 }
 const buses=[];const parked=[[-48,-18,0xc62e26,'SAGAR'],[-24,-18,0xe7d9b6,'JABALPUR'],[0,-18,0x1e6b9d,'BHOPAL'],[24,-18,0x28734c,'CHHATARPUR'],[48,-18,0xd1a32e,'KATNI'],[-36,27,0xb83b30,'INDORE'],[-12,27,0x26734c,'TIKAMGARH'],[12,27,0x8d70a8,'NAGPUR'],[36,27,0x9b3b2f,'ALLAHABAD']];
 for(const [x,z,c,d] of parked){const b=makeBus(c,d);b.position.set(x,0,z);if(z>0)b.rotation.y=Math.PI;root.add(b);buses.push({mesh:b,moving:false})}
 const busPath=[[-60,43],[-60,20],[-60,-28],[-42,-34],[42,-34],[60,-28],[60,20],[60,43],[42,54],[0,54],[-42,54],[-60,43]];
 const pathLengths=[];let pathTotal=0;for(let i=0;i<busPath.length-1;i++){const len=Math.hypot(busPath[i+1][0]-busPath[i][0],busPath[i+1][1]-busPath[i][1]);pathLengths.push(len);pathTotal+=len}
 for(let i=0;i<2;i++){const b=makeBus(i?0x226b8b:0xc43a2d,i?'PANNA':'DAMOH LOCAL');root.add(b);buses.push({mesh:b,moving:true,pathDistance:i?pathTotal*.5:0,direction:1,speed:4.2+i*.45})}
 function update(dt){for(const v of buses){if(!v.moving||v.driven)continue;
  v.pathDistance=(v.pathDistance+v.speed*dt)%pathTotal;
  let d=v.pathDistance,index=0;while(index<pathLengths.length-1&&d>pathLengths[index]){d-=pathLengths[index];index++}
  const a=busPath[index],b=busPath[index+1],t=Math.max(0,Math.min(1,d/pathLengths[index]));const dx=b[0]-a[0],dz=b[1]-a[1];
  v.mesh.position.set(a[0]+dx*t,0,a[1]+dz*t);v.mesh.rotation.y=Math.atan2(-dx,-dz);
  for(const wheel of v.mesh.userData.wheels||[])wheel.rotation.x+=v.direction*v.speed*dt/.58;
 }}
 scene.add(root);return {group:root,spawn:{x:origin.x,z:origin.z+43,heading:Math.PI},update,origin,buses,autos,bikes};
}