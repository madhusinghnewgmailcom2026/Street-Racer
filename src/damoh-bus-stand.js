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
 // Main terminal building and prominent entrance sign.
 box(cream,0,4,-49,104,8,17);box(roof,0,8.2,-49,108,.55,19);box(blue,0,6.1,-40.25,100,2.1,.3);
 const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=160;const sc=signCanvas.getContext('2d');sc.fillStyle='#124e78';sc.fillRect(0,0,1024,160);sc.strokeStyle='#f4d17a';sc.lineWidth=10;sc.strokeRect(8,8,1008,144);sc.fillStyle='#fff';sc.font='bold 76px Arial';sc.textAlign='center';sc.textBaseline='middle';sc.fillText('DAMOH BUS STAND',512,82);
 const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(28,4.2),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(0,6.25,-40.05);root.add(sign);
 const counters=['TICKET COUNTER','ENQUIRY','WAITING HALL','TEA & SNACKS','GENERAL STORE','DRINKING WATER','TOILET','BUS OFFICE'];
 for(let i=0;i<8;i++){const x=-43+i*12.3;box(glass,x,3.3,-40.4,8.7,3.1,.12);box(steel,x,2,-40.2,2.4,.9,.15);box(blue,x,5.45,-40.15,9,.6,.2);
  const c=document.createElement('canvas');c.width=320;c.height=72;const q=c.getContext('2d');q.fillStyle='#174d70';q.fillRect(0,0,320,72);q.fillStyle='#fff';q.font='bold 30px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(counters[i],160,38);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Mesh(new THREE.PlaneGeometry(8.4,1.1),new THREE.MeshBasicMaterial({map:t}));p.position.set(x,5.45,-40);root.add(p);
 }
 // Five covered platforms with bay signage, pillars, benches and safety markings.
 for(let b=0;b<5;b++){const x=-48+b*24;box(roof,x,5.25,-13,22,.45,14);
  for(const dx of [-9.5,9.5])for(const z of [-18,-7])box(steel,x+dx,2.65,z,.3,5.2,.3);
  box(blue,x,4.75,-6.1,21,.42,.25);box(yellow,x,4.68,-5.92,20,.08,.08);
  box(blue,x,3.75,-5.85,2.3,1.1,.2);
  const c=document.createElement('canvas');c.width=128;c.height=128;const q=c.getContext('2d');q.fillStyle='#124e78';q.fillRect(0,0,128,128);q.fillStyle='#fff';q.font='bold 84px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(String(b+1),64,68);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const n=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t}));n.position.set(x,3.75,-5.72);root.add(n);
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
  const g=new THREE.Group(),paint=mat(color,.55),black=mat(0x171b1c,.95),vinyl=mat(0x273d42,.35),chrome=mat(0xb8c0c3,.3,.6);
  const part=(geo,ma,x,y,z)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  part(new THREE.BoxGeometry(1.45,.9,2.5),paint,0,1.0,0);part(new THREE.BoxGeometry(1.38,1.05,1.25),vinyl,0,1.75,.25);
  part(new THREE.BoxGeometry(1.35,.75,.08),vinyl,0,1.75,-.4);part(new THREE.BoxGeometry(1.55,.15,2.6),black,0,.52,0);
  for(const x of [-.76,.76]){part(new THREE.BoxGeometry(.07,.9,.08),chrome,x,1.65,-.42);part(new THREE.CylinderGeometry(.34,.34,.18,12),black,x,.4,-.68).rotation.z=Math.PI/2}
  part(new THREE.CylinderGeometry(.34,.34,.18,12),black,0,.4,1.0);
  part(new THREE.BoxGeometry(.35,.18,.1),chrome,-.42,1.0,-1.27);part(new THREE.BoxGeometry(.35,.18,.1),chrome,.42,1.0,-1.27);
  return g;
 }
 for(let i=0;i<3;i++){const a=makeAuto([0x168b55,0xe2b52c,0x237aa0][i]);a.position.set(-27+i*27,0,43);a.rotation.y=i===1?Math.PI:0;root.add(a)}
 // Low-poly waiting passengers standing near bays and shops.
 const skin=mat(0x986c50),shirts=[mat(0x315f8a),mat(0xb84b36),mat(0x47744b),mat(0xd0a64c),mat(0x8a6b9b)],trousers=mat(0x303943);
 for(let i=0;i<18;i++){
  const g=new THREE.Group(),x=-53+(i*19)%106,z=-1+(i%4)*6;
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.22,.27,.85,7),shirts[i%shirts.length]);torso.position.y=1.25;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.18,8,7),skin);head.position.y=1.83;g.add(head);
  for(const dx of [-.12,.12]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.65,6),trousers);leg.position.set(dx,.48,0);g.add(leg)}
  const bag=new THREE.Mesh(new THREE.BoxGeometry(.25,.35,.16),dark);bag.position.set(.29,1.2,.06);g.add(bag);
  g.position.set(x,0,z);root.add(g);
 }
 // Distinct regional buses with side windows, windshield, wheel sets and destination boards.
 function makeBus(color,destination){const g=new THREE.Group(),paint=mat(color,.4,.12),win=mat(0x172d38,.2,.2),rubber=mat(0x111416,.98),rim=mat(0xb8c0c3,.3,.7);
  const part=(geo,ma,x,y,z)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  part(new THREE.BoxGeometry(2.72,2.65,10.4),paint,0,1.75,0);part(new THREE.BoxGeometry(2.75,.35,10.2),dark,0,.48,0);part(new THREE.BoxGeometry(2.5,.2,10),roof,0,3.12,0);
  part(new THREE.BoxGeometry(2.5,1.45,.12),win,0,2,-5.23);part(new THREE.BoxGeometry(2.5,1.3,.12),win,0,2,5.23);
  for(const side of [-1,1]){for(let n=0;n<8;n++){const z=-3.8+n*1.08;part(new THREE.BoxGeometry(.1,1.1,.9),win,side*1.37,2.2,z);part(new THREE.BoxGeometry(.08,.08,.94),steel,side*1.43,2.83,z)}
   for(const z of [-3.25,3.25]){const w=part(new THREE.CylinderGeometry(.58,.58,.24,18),rubber,side*1.38,.65,z);w.rotation.z=Math.PI/2;const h=part(new THREE.CylinderGeometry(.28,.28,.26,16),rim,side*1.38,.65,z);h.rotation.z=Math.PI/2}}
  part(new THREE.BoxGeometry(1.6,.75,.16),dark,0,1.2,-5.3);
  const c=document.createElement('canvas');c.width=512;c.height=100;const q=c.getContext('2d');q.fillStyle='#102b3d';q.fillRect(0,0,512,100);q.fillStyle='#ffe27c';q.font='bold 48px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(destination,256,52,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const board=new THREE.Mesh(new THREE.PlaneGeometry(2,.42),new THREE.MeshBasicMaterial({map:t}));board.position.set(0,2.65,-5.31);g.add(board);return g;
 }
 const buses=[];const parked=[[-48,-18,0xc62e26,'SAGAR'],[-24,-18,0xe7d9b6,'JABALPUR'],[0,-18,0x1e6b9d,'BHOPAL'],[24,-18,0x28734c,'CHHATARPUR'],[48,-18,0xd1a32e,'KATNI'],[0,27,0xb83b30,'TIKAMGARH']];
 for(const [x,z,c,d] of parked){const b=makeBus(c,d);b.position.set(x,0,z);if(z>0)b.rotation.y=Math.PI;root.add(b);buses.push({mesh:b,moving:false})}
 for(let i=0;i<2;i++){const b=makeBus(i?0x226b8b:0xc43a2d,i?'PANNA':'DAMOH LOCAL');b.position.set(i?-57:57,0,31+i*7);root.add(b);buses.push({mesh:b,moving:true,phase:i*Math.PI})}
 function update(dt){for(const v of buses){if(!v.moving)continue;v.phase+=dt*.12;const a=v.phase;v.mesh.position.x=Math.cos(a)*55;v.mesh.position.z=18+Math.sin(a)*23;v.mesh.rotation.y=Math.atan2(55*Math.sin(a),-23*Math.cos(a))}}
 scene.add(root);return {group:root,spawn:{x:origin.x,z:origin.z+43,heading:0},update,origin};
}