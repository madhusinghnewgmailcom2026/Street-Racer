import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Offline Damoh-style town scene used only when the free OpenStreetMap service is unavailable.
// It is a clearly-labelled procedural fallback, not a claim of exact surveyed Damoh geometry.
export function buildFallbackTown(scene,THREE){
 const root=new THREE.Group();root.name='Damoh procedural offline town';
 // Place the offline city beside the old bus stand instead of leaving it
 // hundreds of metres away at the world origin.
 const townOffset={x:-360,z:360};root.position.set(townOffset.x,0,townOffset.z);
 const mat=(color,roughness=.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const textureCache={};const makeTexture=(kind)=>{if(textureCache[kind])return textureCache[kind];const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),im=x.createImageData(256,256);for(let i=0;i<im.data.length;i+=4){const n=((i*13)%25)-12,b=kind==='road'?82:164,v=Math.max(0,Math.min(255,b+n));im.data[i]=v;im.data[i+1]=Math.max(0,v-(kind==='road'?-2:5));im.data[i+2]=Math.max(0,v-(kind==='road'?-4:12));im.data[i+3]=255}x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;textureCache[kind]=t;return t};
 const roadMat=new THREE.MeshStandardMaterial({color:0xffffff,map:makeTexture('road'),roughness:.98}),walkMat=mat(0xaaa69c),curbMat=mat(0xd0c9b8),trim=mat(0xe6dcc9);
 const glass=mat(0x526c75,.38,.08),door=mat(0x684b36),roof=mat(0x8e8171);
 const wallPalette=[0xd8c9b4,0xc9bda9,0xd9d1c2,0xbfc9c3,0xcdb59c,0xd5c4ae,0xb9b5a8];
 const shopPalette=[0xc8ad8d,0xb98f78,0xc9b99d,0x9eaa9f];
 const add=(geo,material,x,y,z,ry=0)=>{const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);mesh.rotation.y=ry;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh};
 const span=440,step=60;
 // Connected asphalt streets, raised kerbs and walkable footpaths.
 for(let n=-3;n<=3;n++){
  const p=n*step,major=n===0;
  const w=major?12:8.5;
  add(new THREE.BoxGeometry(w,.12,span),roadMat,p,-.055,0);
  add(new THREE.BoxGeometry(span,.12,w),roadMat,0,-.055,p);
  for(const side of [-1,1]){
   add(new THREE.BoxGeometry(1.9,.09,span),walkMat,p+side*(w/2+1.05),.025,0);
   add(new THREE.BoxGeometry(span,.09,1.9),walkMat,0,.025,p+side*(w/2+1.05));
   add(new THREE.BoxGeometry(.18,.17,span),curbMat,p+side*(w/2+.08),.08,0);
   add(new THREE.BoxGeometry(span,.17,.18),curbMat,0,.08,p+side*(w/2+.08));
  }
 }
 // Low-rise mixed residential and market blocks around the starting area.
 let buildingNo=0;const buildingCollision=[];
 for(let bx=-2;bx<=1;bx++)for(let bz=-2;bz<=1;bz++){
  const cx=bx*step+step/2,cz=bz*step+step/2;
  for(let row=0;row<2;row++)for(let col=0;col<3;col++){
   const x=cx+(col-1)*13.2,z=cz+(row===0?-18:18);
   const w=9.4+(col%2)*1.2,d=8.8,h=4.1+((buildingNo*7)%5)*.72;
   const market=Math.abs(bx)<=1&&Math.abs(bz)<=1&&(row===0||col===1);
   const wall=new THREE.MeshStandardMaterial({color:(market?shopPalette:wallPalette)[buildingNo%(market?shopPalette.length:wallPalette.length)],map:makeTexture('plaster'),roughness:.94});
   add(new RoundedBoxGeometry(w,h,d,3,.10),wall,x,h/2,z);
   buildingCollision.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,points:[{x:x-w/2,z:z-d/2},{x:x+w/2,z:z-d/2},{x:x+w/2,z:z+d/2},{x:x-w/2,z:z+d/2}]});
   add(new THREE.BoxGeometry(w+.28,.28,d+.28),roof,x,h+.14,z);
   // Street-facing windows, lintels, door and shopfront glazing.
   const frontZ=z+(row===0?1:-1)*(d/2+.06);
   for(let k=0;k<2;k++){
    const wx=x+(k?1:-1)*w*.22;
    add(new THREE.BoxGeometry(1.05,1.05,.11),glass,wx,2.25,frontZ);
    add(new THREE.BoxGeometry(1.18,.11,.14),trim,wx,2.86,frontZ);
   }
   add(new THREE.BoxGeometry(.92,1.95,.13),door,x,1,frontZ);
   // Security grilles, balconies and AC units give each frontage more depth.
   for(let bar=-2;bar<=2;bar++)add(new THREE.BoxGeometry(.035,.92,.055),mat(0x596267,.55,.35),x+bar*.16,2.25,frontZ+(row===0?.08:-.08));
   if(h>5.2){add(new THREE.BoxGeometry(w*.54,.12,.72),trim,x,3.48,frontZ+(row===0?.34:-.34));add(new THREE.BoxGeometry(w*.54,.08,.08),mat(0x697a7b,.45,.35),x,3.72,frontZ+(row===0?.68:-.68));for(let rail=-2;rail<=2;rail++)add(new THREE.BoxGeometry(.045,.42,.06),mat(0x697a7b,.45,.35),x+rail*.35,3.68,frontZ+(row===0?.68:-.68));}
   if(buildingNo%4===0){add(new THREE.BoxGeometry(.72,.52,.34),mat(0x879393,.5,.35),x+w*.31,h*.68,frontZ+(row===0?.25:-.25));}
   if(market){
    add(new THREE.BoxGeometry(w*.9,.18,1.05),mat([0xb84f3d,0xd2ae5d,0x477c82,0x68844d][buildingNo%4]),x,3.05,frontZ+(row===0?.42:-.42));
    add(new THREE.BoxGeometry(w*.72,1.25,.12),glass,x,1.45,frontZ);
    add(new THREE.BoxGeometry(w*.95,.34,.12),mat(0x24616a),x,h-.65,frontZ);
   }else{
    // A compact first-floor balcony and parapet gives houses a lived-in Indian-city silhouette.
    if(h>5){
     add(new THREE.BoxGeometry(w*.48,.12,.85),trim,x,3.25,frontZ+(row===0?.34:-.34));
     add(new THREE.BoxGeometry(w*.48,.48,.08),mat(0x78827f,.7,.25),x,3.55,frontZ+(row===0?.72:-.72));
    }
    add(new THREE.BoxGeometry(.72,.58,.38),mat(0x8a9696,.7,.25),x+w*.28,h+.42,z);
   }
   // Shop shades and residential balconies add depth to street-facing elevations.
   if(market){
    const awningMat=mat([0xb84f3d,0xd2ae5d,0x477c82,0x68844d][buildingNo%4],.82);
    add(new THREE.BoxGeometry(w*.96,.12,1.05),awningMat,x,2.42,frontZ+(row===0?.62:-.62));
    for(let stripe=-4;stripe<=4;stripe++)add(new THREE.BoxGeometry(.035,.13,1.02),trim,x+stripe*w*.095,2.42,frontZ+(row===0?.64:-.64));
   }else if(h>5.2){
    add(new THREE.BoxGeometry(w*.58,.12,.82),trim,x,3.18,frontZ+(row===0?.38:-.38));
    for(let rail=-4;rail<=4;rail++)add(new THREE.BoxGeometry(.045,.48,.055),mat(0x697a7b,.5,.45),x+rail*w*.065,3.43,frontZ+(row===0?.77:-.77));
    add(new THREE.BoxGeometry(w*.62,.08,.08),mat(0x697a7b,.5,.45),x,3.68,frontZ+(row===0?.77:-.77));
   }
   add(new THREE.BoxGeometry(.24,.36,.1),mat(0x9da6a1,.7,.2),x-w*.34,.62,frontZ+(row===0?.12:-.12));
   add(new THREE.CylinderGeometry(.035,.035,h+.25,6),mat(0x777b78,.7,.2),x+w*.39,h/2,z+d*.43);
   if(buildingNo%5===0){
    add(new THREE.CylinderGeometry(.035,.035,1.8,6),mat(0x697174,.6,.35),x+w*.32,h+1,z);
    add(new THREE.BoxGeometry(.72,.055,.055),mat(0x697174,.6,.35),x+w*.32,h+1.72,z);
   }
   // Rooftop water tank.
   if(buildingNo%3===0){
    add(new THREE.CylinderGeometry(.62,.62,1.05,10),mat(0x66777a,.55,.12),x-w*.22,h+.78,z);
    add(new THREE.CylinderGeometry(.64,.64,.08,10),trim,x-w*.22,h+1.34,z);
   }
   buildingNo++;
  }
 }
 // Street lights, electric poles, trees and overhead utility wires.
 const wirePoints=[];
 for(let n=-3;n<=3;n++)for(let k=-3;k<=3;k++){
  const p=n*step+((k%2)?18:-18),q=k*step+((n%2)?18:-18);
  const side=n%2?1:-1,x=p+side*8,z=q;
  const poleMat=mat(0x777a76,.78,.18);
  add(new THREE.CylinderGeometry(.08,.13,5.8,7),poleMat,x,2.9,z);
  add(new THREE.BoxGeometry(1.3,.1,.12),poleMat,x,5.55,z);
  add(new THREE.BoxGeometry(.4,.13,.52),mat(0xe3ddc8,.5),x+side*.55,5.5,z);
  if((n+k)%3===0){const glow=new THREE.PointLight(0xffd9a6,0,15,2);glow.position.set(x+side*.55,5.35,z);glow.userData.nightStreetLight=true;root.add(glow)}
  wirePoints.push(new THREE.Vector3(x,5.9,z));
  if((n+k)%2===0){
   const tx=p+side*3.8,tz=q+12;
   add(new THREE.CylinderGeometry(.14,.2,2.2,7),mat(0x70543b),tx,1.1,tz);
   const crown=add(new THREE.SphereGeometry(1.45,8,7),mat(0x527447),tx,2.8,tz);crown.scale.set(1,1.12,.95);
  }
 }
 const wireGeo=new THREE.BufferGeometry().setFromPoints(wirePoints);
 const wire=new THREE.LineSegments(wireGeo,new THREE.LineBasicMaterial({color:0x41484a,transparent:true,opacity:.7}));
 root.add(wire);
 // Lane markings on the wider central streets.
 const lineMat=new THREE.MeshBasicMaterial({color:0xe8d6a4});
 for(let n=-8;n<=8;n++){
  const p=n*13;
  add(new THREE.BoxGeometry(.13,.025,3.2),lineMat,p,.025,0);
  add(new THREE.BoxGeometry(3.2,.025,.13),lineMat,0,.025,p);
 }
 // A few parked cars make the streets feel occupied without blocking the driving lanes.
 const carColors=[0xeee9df,0x9d3f35,0x354c63,0xaaa99f,0x263c35,0xc3a25e];
 for(let i=0;i<12;i++){
  const x=(i%4-1.5)*step+((i%2)?-15:15),z=(Math.floor(i/4)-1)*step+(i%2?22:-22);
  const bodyMat=mat(carColors[i%carColors.length],.42,.12);
  add(new THREE.BoxGeometry(2,1.05,4.1),bodyMat,x,.72,z);
  add(new THREE.BoxGeometry(1.78,.72,1.85),glass,x,1.48,z-.15);
  for(const wx of [-.88,.88])for(const wz of [-1.25,1.25])add(new THREE.CylinderGeometry(.34,.34,.18,10),mat(0x202428,.15,.7),x+wx,.42,z+wz,Math.PI/2);
 }
 // Collision bounds are consumed in world coordinates by the driving system.
 for(const b of buildingCollision){b.minX+=townOffset.x;b.maxX+=townOffset.x;b.minZ+=townOffset.z;b.maxZ+=townOffset.z;for(const p of b.points){p.x+=townOffset.x;p.z+=townOffset.z}}
 scene.add(root);
 // Procedural fallback homes remain enterable even when OSM is offline.
 const interactiveBuildings=[];
 for(let bx=-2;bx<=1;bx++)for(let bz=-2;bz<=1;bz++){
  const cx=bx*step+step/2,cz=bz*step+step/2;
  for(let row=0;row<2;row++)for(let col=0;col<3;col++){
   const index=(((bx+2)*4+(bz+2))*6)+(row*3+col);
   const market=Math.abs(bx)<=1&&Math.abs(bz)<=1&&(row===0||col===1);
   if(market)continue;
   const x=cx+(col-1)*13.2,z=cz+(row===0?-18:18),d=8.8;
   const frontZ=z+(row===0?1:-1)*(d/2+1.35),wx=x+townOffset.x,wz=frontZ+townOffset.z,gateLeaves=[];
   for(const side of [-1,1]){
    const leaf=new THREE.Group();leaf.position.set(wx+side*.72,.05,wz);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(.7,.92,.07),mat(0x303d3b,.5,.5));panel.position.x=-side*.35;leaf.add(panel);
    for(let bar=0;bar<4;bar++){const rail=new THREE.Mesh(new THREE.BoxGeometry(.035,.84,.08),trim);rail.position.set(-side*(.12+bar*.15),.46,0);leaf.add(rail);}
    leaf.userData.swing=side*1.05;root.add(leaf);gateLeaves.push(leaf);
   }
   interactiveBuildings.push({id:'fallback-house-'+index,name:'House '+(interactiveBuildings.length+1),x:wx,z:wz,centerX:wx,centerZ:wz,width:9.4,depth:d,open:false,kind:'house',interiorStyle:'showcase',gateLeaves,windows:[]});
  }
 }
 return {buildings:buildingNo,roads:14,group:root,buildingCollision,interactiveBuildings};
}
