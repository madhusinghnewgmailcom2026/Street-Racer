// Free, data-driven Damoh city geometry from OpenStreetMap.
// Attribution: © OpenStreetMap contributors, ODbL 1.0.
const CENTER={lat:23.8396,lon:79.4444};
const BBOX='23.825,79.425,23.855,79.465';
const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const metersPerLon=111320*Math.cos(CENTER.lat*Math.PI/180);
function project(lat,lon){return {x:(lon-CENTER.lon)*metersPerLon,z:-(lat-CENTER.lat)*111320}}
function roadWidth(kind){return ({motorway:15,trunk:13,primary:11,secondary:9,tertiary:7,residential:5.5,unclassified:5,living_street:4.5,service:3.5,pedestrian:3.2,footway:1.8,path:1.5,track:2.6,steps:1.5})[kind]||5}
// Local, lightweight surface textures; shared per map type to avoid hundreds of canvases.
const surfaceTextureCache={};
function makeSurfaceMap(THREE,kind){
 if(surfaceTextureCache[kind])return surfaceTextureCache[kind];
 const canvas=document.createElement('canvas'),size=512;canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,n=((x*17+y*31+(x*y)%97)%29)-14;
  const base=kind==='road'?82:164,stain=kind==='plaster'?(Math.sin(x*.035+y*.021)+Math.sin(y*.047-x*.013))*5:0;
  const v=Math.max(0,Math.min(255,base+n+stain));
  img.data[i]=v;img.data[i+1]=Math.max(0,Math.min(255,v+(kind==='road'?2:-5)));
  img.data[i+2]=Math.max(0,Math.min(255,v+(kind==='road'?4:-13)));img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);
 if(kind==='road'){for(let k=0;k<34;k++){const x=(k*83)%size,y=(k*137)%size;ctx.strokeStyle='rgba(18,20,21,.22)';ctx.lineWidth=1+(k%2);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+((k*19)%35)-17,y+((k*23)%28)-14);ctx.stroke()}}
 else{for(let k=0;k<26;k++){const x=(k*71)%size,y=(k*113)%size;ctx.fillStyle='rgba(80,65,48,.055)';ctx.beginPath();ctx.ellipse(x,y,8+(k%5)*5,3+(k%3)*4,k*.7,0,Math.PI*2);ctx.fill()}}
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
 surfaceTextureCache[kind]=tex;return tex;
}
function roadMaterial(THREE,color){const texture=makeSurfaceMap(THREE,'road');texture.repeat.set(1,1);return new THREE.MeshStandardMaterial({color:0xffffff,map:texture,roughness:.98,metalness:0})}
async function getOSM(){
 const cacheKey='street-racer-damoh-osm-v7';
 let cached=null;
 try{cached=JSON.parse(localStorage.getItem(cacheKey)||'null')}catch{}
 if(cached&&Array.isArray(cached.elements)&&cached.elements.length&&Date.now()-(cached.savedAt||0)<86400000)return cached.elements;
 const query='[out:json][timeout:40];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|footway|path|track|steps)$"]('+BBOX+');way["building"]('+BBOX+');way["landuse"~"^(residential|commercial|retail|industrial|grass|meadow|forest|cemetery|recreation_ground|allotments)$"]('+BBOX+');way["natural"~"^(water|wood|scrub)$"]('+BBOX+');way["leisure"~"^(park|playground|pitch|garden)$"]('+BBOX+');way["place"~"^(suburb|neighbourhood|quarter)$"]('+BBOX+');node["place"~"^(suburb|neighbourhood|quarter)$"]('+BBOX+');node["name"]["amenity"]('+BBOX+');node["name"]["shop"]('+BBOX+');node["name"]["tourism"]('+BBOX+');node["name"]["historic"]('+BBOX+');node["name"]["railway"]('+BBOX+');node["name"]["leisure"]('+BBOX+');node["name"]["sport"]('+BBOX+');node["name"]["public_transport"]('+BBOX+');node["name"]["natural"]('+BBOX+');node["name"]["emergency"]('+BBOX+');node["name"]["office"]('+BBOX+');node["name"]["craft"]('+BBOX+');node["highway"="traffic_signals"]('+BBOX+');way["name"]["amenity"]('+BBOX+');way["name"]["shop"]('+BBOX+');way["name"]["tourism"]('+BBOX+');way["name"]["historic"]('+BBOX+');way["name"]["railway"]('+BBOX+');way["name"]["leisure"]('+BBOX+');way["name"]["sport"]('+BBOX+');way["name"]["public_transport"]('+BBOX+');way["name"]["natural"]('+BBOX+');way["name"]["emergency"]('+BBOX+');way["name"]["office"]('+BBOX+');way["name"]["craft"]('+BBOX+');node["name"~"(?i)(ghanta ghar|clock tower|nehru park|bela taal|dayal park|joggers park|jata shankar|maharana pratap chowk)"]('+BBOX+');way["name"~"(?i)(ghanta ghar|clock tower|nehru park|bela taal|dayal park|joggers park|jata shankar|maharana pratap chowk)"]('+BBOX+'););out body geom;';
 let last;
 for(const endpoint of endpoints){
  const controller=new AbortController();let timer;
  try{
   timer=setTimeout(()=>controller.abort(),18000);
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(query),signal:controller.signal});
   if(!response.ok)throw new Error('OpenStreetMap service returned '+response.status);
   const data=await response.json();if(!Array.isArray(data.elements))throw new Error('Invalid OpenStreetMap response');
   try{const payload=JSON.stringify({savedAt:Date.now(),elements:data.elements});if(payload.length<5_500_000)localStorage.setItem(cacheKey,payload)}catch{}
   return data.elements;
  }catch(error){last=error}finally{clearTimeout(timer)}
 }
 if(cached&&Array.isArray(cached.elements)&&cached.elements.length){console.warn('Using cached Damoh map data');return cached.elements}
 throw last||new Error('OpenStreetMap data unavailable');
}

// Sidewalks and kerbs turn mapped road centre-lines into streets with a usable edge.
function addSidewalks(THREE,group,points,width,seed=0){
 const vertices=[],indices=[],surfaceY=.035+(Math.abs(Number(seed)||0)%7)*.0004;
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
  if(len<1)continue;
  const nx=-dz/len,nz=dx/len,base=vertices.length/3;
  for(const side of [-1,1]){
   const inner=width/2+.12,outer=width/2+2.05;
   const a={x:p.x+nx*inner*side,z:p.z+nz*inner*side};
   const b={x:p.x+nx*outer*side,z:p.z+nz*outer*side};
   const c={x:q.x+nx*outer*side,z:q.z+nz*outer*side};
   const d={x:q.x+nx*inner*side,z:q.z+nz*side*inner};
   const n=vertices.length/3;
   vertices.push(a.x,surfaceY,a.z,b.x,surfaceY,b.z,c.x,surfaceY,c.z,d.x,surfaceY,d.z);
   indices.push(n,n+1,n+2,n,n+2,n+3);
  }
 }
 if(vertices.length){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({color:0x737873,roughness:.98,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;mesh.userData.walkableGround=true;mesh.userData.surfaceType='sidewalk';mesh.renderOrder=1;group.add(mesh);
 }
}
function addRoadsideDetails(THREE,group,way,seed){
 const kind=way.tags?.highway||'residential';
 if(['footway','path','steps','pedestrian','track'].includes(kind))return 0;
 const pts=(way.geometry||[]).map(p=>project(p.lat,p.lon));
 if(pts.length<2)return 0;
 const width=roadWidth(kind),spacing=['primary','secondary','trunk'].includes(kind)?58:74;
 let made=0;
 for(let i=1;i<pts.length&&made<2;i++){
  const p=pts[i-1],q=pts[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
  if(len<spacing*.7)continue;
  const t=.42,side=((seed+made)%2?1:-1),nx=-dz/len,nz=dx/len;
  const x=p.x+dx*t+nx*side*(width/2+2.5),z=p.z+dz*t+nz*side*(width/2+2.5);
  const poleMat=new THREE.MeshStandardMaterial({color:0x777a76,roughness:.82,metalness:.12});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.12,5.8,7),poleMat);pole.position.set(x,2.9,z);pole.castShadow=true;group.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(1.15,.09,.09),poleMat);arm.position.set(x+side*.42,5.55,z);arm.rotation.y=Math.atan2(dx,dz);group.add(arm);
  if(['primary','secondary','tertiary','trunk'].includes(kind)){
   const head=new THREE.Mesh(new THREE.BoxGeometry(.34,.12,.48),new THREE.MeshStandardMaterial({color:0xe4dfc8,emissive:0x514a2e,emissiveIntensity:.22,roughness:.45}));
   head.position.set(x+side*.82,5.48,z);head.rotation.y=Math.atan2(dx,dz);group.add(head);
   if(seed%7===0){
    const glow=new THREE.PointLight(0xffd9a6,0,17,2);
    glow.position.set(x+side*.82,5.25,z);glow.userData.nightStreetLight=true;group.add(glow);
   }
  }else{
   const cross=new THREE.Mesh(new THREE.BoxGeometry(1.2,.09,.12),poleMat);cross.position.set(x,5.15,z);group.add(cross);
   for(let n=0;n<3;n++){const ins=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.24,6),new THREE.MeshStandardMaterial({color:0x343b40}));ins.position.set(x-.42+n*.42,5.29,z);group.add(ins)}
  }
  // Shade trees are placed only on local streets, not on narrow paths or main carriageways.
  if(['residential','living_street','unclassified','tertiary'].includes(kind)&&((seed+made)%3===0)){
   const tx=x+side*2.1,tz=z+1.5;
   const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,2.1,7),new THREE.MeshStandardMaterial({color:0x70543b,roughness:1}));
   trunk.position.set(tx,1.05,tz);group.add(trunk);
   const crown=new THREE.Mesh(new THREE.SphereGeometry(1.35,8,7),new THREE.MeshStandardMaterial({color:[0x486d43,0x587b4c,0x6b8150][(seed+made)%3],roughness:1}));
   crown.position.set(tx,2.75,tz);crown.scale.set(1,1.05,.95);crown.castShadow=true;group.add(crown);
  }
  made++;
 }
 return made;
}

function addRoad(THREE,group,way,material,markings){
 const points=(way.geometry||[]).map(p=>project(p.lat,p.lon));if(points.length<2)return;
 const kind=way.tags?.highway,width=roadWidth(kind);
 const roadVertices=[],roadIndices=[],roadUvs=[];
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);if(len<.5)continue;
  const nx=-dz/len*width/2,nz=dx/len*width/2,base=roadVertices.length/3;
  roadVertices.push(p.x+nx,.015,p.z+nz,p.x-nx,.015,p.z-nz,q.x-nx,.015,q.z-nz,q.x+nx,.015,q.z+nz);
   const repeat=len/8;roadUvs.push(0,0,1,0,1,repeat,0,repeat);
  // Upward-facing winding is essential for visible asphalt and downward ground raycasts.
  roadIndices.push(base,base+2,base+1,base,base+3,base+2);
  // Keep mapped streets visually natural and uncluttered: no bright white lane or edge paint.
 }
 if(roadIndices.length){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(roadVertices,3));geometry.setIndex(roadIndices);geometry.setAttribute('uv',new THREE.Float32BufferAttribute(roadUvs,2));geometry.computeVertexNormals();const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;mesh.userData.walkableGround=true;mesh.userData.surfaceType='road';group.add(mesh)}
 addSidewalks(THREE,group,points,width,way.id);
}
function addBuilding(THREE,group,way,index,interactiveBuildings){
 const buildingWindowPivots=[];
 const tags=way.tags||{},points=(way.geometry||[]).map(p=>project(p.lat,p.lon));if(points.length<4)return;
 const shape=new THREE.Shape();shape.moveTo(points[0].x,points[0].z);for(let i=1;i<points.length;i++)shape.lineTo(points[i].x,points[i].z);shape.closePath();
 const levels=Number(tags['building:levels'])||0;
 const hut=['hut','shed','cabin','garage','static_caravan','barn'].includes(tags.building);
 const height=Math.max(2.5,Number(tags.height)||(levels?levels*3.05:(hut?2.7:3.4+(index%4)*1.15)));
 const buildingType=String(tags.building||'yes').toLowerCase();
 const palette=[0xc9b99e,0xb8c2c2,0xd5d0c3,0xa99a87,0xc4c8bb,0xd7c4a7,0xb6a18d];
 const commercialPalette=[0xb7a18a,0xc6b18f,0xa98c78,0xc9bda6];
 const industrialPalette=[0x92958f,0xa5a49a,0x858d8b];
 const residentialPalette=[0xd5c8b3,0xc7b8a3,0xd0cbbd,0xb9c4bd,0xd9c3a9];
 const paletteFor=buildingType.includes('commercial')||buildingType==='retail'?commercialPalette:buildingType==='industrial'||buildingType==='warehouse'?industrialPalette:buildingType==='house'||buildingType==='apartments'||buildingType==='residential'||buildingType==='detached'?residentialPalette:palette;
 const fallback=hut?[0x9b8970,0x8e806c,0xb39b79,0x77766c][index%4]:paletteFor[index%paletteFor.length];
 let wallColor=fallback;
 try{if(tags['building:colour'])wallColor=new THREE.Color(tags['building:colour'])}catch{}
 const material=new THREE.MeshStandardMaterial({color:wallColor,map:makeSurfaceMap(THREE,'plaster'),roughness:.94});
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
 geometry.rotateX(Math.PI/2);geometry.translate(0,height,0);
 const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minZ=Math.min(...points.map(p=>p.z)),maxZ=Math.max(...points.map(p=>p.z));
 const w=maxX-minX,d=maxZ-minZ,cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 if(w<3||d<3||height<3.2)return;
 // Small facade details are distributed by the actual footprint bounds; dense low-rise areas remain visually varied.
 if(index<950){
  const windowMat=new THREE.MeshStandardMaterial({color:hut?0x343b3b:0x58717a,roughness:.38,metalness:.08});
  const trimMat=new THREE.MeshStandardMaterial({color:hut?0x625846:0xe6ddca,roughness:.86});
  const count=Math.min(5,Math.max(1,Math.floor(w/2.7)));
  for(let i=0;i<count;i++){
   const x=minX+(i+1)*w/(count+1);
   for(const z of [minZ-.035,maxZ+.035]){
    const wy=Math.min(height-1.1,2.05);
    const win=new THREE.Mesh(new THREE.BoxGeometry(.72,.9,.08),windowMat);win.position.set(x,wy,z);group.add(win);
    const shutterPivots=[];
    for(const side of [-1,1]){
     const pivot=new THREE.Group();pivot.position.set(x+side*.36,wy,z+(z>cz?.045:-.045));group.add(pivot);
     const shutter=new THREE.Mesh(new THREE.BoxGeometry(.34,.82,.055),new THREE.MeshStandardMaterial({color:hut?0x5d5140:0x8a6749,roughness:.82}));
     shutter.position.x=-side*.17;pivot.add(shutter);pivot.userData.openRotation=side*(z>cz?-.95:.95);shutterPivots.push(pivot);
    }
    const lintel=new THREE.Mesh(new THREE.BoxGeometry(.88,.10,.12),trimMat);lintel.position.set(x,Math.min(height-.55,2.55),z);group.add(lintel);
    buildingWindowPivots.push(...shutterPivots);
   }
  }
  // Windows on the two side elevations stop buildings reading as blank rectangular blocks.
  const sideCount=Math.min(4,Math.max(1,Math.floor(d/2.8)));
  for(let i=0;i<sideCount;i++){
   const z=minZ+(i+1)*d/(sideCount+1);
   for(const x of [minX-.035,maxX+.035]){
    const win=new THREE.Mesh(new THREE.BoxGeometry(.08,.82,.68),windowMat);win.position.set(x,Math.min(height-1.1,2.05),z);group.add(win);
    const lintel=new THREE.Mesh(new THREE.BoxGeometry(.12,.10,.82),trimMat);lintel.position.set(x,Math.min(height-.55,2.52),z);group.add(lintel);
   }
  }
  const doorPivot=new THREE.Group();doorPivot.position.set(cx-.43,0,maxZ+.075);doorPivot.name='House front door • hinged';
  const door=new THREE.Mesh(new THREE.BoxGeometry(.82,1.9,.10),new THREE.MeshStandardMaterial({color:hut?0x574532:0x72513a,roughness:.85}));
  door.position.set(.41,.95,0);door.castShadow=true;doorPivot.add(door);group.add(doorPivot);
  const doorFrameMat=new THREE.MeshStandardMaterial({color:hut?0x625846:0xe3d7c3,roughness:.85});
  for(const side of [-1,1]){const post=new THREE.Mesh(new THREE.BoxGeometry(.12,2.08,.16),doorFrameMat);post.position.set(cx+side*.49,1.04,maxZ+.06);group.add(post);}
  const lintelDoor=new THREE.Mesh(new THREE.BoxGeometry(1.08,.14,.16),doorFrameMat);lintelDoor.position.set(cx,2.04,maxZ+.06);group.add(lintelDoor);
  const handle=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),new THREE.MeshStandardMaterial({color:0xc5a65d,metalness:.72,roughness:.28}));handle.position.set(.72,1.02,-.065);doorPivot.add(handle);
  const isResidential=['house','detached','semidetached_house','terrace','residential','bungalow','apartments','dormitory'].includes(buildingType)||(buildingType==='yes'&&!tags.shop&&!tags.office&&!tags.amenity&&!['industrial','warehouse','retail','commercial'].includes(String(tags.landuse||'')));
  if(isResidential){
   const showcaseHouse=interactiveBuildings.length===0;
   const houseAccess={id:String(way.id),name:String(tags.name|| (showcaseHouse?'Showcase Home':'House '+(index+1))),x:cx,z:maxZ+1.25,centerX:cx,centerZ:cz,width:w,depth:d,height,door:doorPivot,windows:buildingWindowPivots,open:false,kind:'house',showcase:showcaseHouse};
   interactiveBuildings.push(houseAccess);
   if(showcaseHouse){
    // One fully dressed first home: shaded veranda, entrance steps, columns,
    // sill details, planter boxes and a small front-yard boundary.
    const porchMat=new THREE.MeshStandardMaterial({color:0xe2d5c0,roughness:.9});
    const woodMat=new THREE.MeshStandardMaterial({color:0x76513a,roughness:.84});
    const ironMat=new THREE.MeshStandardMaterial({color:0x303d3b,metalness:.55,roughness:.48});
    const porchWidth=Math.min(4.8,Math.max(2.8,w*.72));
    const porch=new THREE.Mesh(new THREE.BoxGeometry(porchWidth,.16,1.55),porchMat);
    porch.position.set(cx,.13,maxZ+.82);porch.receiveShadow=true;group.add(porch);
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(porchWidth+.35,.16,1.75),new THREE.MeshStandardMaterial({color:0x8c5140,roughness:.82}));
    canopy.position.set(cx,2.85,maxZ+.83);canopy.castShadow=true;group.add(canopy);
    for(const px of [cx-porchWidth*.43,cx+porchWidth*.43]){
     const column=new THREE.Mesh(new THREE.BoxGeometry(.2,2.65,.2),porchMat);column.position.set(px,1.48,maxZ+.96);column.castShadow=true;group.add(column);
     const base=new THREE.Mesh(new THREE.BoxGeometry(.34,.16,.34),porchMat);base.position.set(px,.16,maxZ+.96);group.add(base);
    }
    for(let step=0;step<3;step++){const stair=new THREE.Mesh(new THREE.BoxGeometry(1.7,.13,.34),porchMat);stair.position.set(cx,.065+step*.12,maxZ+1.62+step*.34);group.add(stair);}
    for(const px of [cx-porchWidth*.31,cx+porchWidth*.31]){
     const planter=new THREE.Mesh(new THREE.BoxGeometry(.72,.38,.58),new THREE.MeshStandardMaterial({color:0x9b7656,roughness:.95}));planter.position.set(px,.22,maxZ+1.12);group.add(planter);
     const foliage=new THREE.Mesh(new THREE.SphereGeometry(.38,9,7),new THREE.MeshStandardMaterial({color:0x477044,roughness:1}));foliage.position.set(px,.62,maxZ+1.12);foliage.scale.y=1.25;group.add(foliage);
    }
    // Front compound wall and a two-leaf metal pedestrian gate.
    for(const [px,pz,pw,pd] of [[cx-w*.42,maxZ+2.45,.16,1.5],[cx+w*.42,maxZ+2.45,.16,1.5],[cx,maxZ+3.1,w*.84,.16]]){
     const wall=new THREE.Mesh(new THREE.BoxGeometry(pw,.95,pd),porchMat);wall.position.set(px,.48,pz);wall.castShadow=true;group.add(wall);
    }
    for(const side of [-1,1]){
     const leaf=new THREE.Group();leaf.position.set(cx+side*.78,.05,maxZ+2.4);
     const panel=new THREE.Mesh(new THREE.BoxGeometry(.76,.95,.07),ironMat);panel.position.x=-side*.38;leaf.add(panel);
     for(let bar=0;bar<5;bar++){const rail=new THREE.Mesh(new THREE.BoxGeometry(.035,.88,.09),porchMat);rail.position.set(-side*(.12+bar*.13),.48,0);leaf.add(rail);}
     leaf.userData.gateLeaf=true;leaf.userData.swing=side*1.05;group.add(leaf);houseAccess.gateLeaves=houseAccess.gateLeaves||[];houseAccess.gateLeaves.push(leaf);
    }
    const houseSignCanvas=typeof document!=='undefined'?document.createElement('canvas'):null;
    if(houseSignCanvas){houseSignCanvas.width=512;houseSignCanvas.height=128;const ctx=houseSignCanvas.getContext('2d');if(ctx){ctx.fillStyle='#f1e6d2';ctx.fillRect(0,0,512,128);ctx.fillStyle='#594536';ctx.font='bold 42px Arial';ctx.textAlign='center';ctx.fillText('HOME',256,82);const texture=new THREE.CanvasTexture(houseSignCanvas);texture.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.32),new THREE.MeshBasicMaterial({map:texture,transparent:true}));sign.position.set(cx,1.1,maxZ+3.02);group.add(sign);}}
   }
  }
  if(!hut&&(buildingType==='retail'||buildingType==='commercial'||tags.shop)){
   const awningMat=new THREE.MeshStandardMaterial({color:[0xb84e3e,0xe0c17b,0x477b83,0x64814c][index%4],roughness:.8});
   const awning=new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.8,Math.min(w-0.3,5.5)),.16,.85),awningMat);
   awning.position.set(cx,2.45,maxZ+.43);group.add(awning);
   const shopGlass=new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.2,Math.min(w-0.5,4.8)),1.25,.08),new THREE.MeshStandardMaterial({color:0x47666b,metalness:.12,roughness:.32}));
   shopGlass.position.set(cx,1.25,maxZ+.105);group.add(shopGlass);
  }else if(buildingType==='apartments'||buildingType==='residential'){
   const balconyMat=new THREE.MeshStandardMaterial({color:0xd8d0c2,roughness:.78});
   for(let floor=1;floor<Math.min(4,Math.floor(height/3));floor++){
    const balcony=new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2,w*.42),.12,.62),balconyMat);
    balcony.position.set(cx,Math.min(height-1,floor*3+.25),maxZ+.25);group.add(balcony);
    const rail=new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2,w*.42),.48,.07),new THREE.MeshStandardMaterial({color:0x697b7a,metalness:.3,roughness:.6}));
    rail.position.set(cx,Math.min(height-.75,floor*3+.52),maxZ+.52);group.add(rail);
   }
  }
 }
 // Distinguish flat concrete roofs, tin/thatched small structures and pitched residential roofs.
 const roofTag=String(tags['roof:shape']||'').toLowerCase(),roofType=String(tags['roof:material']||'').toLowerCase();
 const roofColor=roofType.includes('metal')||roofType.includes('sheet')?0x777b78:hut?0x88745b:0x9c8c78;
 const roofMat=new THREE.MeshStandardMaterial({color:roofColor,roughness:.96,metalness:roofType.includes('metal')?.22:.02});
 if(!hut&&(buildingType==='house'||buildingType==='detached'||buildingType==='residential')&&w>5&&d>5){
  const tankMat=new THREE.MeshStandardMaterial({color:0x66777a,roughness:.62,metalness:.12});
  const tank=new THREE.Mesh(new THREE.CylinderGeometry(.58,.58,1.05,12),tankMat);
  tank.position.set(cx,height+.72,cz);group.add(tank);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,.09,12),new THREE.MeshStandardMaterial({color:0x879597,roughness:.5}));
  lid.position.set(cx,height+1.29,cz);group.add(lid);
 }
 if(roofTag==='gabled'||roofTag==='hipped'||roofTag==='pyramidal'){
  const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,Math.min(2.2,Math.max(w,d)*.28),4),roofMat);roof.position.set(cx,height+.45,cz);roof.rotation.y=Math.PI/4;group.add(roof);
 }else{
  const roof=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.8,w-.12),.16,Math.max(.8,d-.12)),roofMat);roof.position.set(cx,height+.08,cz);group.add(roof);
 }
 // Rooftop tanks, small service rooms and parapet edges add the familiar layered skyline.
 if(!hut&&height>4.2&&index%7===0){
  const tankMat=new THREE.MeshStandardMaterial({color:0x687b7e,roughness:.62,metalness:.12});
  const tank=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.92,10),tankMat);tank.position.set(cx-w*.2,height+.62,cz+d*.18);group.add(tank);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.07,10),new THREE.MeshStandardMaterial({color:0x98a3a0,roughness:.5}));lid.position.set(cx-w*.2,height+1.12,cz+d*.18);group.add(lid);
 }
 if(!hut&&w>5&&d>5&&height>5.5){
  const parapetMat=new THREE.MeshStandardMaterial({color:0xb8b0a2,roughness:.9});
  const y=height+.28;
  for(const [px,pz,pw,pd] of [[cx,minZ,w,.12],[cx,maxZ,w,.12],[minX,cz,.12,d],[maxX,cz,.12,d]]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(pw,.48,pd),parapetMat);rail.position.set(px,y,pz);group.add(rail);
  }
 }
}

function addLanduse(THREE,group,way){
 const tags=way.tags||{},points=(way.geometry||[]).map(p=>project(p.lat,p.lon));if(points.length<4)return;
 const kind=tags.landuse||tags.natural||tags.leisure;
 // Residential/commercial/industrial landuse describes an area, not a solid green tile.
 // Let the individual mapped buildings and streets define those neighbourhoods.
 if(['residential','commercial','retail','industrial'].includes(kind))return;
 const shape=new THREE.Shape();shape.moveTo(points[0].x,points[0].z);for(let i=1;i<points.length;i++)shape.lineTo(points[i].x,points[i].z);shape.closePath();
 const colors={grass:0x71845b,meadow:0x82916a,forest:0x405b40,wood:0x405b40,cemetery:0x647957,recreation_ground:0x71875d,allotments:0x75875f,water:0x477f99,park:0x668457,garden:0x718b60,playground:0x9a9b69,pitch:0x63845d,scrub:0x778064};
 const color=colors[kind];if(color===undefined)return;
 const material=new THREE.MeshStandardMaterial({color,roughness:.98,transparent:kind==='water',opacity:kind==='water'?.92:1,side:THREE.DoubleSide});
 // Shape coordinates use projected (x,z); +90° maps the second shape axis to world +Z.
 const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);mesh.rotation.x=Math.PI/2;mesh.position.y=kind==='water'?-.025:-.115;mesh.receiveShadow=true;group.add(mesh);
}
function addPlaceModel(THREE,group,point){
 const g=new THREE.Group();g.position.set(point.x,0,point.z);
 const put=(geo,material,x,y,z,ry=0)=>{const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=true;m.receiveShadow=true;g.add(m);return m};
 const stone=new THREE.MeshStandardMaterial({color:0xc5b69a,roughness:.9});
 const cream=new THREE.MeshStandardMaterial({color:0xe0d4bd,roughness:.88});
 const roof=new THREE.MeshStandardMaterial({color:0x9a5540,roughness:.85});
 const dark=new THREE.MeshStandardMaterial({color:0x27323a,roughness:.45});
 const green=new THREE.MeshStandardMaterial({color:0x426b3c,roughness:1});
 const sign=new THREE.MeshStandardMaterial({color:0x176b79,roughness:.7});
 const name=String(point.name||'').toLowerCase();
 if(point.kind==='landmark'&&(name.includes('ghanta')||name.includes('clock'))){
  // Damoh's recognizable pale pink/cream circular clock tower: open arched ground floor,
  // rounded clock drum, four clock faces and a projecting railed balcony.
  const pink=new THREE.MeshStandardMaterial({color:0xd9aaa0,roughness:.88});
  const pale=new THREE.MeshStandardMaterial({color:0xe8d9c5,roughness:.84});
  const clockFace=new THREE.MeshStandardMaterial({color:0xf4ead6,roughness:.58});
  const iron=new THREE.MeshStandardMaterial({color:0x343b3a,metalness:.48,roughness:.48});
  put(new THREE.CylinderGeometry(2.7,2.9,1.15,12),stone,0,.58,0);
  put(new THREE.CylinderGeometry(2.25,2.45,1.9,12),pink,0,2.05,0);
  // Four open arch bays at street level with substantial corner piers.
  for(let side=0;side<4;side++){
   const a=side*Math.PI/2,x=Math.sin(a)*1.62,z=Math.cos(a)*1.62;
   put(new THREE.BoxGeometry(.38,2.45,.42),pale,x,2.25,z,a);
   const arch=put(new THREE.TorusGeometry(.72,.13,8,18,Math.PI),pale,Math.sin(a)*1.62,3.35,Math.cos(a)*1.62,a);
   arch.rotation.x=Math.PI/2;
  }
  put(new THREE.CylinderGeometry(1.72,1.9,5.1,16),pink,0,5.55,0);
  // Moulded bands and balcony rings visible from the street.
  for(const y of [3.45,7.9,8.25,10.1])put(new THREE.CylinderGeometry(y===8.25?2.25:1.95,y===8.25?2.25:1.95,.16,24),pale,0,y,0);
  put(new THREE.CylinderGeometry(2.28,2.28,.16,24),stone,0,8.35,0);
  for(let i=0;i<20;i++){const a=i*Math.PI/10;put(new THREE.CylinderGeometry(.035,.035,.72,6),iron,Math.sin(a)*2.18,8.75,Math.cos(a)*2.18);}
  put(new THREE.CylinderGeometry(1.95,1.95,.12,24),iron,0,9.12,0);
  // Four clock dials, each turned toward one street approach.
  for(let side=0;side<4;side++){
   const a=side*Math.PI/2,x=Math.sin(a)*1.62,z=Math.cos(a)*1.62;
   const dial=put(new THREE.CircleGeometry(.63,32),clockFace,x,6.2,z,a);
   dial.rotation.y=a;
   const rim=put(new THREE.TorusGeometry(.66,.075,8,32),pale,x,6.2,z,a);rim.rotation.y=a;
   const hand1=put(new THREE.BoxGeometry(.055,.38,.045),iron,x,6.28,z,a);
   const hand2=put(new THREE.BoxGeometry(.30,.055,.045),iron,x,6.2,z,a);
  }
  put(new THREE.CylinderGeometry(1.85,2.05,.55,16),pale,0,9.55,0);
  put(new THREE.SphereGeometry(1.55,16,10,0,Math.PI*2,0,Math.PI/2),pink,0,9.82,0);
  put(new THREE.ConeGeometry(.28,.65,12),roof,0,11.25,0);
  // Low market shopfronts and awnings around the central junction.
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,r=7.2,x=Math.sin(a)*r,z=Math.cos(a)*r;
   put(new THREE.BoxGeometry(3.5,2.7,2.8),i%2?cream:stone,x,1.35,z,a);
   put(new THREE.BoxGeometry(3.7,.34,3),roof,x,2.85,z,a);
   put(new THREE.BoxGeometry(2.5,.95,.12),sign,x,2.0,z+Math.cos(a)*1.43,a);
  }
 }else if(point.kind==='medical'||name.includes('hospital')){
  put(new THREE.BoxGeometry(10,4.8,7),cream,0,2.4,0);
  put(new THREE.BoxGeometry(3.6,1.1,.25),sign,0,4.5,-3.62);
  put(new THREE.BoxGeometry(.55,2.2,.3),new THREE.MeshStandardMaterial({color:0xf5f5f5}),0,4.55,-3.8);
  put(new THREE.BoxGeometry(2.1,.55,.3),new THREE.MeshStandardMaterial({color:0xf5f5f5}),0,4.55,-3.82);
 }else if(point.kind==='transport'){
  put(new THREE.BoxGeometry(12,3.5,7),cream,0,1.75,0);
  put(new THREE.BoxGeometry(13,.35,8),roof,0,3.65,0);
  put(new THREE.BoxGeometry(7,1,.22),sign,0,3,-3.58);
 }else if(point.kind==='fuel'){
  put(new THREE.BoxGeometry(9,.35,7),cream,0,3.4,0);
  for(const x of [-3,3])put(new THREE.BoxGeometry(.3,3.2,.3),stone,x,1.6,0);
  for(const x of [-2.4,0,2.4]){put(new THREE.BoxGeometry(1.1,1.7,1.1),sign,x,.85,-1.3);put(new THREE.BoxGeometry(.7,.12,.12),cream,x,1.45,-1.3);}
 }else if(point.kind==='landmark'||name.includes('mandir')||name.includes('temple')){
  put(new THREE.BoxGeometry(6,1,5),stone,0,.5,0);
  put(new THREE.BoxGeometry(4.5,3.2,3.8),cream,0,2.6,0);
  put(new THREE.CylinderGeometry(.15,.8,4.8,8),roof,0,6.6,0);
  put(new THREE.ConeGeometry(1.15,1.5,8),roof,0,9.7,0);
  put(new THREE.BoxGeometry(1.15,2,.18),dark,0,1.9,-1.98);
 }else if(point.kind==='parking'){
  put(new THREE.BoxGeometry(12,.18,9),new THREE.MeshStandardMaterial({color:0x555b5e,roughness:1}),0,.09,0);
  for(let x=-4.5;x<=4.5;x+=3)put(new THREE.BoxGeometry(.09,.025,7),cream,x,.2,0);
  put(new THREE.BoxGeometry(3.5,1.4,.18),sign,0,.95,-4.3);
 }else if(point.kind==='leisure'){
  put(new THREE.CylinderGeometry(4.8,4.8,.16,16),green,0,.08,0);
  for(const [x,z] of [[-2,-1],[2,1],[-1,2],[2,-2]]){put(new THREE.CylinderGeometry(.12,.2,2,6),stone,x,1,z);put(new THREE.SphereGeometry(1.05,8,7),green,x,2.1,z);}
 }else if(point.kind==='shop'){
  put(new THREE.BoxGeometry(5.5,3.2,4),cream,0,1.6,0);
  put(new THREE.BoxGeometry(5.8,.45,1),roof,0,3.05,-2.15);
  put(new THREE.BoxGeometry(3.5,1.1,.16),sign,0,2.5,-2.08);
 }else return;
 group.add(g);
}

function addTextLabel(THREE,group,text,x,z,kind='place'){
 if(!text||typeof document==='undefined')return;
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle=kind==='road'?'rgba(25,42,52,.82)':'rgba(20,48,38,.88)';
 ctx.beginPath();ctx.roundRect(8,8,496,112,22);ctx.fill();
 ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=4;ctx.stroke();
 ctx.fillStyle='#fff';ctx.font='bold 42px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
 let label=text.length>25?text.slice(0,23)+'…':text;ctx.fillText(label,256,64,460);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true}));
 sprite.position.set(x,kind==='road'?3.2:6,z);sprite.scale.set(kind==='road'?13:16,kind==='road'?3.25:4,1);group.add(sprite);
 if(kind!=='road'){
  const marker=new THREE.Mesh(new THREE.CylinderGeometry(.32,.48,.7,8),new THREE.MeshStandardMaterial({color:0xf2b544,emissive:0x49300a}));
  marker.position.set(x,.38,z);group.add(marker);
 }
}
function addStreetNameSign(THREE,group,name,x,z,rotation=0){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=180;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#174b68';ctx.fillRect(0,0,768,180);
 ctx.strokeStyle='#f0d58a';ctx.lineWidth=10;ctx.strokeRect(8,8,752,164);
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 48px Arial';ctx.fillText('DAMOH',384,55);
 ctx.font='bold 58px Arial';ctx.fillText(String(name).toUpperCase(),384,119,710);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const board=new THREE.Mesh(new THREE.PlaneGeometry(4.4,1.05),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
 board.position.set(x,3.55,z);board.rotation.y=rotation;group.add(board);
 const postMat=new THREE.MeshStandardMaterial({color:0x555b5a,metalness:.35,roughness:.7});
 for(const dx of [-1.85,1.85]){
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,3.1,7),postMat);
  const ox=Math.cos(rotation)*dx,oz=-Math.sin(rotation)*dx;
  post.position.set(x+ox,1.55,z+oz);group.add(post);
 }
}
function addLocalitySign(THREE,group,name,x,z){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#174e4b';ctx.fillRect(0,0,1024,256);
 ctx.strokeStyle='#e6c477';ctx.lineWidth=14;ctx.strokeRect(12,12,1000,232);
 ctx.fillStyle='#fff7df';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 56px Arial';ctx.fillText('DAMOH CITY • LOCALITY',512,82,940);
 ctx.font='bold 76px Arial';ctx.fillText(String(name).toUpperCase(),512,174,940);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const board=new THREE.Mesh(new THREE.PlaneGeometry(8.5,2.12),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,transparent:false}));
 board.position.set(x,4.1,z);group.add(board);
 const postMat=new THREE.MeshStandardMaterial({color:0x555b5a,metalness:.35,roughness:.7});
 for(const dx of [-3.45,3.45]){const post=new THREE.Mesh(new THREE.BoxGeometry(.18,3.8,.2),postMat);post.position.set(x+dx,1.9,z);post.castShadow=true;group.add(post);}
}
function addLocalityBoundary(THREE,group,geometry){
 const pts=(geometry||[]).map(p=>project(p.lat,p.lon));
 if(pts.length<4)return;
 const vertices=pts.map(p=>new THREE.Vector3(p.x,.24,p.z));
 const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vertices),new THREE.LineBasicMaterial({color:0xe0bd69,transparent:true,opacity:.38,depthWrite:false}));
 group.add(line);
}
export async function loadDamohCity(scene,THREE){
 const elements=await getOSM();const group=new THREE.Group();group.name='Damoh OpenStreetMap city';
 const roads=roadMaterial(THREE,0x34383d),buildings=new THREE.Group();buildings.name='Damoh OSM buildings';
 const markings={yellow:new THREE.MeshBasicMaterial({color:0xe8c34e}),white:new THREE.MeshBasicMaterial({color:0xe8e8df}),edge:new THREE.MeshBasicMaterial({color:0xcbd0d1})};
 const labels=new THREE.Group();labels.name='Damoh street and landmark labels';
 let roadCount=0,buildingCount=0,placeCount=0,roadLabels=0,roadsideCount=0;const roadNetwork=[],roadEndpoints=[],trafficSignals=[],points=[],seenPlaces=new Set();
 for(const way of elements){
  if(way.type==='node'&&way.tags?.highway==='traffic_signals'){
   const p=project(way.lat,way.lon),lamps=[];
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,4.8,7),new THREE.MeshStandardMaterial({color:0x343b40}));
   pole.position.set(p.x,2.4,p.z);group.add(pole);
   const head=new THREE.Mesh(new THREE.BoxGeometry(.65,1.65,.55),new THREE.MeshStandardMaterial({color:0x171d22}));
   head.position.set(p.x,5.05,p.z);group.add(head);
   for(let i=0;i<3;i++){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),new THREE.MeshBasicMaterial({color:0x292929}));lamp.position.set(p.x,5.55-i*.5,p.z+.29);group.add(lamp);lamps.push(lamp);}
   trafficSignals.push({...p,lamps,phaseOffset:((Math.abs(Math.round(p.x*7+p.z*11))%8)*1.7)});
  }
  if(way.type==='way'&&way.geometry){
   if(way.tags?.landuse||way.tags?.natural==='water'||way.tags?.natural==='wood'||way.tags?.leisure==='park'||way.tags?.leisure==='garden'||way.tags?.leisure==='playground'||way.tags?.leisure==='pitch')addLanduse(THREE,group,way);
   if(way.tags?.highway){addRoad(THREE,group,way,roads,markings);if(roadsideCount<260)roadsideCount+=addRoadsideDetails(THREE,group,way,roadsideCount);roadCount++;const route=way.geometry.map(p=>project(p.lat,p.lon));if(route.length>1){roadNetwork.push(route);const refs=way.nodes||[];roadEndpoints.push({start:refs[0]!=null?String(refs[0]):null,end:refs.length?String(refs[refs.length-1]):null});}
    if(way.tags.name&&roadLabels<45&&way.geometry.length>3){
     const mid=way.geometry[Math.floor(way.geometry.length/2)],p=project(mid.lat,mid.lon);
     addTextLabel(THREE,labels,way.tags.name,p.x,p.z,'road');
     if(roadLabels<22){
      const before=project(way.geometry[Math.max(0,Math.floor(way.geometry.length/2)-1)].lat,way.geometry[Math.max(0,Math.floor(way.geometry.length/2)-1)].lon);
      const after=project(way.geometry[Math.min(way.geometry.length-1,Math.floor(way.geometry.length/2)+1)].lat,way.geometry[Math.min(way.geometry.length-1,Math.floor(way.geometry.length/2)+1)].lon);
      const dx=after.x-before.x,dz=after.z-before.z,len=Math.hypot(dx,dz)||1,offset=width/2+1.35;
      const sx=p.x+(-dz/len)*offset,sz=p.z+(dx/len)*offset;
      addStreetNameSign(THREE,labels,way.tags.name,sx,sz,Math.atan2(dx,dz));
     }
     roadLabels++;
    }
   }else if(way.tags?.building){addBuilding(THREE,buildings,way,buildingCount++,interactiveBuildings);}
  }
  const tags=way.tags||{};
  const municipalName=/ghanta ghar|clock tower|nehru park|bela taal|dayal park|joggers park|jata shankar|maharana pratap chowk/i.test(tags.name||'');
  const category=tags.amenity||tags.shop||tags.tourism||tags.historic||tags.railway||tags.leisure||tags.sport||tags.public_transport||tags.natural||tags.emergency||tags.office||tags.craft||tags.place||(municipalName?'municipal_landmark':null);
  if(tags.name&&category&&placeCount<140){
   const point=way.type==='node'?{lat:way.lat,lon:way.lon}:(way.center||(way.geometry?.length?way.geometry[Math.floor(way.geometry.length/2)]:null));
   const key=String(tags.name).toLowerCase();
   if(point&&!seenPlaces.has(key)){
    seenPlaces.add(key);const p=project(point.lat,point.lon);
    const kind=tags.amenity==='fuel'?'fuel':tags.amenity==='hospital'||tags.amenity==='clinic'?'medical':tags.amenity==='parking'?'parking':tags.amenity==='bus_station'||tags.railway==='station'||tags.public_transport?'transport':tags.shop||tags.amenity==='marketplace'?'shop':tags.tourism||tags.historic||tags.amenity==='place_of_worship'||municipalName?'landmark':tags.leisure?'leisure':tags.place?'neighbourhood':'place';
    if(kind==='neighbourhood'){
     addLocalitySign(THREE,labels,tags.name,p.x,p.z);
     if(way.type==='way'&&way.geometry)addLocalityBoundary(THREE,labels,way.geometry);
    }else addTextLabel(THREE,labels,tags.name,p.x,p.z,'place');
    points.push({id:String(way.id),name:tags.name,category,kind,x:p.x,z:p.z,lat:point.lat,lon:point.lon});
    if(kind!=='place')addPlaceModel(THREE,group,{name:tags.name,kind,x:p.x,z:p.z});
    placeCount++;
   }
  }
 }
 const buildingCollision=[];
 for(const way of elements){if(way.type!=='way'||!way.tags?.building||!Array.isArray(way.geometry)||way.geometry.length<4)continue;const points=way.geometry.map(p=>project(p.lat,p.lon));let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(const p of points){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)}buildingCollision.push({points,minX,maxX,minZ,maxZ})}
 const nodeRoutes=new Map();
 roadEndpoints.forEach((ends,routeIndex)=>{
  for(const endpoint of ['start','end']){
   const nodeId=ends[endpoint];if(!nodeId)continue;
   if(!nodeRoutes.has(nodeId))nodeRoutes.set(nodeId,[]);
   nodeRoutes.get(nodeId).push({routeIndex,endpoint});
  }
 });
 const roadConnections=roadEndpoints.map((ends,routeIndex)=>{
  const connections={start:[],end:[]};
  for(const endpoint of ['start','end']){
   const nodeId=ends[endpoint];
   if(nodeId)connections[endpoint]=(nodeRoutes.get(nodeId)||[]).filter(link=>link.routeIndex!==routeIndex);
  }
  return connections;
 });
 group.add(buildings);group.add(labels);scene.add(group);
 const attribution=document.createElement('div');attribution.id='osm-attribution';attribution.textContent='© OpenStreetMap contributors';document.body.appendChild(attribution);
 return {roads:roadCount,buildings:buildingCount,places:placeCount,points,streetLabels:roadLabels,roadsideDetails:roadsideCount,roadNetwork,roadConnections,trafficSignals,buildingCollision,interactiveBuildings,bbox:BBOX,center:CENTER};
}
