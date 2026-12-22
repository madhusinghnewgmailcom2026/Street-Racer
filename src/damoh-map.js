// Free, data-driven Damoh city geometry from OpenStreetMap.
// Attribution: © OpenStreetMap contributors, ODbL 1.0.
const CENTER={lat:23.8396,lon:79.4444};
const BBOX='23.825,79.425,23.855,79.465';
const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const metersPerLon=111320*Math.cos(CENTER.lat*Math.PI/180);
function project(lat,lon){return {x:(lon-CENTER.lon)*metersPerLon,z:-(lat-CENTER.lat)*111320}}
function roadWidth(kind){return ({motorway:15,trunk:13,primary:11,secondary:9,tertiary:7,residential:5.5,unclassified:5,service:3.5})[kind]||5}
function roadMaterial(THREE,color){return new THREE.MeshStandardMaterial({color,roughness:.96,metalness:0})}
async function getOSM(){
 const query='[out:json][timeout:35];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"]('+BBOX+');way["building"]('+BBOX+'););out geom;';
 let last;
 for(const endpoint of endpoints){
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),42000);
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(query),signal:controller.signal});
   clearTimeout(timer);
   if(!response.ok)throw new Error('OpenStreetMap service returned '+response.status);
   const data=await response.json();if(!Array.isArray(data.elements))throw new Error('Invalid OpenStreetMap response');
   return data.elements;
  }catch(error){last=error;}
 }
 throw last||new Error('OpenStreetMap data unavailable');
}
function addRoad(THREE,group,way,material){
 const points=(way.geometry||[]).map(p=>project(p.lat,p.lon));if(points.length<2)return;
 const width=roadWidth(way.tags?.highway);
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);if(len<.5)continue;
  const nx=-dz/len*width/2,nz=dx/len*width/2;
  const vertices=[p.x+nx,.015,p.z+nz,p.x-nx,.015,p.z-nz,q.x-nx,.015,q.z-nz,q.x+nx,.015,q.z+nz];
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);
 }
}
function addBuilding(THREE,group,way,index){
 const points=(way.geometry||[]).map(p=>project(p.lat,p.lon));if(points.length<4)return;
 const shape=new THREE.Shape();shape.moveTo(points[0].x,points[0].z);for(let i=1;i<points.length;i++)shape.lineTo(points[i].x,points[i].z);shape.closePath();
 const levels=Number(way.tags?.['building:levels'])||0;
 const height=Math.max(3,Number(way.tags?.height)|| (levels?levels*3.1:5+(index%5)*1.5));
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
 // Shape XY becomes world XZ; extrusion depth becomes world height.
 geometry.rotateX(-Math.PI/2);geometry.translate(0,height,0);
 const palette=[0xc9b99e,0xb8c2c2,0xd5d0c3,0xa99a87,0xc4c8bb];
 const material=new THREE.MeshStandardMaterial({color:palette[index%palette.length],roughness:.9});
 const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
}
export async function loadDamohCity(scene,THREE){
 const elements=await getOSM();const group=new THREE.Group();group.name='Damoh OpenStreetMap city';
 const roads=roadMaterial(THREE,0x34383d),buildings=new THREE.Group();buildings.name='Damoh OSM buildings';
 let roadCount=0,buildingCount=0;
 for(const way of elements){if(way.type!=='way'||!way.geometry)continue;
  if(way.tags?.highway){addRoad(THREE,group,way,roads);roadCount++;}
  else if(way.tags?.building){addBuilding(THREE,buildings,way,buildingCount++);}
 }
 group.add(buildings);scene.add(group);
 const attribution=document.createElement('div');attribution.id='osm-attribution';attribution.textContent='© OpenStreetMap contributors';document.body.appendChild(attribution);
 return {roads:roadCount,buildings:buildingCount,bbox:BBOX,center:CENTER};
}
