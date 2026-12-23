// Original, lightweight skinned humanoid fallback for Street Racer X.
// One SkinnedMesh, a complete humanoid hierarchy and damped procedural poses.
import { solveTwoBoneLegIK } from './human-foot-ik.js';
export function createProceduralHumanoid(THREE) {
  const group = new THREE.Group();
  group.name = 'Street Racer X original skinned humanoid';
  const bones = {};
  const allBones = [];
  const makeBone = (name, parent, position) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(position[0], position[1], position[2]);
    (parent || group).add(bone);
    bones[name] = bone;
    allBones.push(bone);
    return bone;
  };

  const root = makeBone('Root', null, [0, 0, 0]);
  const hips = makeBone('Hips', root, [0, .94, 0]);
  const spine = makeBone('Spine', hips, [0, .12, 0]);
  const chest = makeBone('Chest', spine, [0, .22, 0]);
  const neck = makeBone('Neck', chest, [0, .18, 0]);
  const head = makeBone('Head', neck, [0, .14, 0]);
  const parts = [];
  const materials = [
    new THREE.MeshStandardMaterial({ color: 0xb87955, roughness: .82 }),
    new THREE.MeshStandardMaterial({ color: 0x263b55, roughness: .76 }),
    new THREE.MeshStandardMaterial({ color: 0x182431, roughness: .88 }),
    new THREE.MeshStandardMaterial({ color: 0x111820, roughness: .92 }),
    new THREE.MeshStandardMaterial({ color: 0x9b654b, roughness: .86 })
  ];
  const boneIndex = name => allBones.indexOf(bones[name]);
  const addEllipsoid = (name, center, scale, boneName, materialIndex) => {
    const geometry = new THREE.SphereGeometry(1, 18, 14);
    geometry.scale(scale[0], scale[1], scale[2]);
    geometry.translate(center[0], center[1], center[2]);
    geometry.computeVertexNormals();
    parts.push({ geometry, bone: boneIndex(boneName), material: materialIndex, name });
  };
  const segment = (name, a, b, width, depth, boneName, materialIndex) => {
    const center = [(a[0]+b[0])*.5, (a[1]+b[1])*.5, (a[2]+b[2])*.5];
    const length = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2])*.58;
    addEllipsoid(name, center, [width, Math.max(width,length), depth], boneName, materialIndex);
  };

  addEllipsoid('Pelvis', [0,.94,0], [.205,.145,.135], 'Hips', 1);
  addEllipsoid('Abdomen', [0,1.13,0], [.17,.19,.12], 'Spine', 1);
  addEllipsoid('Chest volume', [0,1.36,0], [.255,.235,.145], 'Chest', 1);
  addEllipsoid('Neck volume', [0,1.59,0], [.075,.105,.075], 'Neck', 0);
  addEllipsoid('Head volume', [0,1.735,0], [.125,.155,.12], 'Head', 0);
  addEllipsoid('Hair cap', [0,1.82,-.012], [.13,.085,.125], 'Head', 3);
  addEllipsoid('Nose', [0,1.72,-.112], [.025,.035,.025], 'Head', 4);
  for (const side of [-1,1]) {
    const suffix = side < 0 ? 'L' : 'R';
    const shoulder = makeBone('Shoulder_'+suffix, chest, [side*.235,.105,0]);
    const upperArm = makeBone('UpperArm_'+suffix, shoulder, [side*.115,-.035,0]);
    const forearm = makeBone('Forearm_'+suffix, upperArm, [0,-.285,0]);
    makeBone('Hand_'+suffix, forearm, [0,-.255,-.008]);
    const hip = makeBone('Thigh_'+suffix, hips, [side*.115,-.055,0]);
    makeBone('Knee_'+suffix, hip, [0,-.385,0]);
    const ankle = makeBone('Ankle_'+suffix, bones['Knee_'+suffix], [0,-.365,0]);
    makeBone('Foot_'+suffix, ankle, [0,-.035,-.055]);
    const shoulderPos=[side*.255,1.465,0], elbowPos=[side*.35,1.14,0], wristPos=[side*.35,.88,-.008];
    addEllipsoid('Shoulder pad '+suffix, shoulderPos, [.125,.125,.125], 'Shoulder_'+suffix, 1);
    segment('Upper arm '+suffix, shoulderPos, elbowPos, .078,.078,'UpperArm_'+suffix,1);
    addEllipsoid('Elbow '+suffix, elbowPos,[.071,.071,.071],'Forearm_'+suffix,0);
    segment('Forearm '+suffix,elbowPos,wristPos,.061,.063,'Forearm_'+suffix,0);
    addEllipsoid('Hand '+suffix,[side*.35,.825,-.02],[.065,.085,.043],'Hand_'+suffix,0);
    for(let f=0;f<4;f++)addEllipsoid('Finger '+suffix+f,[side*(.31+f*.025),.755,-.035],[.012,.045,.014],'Hand_'+suffix,0);
    const hipPos=[side*.115,.885,0],kneePos=[side*.12,.50,0],anklePos=[side*.12,.135,0];
    addEllipsoid('Hip joint '+suffix,hipPos,[.115,.12,.12],'Thigh_'+suffix,1);
    segment('Thigh '+suffix,hipPos,kneePos,.105,.11,'Thigh_'+suffix,2);
    addEllipsoid('Knee joint '+suffix,kneePos,[.078,.082,.082],'Knee_'+suffix,2);
    segment('Shin '+suffix,kneePos,anklePos,.068,.073,'Knee_'+suffix,2);
    addEllipsoid('Ankle '+suffix,anklePos,[.062,.065,.065],'Ankle_'+suffix,0);
    addEllipsoid('Foot '+suffix,[side*.12,.075,-.105],[.078,.07,.155],'Foot_'+suffix,3);
  }

  const positions=[], normals=[], skinIndices=[], skinWeights=[], indices=[], groups=[];
  let vertexOffset=0,indexOffset=0;
  for(const part of parts){
    const g=part.geometry, p=g.attributes.position, n=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      skinIndices.push(part.bone,0,0,0);
      skinWeights.push(1,0,0,0);
    }
    const ix=g.index;
    if(ix){for(let i=0;i<ix.count;i++)indices.push(ix.getX(i)+vertexOffset);}
    else{for(let i=0;i<p.count;i++)indices.push(i+vertexOffset);}
    const count=indices.length-indexOffset;
    groups.push({start:indexOffset,count,materialIndex:part.material});
    indexOffset+=count;vertexOffset+=p.count;g.dispose();
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  geometry.setIndex(indices);
  for(const g of groups)geometry.addGroup(g.start,g.count,g.materialIndex);
  geometry.computeBoundingSphere();
  const skeleton=new THREE.Skeleton(allBones);
  const mesh=new THREE.SkinnedMesh(geometry,materials);
  mesh.name='Original humanoid skinned body';
  mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.add(root);
  group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(skeleton);
  mesh.frustumCulled=false;
  group.userData.bones=bones;
  group.userData.skeleton=skeleton;

  // Idle breathing has its own clock so the character never freezes when still.
  let idleClock=0;
  group.userData.updatePose=(state,dt,phase,speedFactor,posture,verticalVelocity,sideInput,footTargets=null)=>{
    const damp=(object,key,value,rate)=>{object[key]=THREE.MathUtils.damp(object[key],value,rate,dt)};
    idleClock+=Math.min(Math.max(dt,0),.05);
    const moving=speedFactor>.045;
    const fast=state==='sprint'||state==='run';
    const crouch=posture==='crouching',prone=posture==='prone';
    const airborne=state==='jump'||state==='falling';
    const landing=state==='landing'||state==='landing-recovery';
    const turning=state==='turn-left'||state==='turn-right'||state==='turn-180';
    const stride=(state==='sprint'?.82:state==='run'?.66:state==='jog'?.54:.44)*Math.min(1,speedFactor);
    const breath=Math.sin(idleClock*1.55);
    const recovery=state==='getting-up'||state==='landing-recovery';
    damp(hips.position,'y',prone?.36:crouch?.66:.94,10);
    damp(hips.rotation,'x',prone?-1.48:landing?.10:recovery?-.16:0,8);
    damp(hips.rotation,'z',turning?Math.sin(idleClock*8)*.035:0,7);
    damp(spine.rotation,'x',prone?-.10:crouch?.18:airborne?-.13:landing?.18:recovery?-.10:fast?-.10:breath*.012-.025,8);
    damp(spine.rotation,'z',-sideInput*.065,8);
    damp(chest.rotation,'x',prone?-.06:crouch?.13:airborne?-.18:landing?-.12:fast?-.09:breath*.009,8);
    damp(chest.rotation,'z',-sideInput*.045,8);
    damp(head.rotation,'x',airborne?.08:landing?-.06:Math.sin(idleClock*.8)*.008,7);
    damp(head.rotation,'y',turning?Math.sin(idleClock*5)*.035:0,7);

    for(const side of [-1,1]){
      const suffix=side<0?'L':'R';
      const leg=bones['Thigh_'+suffix],knee=bones['Knee_'+suffix];
      const ankle=bones['Ankle_'+suffix],foot=bones['Foot_'+suffix];
      const arm=bones['UpperArm_'+suffix],fore=bones['Forearm_'+suffix],hand=bones['Hand_'+suffix];
      const cycle=phase+(side<0?0:Math.PI);
      const swing=Math.sin(cycle)*stride;
      const swingFoot=Math.max(0,Math.sin(cycle));
      const kneeFlex=prone?.12:crouch?.92:airborne?.82:landing?.58:Math.max(0,-Math.sin(cycle+.5))*(fast?1.08:.72)*Math.min(1,speedFactor);
      const thighTarget=prone?-.08:airborne?-.35:landing?-.12:recovery?-.18:swing;
      const footTarget=footTargets?.[side<0?0:1];
      const ik=footTarget&&!prone&&!crouch&&!airborne&&!landing
        ?solveTwoBoneLegIK({hipY:.885,hipZ:0,targetY:footTarget.y,targetZ:footTarget.z,upperLength:.385,lowerLength:.365,kneeBend:-1})
        :null;
      const ikWeight=ik?THREE.MathUtils.clamp(footTargets.weight??1,0,1):0;
      damp(leg.rotation,'x',ik?THREE.MathUtils.lerp(thighTarget,ik.hipAngle,ikWeight):thighTarget,10);
      damp(knee.rotation,'x',ik?THREE.MathUtils.lerp(kneeFlex,ik.kneeAngle,ikWeight):kneeFlex,11);
      // Terrain-sampled two-bone IK solves the thigh and knee independently.
      // The ankle counter-rotates the solved leg so the sole follows the local
      // ground normal; airborne and non-standing poses keep their authored gait.
      const terrainPitch=ik?Math.atan2(footTarget.normalZ??0,footTarget.normalY??1):0;
      const ankleTarget=ik?terrainPitch-ik.hipAngle-ik.kneeAngle:-(thighTarget+kneeFlex*.86)+swingFoot*.16;
      damp(ankle.rotation,'x',prone?.03:ankleTarget,10);
      damp(foot.rotation,'x',ik?0:prone?0:-ankleTarget-thighTarget-kneeFlex+swingFoot*.10,10);
      const armTarget=prone?-1.12:airborne?-.92:landing?-.55:recovery?-.38:-Math.sin(cycle+Math.PI)*stride*(fast?1.08:.78);
      damp(arm.rotation,'x',armTarget,9);
      damp(arm.rotation,'z',side*(prone?-.08:fast?-.10:turning?-.13:.025),9);
      damp(fore.rotation,'x',prone?-.12:airborne?-.6:landing?-.48:fast?-.72:moving?-.22:-.12,9);
      damp(hand.rotation,'x',0,8);
    }
    if(prone){
      for(const suffix of ['L','R']){
        damp(bones['Thigh_'+suffix].rotation,'x',-.06,8);
        damp(bones['Knee_'+suffix].rotation,'x',.10+Math.sin(idleClock*1.7)*.035,8);
        damp(bones['UpperArm_'+suffix].rotation,'x',-1.18+Math.sin(idleClock*1.7)*.035,8);
      }
    }
  };
  return group;
}
