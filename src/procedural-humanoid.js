// Street Racer X — continuous, weighted procedural male humanoid.
// The mesh is generated as a connected torso surface plus tapered limb surfaces,
// with blended skin influences at joint transitions. No external runtime assets.
import { solveTwoBoneLegIK } from './human-foot-ik.js';

export function createProceduralHumanoid(THREE) {
  const group = new THREE.Group();
  group.name = 'Street Racer X realistic male humanoid';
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
  const spine2 = makeBone('Spine2', spine, [0, .12, 0]);
  const chest = makeBone('Chest', spine2, [0, .18, 0]);
  const neck = makeBone('Neck', chest, [0, .18, 0]);
  const head = makeBone('Head', neck, [0, .14, 0]);

  const positions = [], skinIndices = [], skinWeights = [], colors = [], indices = [];
  const palette = {
    skin: new THREE.Color(0xb87955),
    shirt: new THREE.Color(0x263b55),
    pants: new THREE.Color(0x182431),
    shoes: new THREE.Color(0x168a43),
    shoeSole: new THREE.Color(0x075c2b),
    hair: new THREE.Color(0x17191d),
    eye: new THREE.Color(0x211a17)
  };
  const boneIndex = name => {
    const i = allBones.indexOf(bones[name]);
    return i < 0 ? 0 : i;
  };
  const addVertex = (p, weights, color) => {
    positions.push(p[0], p[1], p[2]);
    const valid = weights.filter(w => bones[w[0]] && w[1] > 0).slice(0, 4);
    let total = valid.reduce((s, w) => s + w[1], 0);
    if (!total) { valid.push(['Root', 1]); total = 1; }
    const ids = [0,0,0,0], ws = [0,0,0,0];
    valid.forEach((w, i) => { ids[i] = boneIndex(w[0]); ws[i] = w[1] / total; });
    skinIndices.push(...ids); skinWeights.push(...ws);
    colors.push(color.r, color.g, color.b);
    return positions.length / 3 - 1;
  };
  const tri = (a,b,c) => indices.push(a,b,c);
  const quad = (a,b,c,d) => { tri(a,b,d); tri(b,c,d); };

  // A single lofted surface forms pelvis, abdomen, rib cage, neck and skull.
  // Adjacent rings share vertices, avoiding the old stack-of-spheres silhouette.
  const torsoRings = [
    [.765,.145,.105,'pants','Hips'],
    [.815,.185,.125,'pants','Hips'],
    [.900,.205,.137,'pants','Hips'],
    [.975,.185,.125,'shirt','Hips'],
    [1.045,.158,.112,'shirt','Spine'],
    [1.125,.165,.118,'shirt','Spine'],
    [1.215,.190,.132,'shirt','Spine2'],
    [1.315,.235,.145,'shirt','Chest'],
    [1.405,.258,.148,'shirt','Chest'],
    [1.485,.228,.132,'shirt','Chest'],
    [1.545,.092,.080,'skin','Neck'],
    [1.605,.070,.071,'skin','Neck'],
    [1.650,.075,.078,'skin','Head'],
    [1.705,.092,.091,'skin','Head'],
    [1.790,.098,.096,'skin','Head'],
    [1.855,.082,.080,'skin','Head'],
    [1.895,.045,.048,'hair','Head'],
    [1.907,.012,.014,'hair','Head']
  ];
  const ringSegments = 32;
  const torso = [];
  for (let r=0; r<torsoRings.length; r++) {
    const [y,rx,rz,mat,bone] = torsoRings[r];
    const ring=[];
    for (let j=0; j<ringSegments; j++) {
      const a=j/ringSegments*Math.PI*2;
      const x=Math.cos(a)*rx;
      const z=Math.sin(a)*rz;
      let weights;
      if (bone==='Hips') weights=[['Hips',.82],['Spine',.18]];
      else if (bone==='Spine') weights=[['Hips',.18],['Spine',.62],['Spine2',.20]];
      else if (bone==='Spine2') weights=[['Spine',.22],['Spine2',.58],['Chest',.20]];
      else if (bone==='Chest') weights=[['Spine2',.18],['Chest',.82]];
      else if (bone==='Neck') weights=[['Chest',.18],['Neck',.62],['Head',.20]];
      else weights=[['Neck',.16],['Head',.84]];
      const color=palette[mat];
      ring.push(addVertex([x,y,z],weights,color));
    }
    torso.push(ring);
  }
  for(let r=0;r<torso.length-1;r++) for(let j=0;j<ringSegments;j++)
    quad(torso[r][j],torso[r+1][j],torso[r+1][(j+1)%ringSegments],torso[r][(j+1)%ringSegments]);
  // Close the lower pelvis and crown so the loft has no open silhouette holes.
  const bottomCenter=addVertex([0,torsoRings[0][0],0],[['Hips',1]],palette.pants);
  const topIndex=torsoRings.length-1,topCenter=addVertex([0,torsoRings[topIndex][0],0],[['Head',1]],palette.hair);
  for(let j=0;j<ringSegments;j++){
    tri(bottomCenter,torso[0][j],torso[0][(j+1)%ringSegments]);
    tri(topCenter,torso[topIndex][(j+1)%ringSegments],torso[topIndex][j]);
  }

  // Oriented tapered tube; joint ends blend into their neighbouring bones.
  function addTube(a,b,radiusX,radiusZ,startBone,endBone,color,segments=10) {
    const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b);
    const axis=B.clone().sub(A).normalize();
    let u=new THREE.Vector3(1,0,0);
    if(Math.abs(axis.dot(u))>.92)u.set(0,0,1);
    u.cross(axis).normalize();
    const v=axis.clone().cross(u).normalize();
    const rings=[];
    for(let k=0;k<=8;k++){
      const t=k/8, center=A.clone().lerp(B,t);
      const taper=1-.10*Math.abs(t-.5)*2;
      const ring=[];
      for(let j=0;j<segments;j++){
        const angle=j/segments*Math.PI*2;
        const p=center.clone()
          .addScaledVector(u,Math.cos(angle)*radiusX*taper)
          .addScaledVector(v,Math.sin(angle)*radiusZ*taper);
        const blend=THREE.MathUtils.smoothstep(t,.22,.78);
        const weights=[[startBone,1-blend],[endBone,blend]];
        ring.push(addVertex([p.x,p.y,p.z],weights,color));
      }
      rings.push(ring);
    }
    for(let r=0;r<rings.length-1;r++)for(let j=0;j<segments;j++)
      quad(rings[r][j],rings[r][(j+1)%segments],rings[r+1][(j+1)%segments],rings[r+1][j]);
  }
  function addEllipsoid(center,scale,boneName,color,lat=8,lon=12){
    const rings=[];
    for(let i=0;i<=lat;i++){
      const phi=-Math.PI/2+Math.PI*i/lat, ring=[];
      for(let j=0;j<lon;j++){
        const theta=2*Math.PI*j/lon;
        ring.push(addVertex([
          center[0]+Math.cos(phi)*Math.cos(theta)*scale[0],
          center[1]+Math.sin(phi)*scale[1],
          center[2]+Math.cos(phi)*Math.sin(theta)*scale[2]
        ],[[boneName,1]],color));
      }
      rings.push(ring);
    }
    for(let r=0;r<rings.length-1;r++)for(let j=0;j<lon;j++)
      quad(rings[r][j],rings[r+1][j],rings[r+1][(j+1)%lon],rings[r][(j+1)%lon]);
  }

  // Face details are attached to the head; subtle features avoid a blank mannequin.
  addEllipsoid([-.039,1.755,-.083],[.016,.010,.008],'Head',new THREE.Color(0xf0e7d8),6,10);
  addEllipsoid([ .039,1.755,-.083],[.016,.010,.008],'Head',new THREE.Color(0xf0e7d8),6,10);
  addEllipsoid([-.039,1.755,-.091],[.006,.007,.004],'Head',palette.eye,5,8);
  addEllipsoid([ .039,1.755,-.091],[.006,.007,.004],'Head',palette.eye,5,8);
  addEllipsoid([0,1.716,-.105],[.017,.025,.017],'Head',palette.skin,6,8);
  addEllipsoid([-.101,1.735,0],[.014,.035,.025],'Head',palette.skin,6,8);
  addEllipsoid([ .101,1.735,0],[.014,.035,.025],'Head',palette.skin,6,8);

  // Facial landmarks: brows, eyelids and mouth add readable human expression.
  addTube([-.068,1.778,-.078],[-.020,1.782,-.089],.005,.005,'Head','Head',palette.hair,7);
  addTube([ .020,1.782,-.089],[ .068,1.778,-.078],.005,.005,'Head','Head',palette.hair,7);
  addTube([-.030,1.690,-.095],[ .030,1.690,-.095],.0035,.0035,'Head','Head',new THREE.Color(0x6e3932),7);
  addEllipsoid([0,1.675,-.085],[.035,.010,.008],'Head',new THREE.Color(0x60342e),5,10);
  // A subtle jaw/chin transition and ears keep the silhouette from reading as a sphere.
  addEllipsoid([0,1.675,-.004],[.070,.050,.075],'Head',palette.skin,7,12);

  // Arms: continuous tapered upper-arm and forearm tubes with joint blending.
  for(const side of [-1,1]){
    const s=side<0?'L':'R';
    const clav=makeBone('Clavicle_'+s,chest,[side*.115,.075,0]);
    const shoulder=makeBone('Shoulder_'+s,clav,[side*.115,.030,0]);
    const upper=makeBone('UpperArm_'+s,shoulder,[side*.100,-.300,-.005]);
    const fore=makeBone('Forearm_'+s,upper,[side*.010,-.260,-.010]);
    const wrist=makeBone('Wrist_'+s,fore,[0,-.040,0]);
    const hand=makeBone('Hand_'+s,wrist,[0,-.045,-.010]);
    const shoulderP=[side*.255,1.465,0], elbowP=[side*.355,1.165,-.005], wristP=[side*.365,.905,-.015];
    addEllipsoid(shoulderP,[.090,.095,.085],'Shoulder_'+s,palette.skin,8,12);
    addTube(shoulderP,elbowP,.078,.080,'Shoulder_'+s,'UpperArm_'+s,palette.skin,12);
    const sleeveEnd=[shoulderP[0]+(elbowP[0]-shoulderP[0])*.48,shoulderP[1]+(elbowP[1]-shoulderP[1])*.48,shoulderP[2]+(elbowP[2]-shoulderP[2])*.48];
    addTube(shoulderP,sleeveEnd,.084,.086,'Shoulder_'+s,'UpperArm_'+s,palette.shirt,12);
    addEllipsoid(elbowP,[.066,.066,.067],'UpperArm_'+s,palette.skin,7,10);
    addTube(elbowP,wristP,.061,.064,'UpperArm_'+s,'Forearm_'+s,palette.skin,12);
    addEllipsoid([side*.365,.865,-.025],[.060,.082,.043],'Hand_'+s,palette.skin,7,10);
    for(let f=0;f<4;f++){
      const spread=(f-1.5)*.022;
      const finger=makeBone('Finger'+f+'_'+s,hand,[spread,-.045,-.006]);
      makeBone('FingerMid'+f+'_'+s,finger,[0,-.022,-.002]);
      makeBone('FingerTip'+f+'_'+s,bones['FingerMid'+f+'_'+s],[0,-.018,-.002]);
      addTube([side*.365+spread,.835,-.035],[side*.365+spread,.765,-.040],.010,.010,'Hand_'+s,'Finger'+f+'_'+s,palette.skin,7);
    }
    const thumb=makeBone('Thumb_'+s,hand,[side*.045,-.012,-.005]);
    addTube([side*.365,.865,-.025],[side*.365+side*.065,.815,-.045],.014,.014,'Hand_'+s,'Thumb_'+s,palette.skin,7);

    const thigh=makeBone('Thigh_'+s,hips,[side*.115,-.055,0]);
    const knee=makeBone('Knee_'+s,thigh,[0,-.385,0]);
    const ankle=makeBone('Ankle_'+s,knee,[0,-.365,0]);
    const foot=makeBone('Foot_'+s,ankle,[0,-.035,-.055]);
    const toe=makeBone('Toe_'+s,foot,[0,-.018,-.085]);
    const hipP=[side*.115,.885,0],kneeP=[side*.12,.50,0],ankleP=[side*.12,.135,0];
    addTube(hipP,kneeP,.108,.112,'Thigh_'+s,'Knee_'+s,palette.pants,14);
    addEllipsoid(kneeP,[.075,.078,.080],'Knee_'+s,palette.pants,7,12);
    addTube(kneeP,ankleP,.071,.076,'Knee_'+s,'Ankle_'+s,palette.pants,12);
    addEllipsoid([side*.12,.075,-.105],[.078,.065,.150],'Foot_'+s,palette.shoes,7,12);
    // Green sneaker sole: dark-green rubber edge beneath the bright green upper.
    addEllipsoid([side*.12,.027,-.105],[.079,.018,.151],'Foot_'+s,palette.shoeSole,6,12);
    addTube([side*.12,.075,-.19],[side*.12,.065,-.245],.050,.045,'Foot_'+s,'Toe_'+s,palette.shoes,8);
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0});
  const skeleton=new THREE.Skeleton(allBones);
  const mesh=new THREE.SkinnedMesh(geometry,material);
  mesh.name='Continuous weighted male character mesh';
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.add(root);group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(skeleton);
  // Small independently aimable pupils: their gaze follows the same camera
  // direction as the head/body without rotating the eyeballs out of their sockets.
  const eyePivots=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group();
    pivot.name=side<0?'EyeAim_L':'EyeAim_R';
    pivot.position.set(side*.039,.075,-.082);
    head.add(pivot);
    const pupil=new THREE.Mesh(
      new THREE.SphereGeometry(.0058,8,8),
      new THREE.MeshStandardMaterial({color:0x171311,roughness:.38})
    );
    pupil.position.set(0,0,-.006);
    pupil.castShadow=false;
    pivot.add(pupil);
    eyePivots.push({pivot,side});
  }
  group.userData.eyePivots=eyePivots;
  group.userData.bones=bones;
  group.userData.skeleton=skeleton;
  group.userData.mesh=mesh;
  group.userData.updatePose=(state,dt,phase,speedFactor,posture,verticalVelocity,sideInput,footTargets=null,lookInput=null,turnInput=null,punchInput=null)=>{
    const step=Number.isFinite(dt)?Math.min(Math.max(dt,0),.05):0;
    const damp=(object,key,value,rate)=>{object[key]=THREE.MathUtils.damp(object[key],value,rate,step)};
    const safeSpeedFactor=Number.isFinite(speedFactor)?THREE.MathUtils.clamp(speedFactor,0,1):0;
    const safePhase=Number.isFinite(phase)?phase:0;
    const safeSideInput=Number.isFinite(sideInput)?THREE.MathUtils.clamp(sideInput,-1,1):0;
    const moving=safeSpeedFactor>.045, fast=state==='sprint'||state==='run';
    const crouch=posture==='crouching',prone=posture==='prone';
    const airborne=state==='jump'||state==='falling';
    const jumpingUp=state==='jump',falling=state==='falling';
    const landing=state==='landing'||state==='landing-recovery';
    const turning=state==='turn-left'||state==='turn-right'||state==='turn-180';
    const stride=(state==='sprint'?.82:state==='run'?.66:state==='jog'?.54:.44)*Math.min(1,safeSpeedFactor);
    const breath=Math.sin((group.userData.idleClock=(group.userData.idleClock||0)+step*1.55));
    const previousSpeed=group.userData.previousSpeed??safeSpeedFactor;
    const acceleration=step>1e-5?THREE.MathUtils.clamp((safeSpeedFactor-previousSpeed)/step,-3.5,3.5):0;
    group.userData.previousSpeed=safeSpeedFactor;
    const forwardLean=fast?-.075:state==='jog'?-.045:0;
    const accelerationLean=THREE.MathUtils.clamp(-acceleration*.012,-.045,.045);
    const recovery=state==='getting-up'||state==='landing-recovery';
    const lookYaw=Number.isFinite(lookInput?.yaw)?THREE.MathUtils.clamp(lookInput.yaw,-1.05,1.05):0;
    const lookPitch=Number.isFinite(lookInput?.pitch)?THREE.MathUtils.clamp(lookInput.pitch,-.42,.42):0;
    // Eyes track the camera residual with restrained anatomical travel.
    for(const eye of eyePivots){
      eye.pivot.position.x=eye.side*.039+THREE.MathUtils.clamp(Math.sin(lookYaw)*.006,-.006,.006);
      eye.pivot.position.y=.075+THREE.MathUtils.clamp(-lookPitch*.012,-.005,.005);
    }
    const turnAmount=THREE.MathUtils.clamp(Number.isFinite(turnInput?.amount)?turnInput.amount:0,0,1);
    const turnDirection=THREE.MathUtils.clamp(Number.isFinite(turnInput?.direction)?turnInput.direction:0,-1,1);
    const punchWeight=THREE.MathUtils.clamp(Number.isFinite(punchInput?.weight)?punchInput.weight:0,0,1);
    const punchWindup=THREE.MathUtils.clamp(Number.isFinite(punchInput?.windup)?punchInput.windup:0,0,1);
    const punchExtension=THREE.MathUtils.clamp(Number.isFinite(punchInput?.extension)?punchInput.extension:0,0,1);
    const turnLean=turnAmount*turnDirection*(fast?.105: .075)*Math.min(1,Math.max(.25,safeSpeedFactor));
    // Small centre-of-mass motion follows the gait cycle; it fades out when
    // stationary and is reduced in crouch so the feet do not appear to bounce.
    const gaitWeight=moving&&!prone&&!airborne&&!landing?Math.min(1,Math.max(0,safeSpeedFactor)):0;
    const gaitBounce=Math.abs(Math.cos(safePhase*2))*(fast?.026:.016)*gaitWeight;
    const gaitSway=Math.sin(safePhase)*.018*gaitWeight;
    const gaitTwist=Math.sin(safePhase)*.018*gaitWeight;
    damp(hips.position,'y',(prone?.36:crouch?.78:.94)+gaitBounce,10);
    damp(hips.rotation,'x',prone?-1.30:crouch?.12:landing?.10:recovery?-.16:0,8);
    damp(hips.rotation,'z',-safeSideInput*.045+turnLean*.18+gaitSway,8);
    damp(hips.rotation,'y',gaitTwist,9);
    damp(spine.rotation,'x',prone?-.10:crouch?.16:jumpingUp?-.18:falling?.06:landing?.22:recovery?-.10:state==='start'?-.10:state==='stop'?.07:forwardLean+accelerationLean+breath*.012-.02,8);
    damp(spine.rotation,'z',-safeSideInput*.055+turnLean-gaitSway*.48,8);
    damp(spine.rotation,'y',-gaitTwist*.55-punchWindup*.10+punchExtension*.16,8);
    damp(spine2.rotation,'y',punchWindup*.07-punchExtension*.12,8);
    damp(chest.rotation,'y',-punchWindup*.12+punchExtension*.22,7);
    damp(spine2.rotation,'x',prone?-.08:crouch?.12:airborne?-.10:forwardLean*.72+accelerationLean*.55+breath*.008,8);
    damp(spine2.rotation,'z',turnLean*.62-safeSideInput*.025,8);
    damp(chest.rotation,'x',prone?-.06:crouch?.10:jumpingUp?-.20:falling?.07:landing?-.14:state==='start'?-.08:state==='stop'?.05:forwardLean*.55+accelerationLean*.35+breath*.008,8);
    damp(chest.rotation,'z',-safeSideInput*.04+turnLean*.38,8);
    damp(neck.rotation,'x',lookPitch*.28+(airborne?.05:0),7);
    damp(neck.rotation,'y',lookYaw*.28,7);
    damp(head.rotation,'x',lookPitch*.72+(airborne?.06:Math.sin((group.userData.idleClock||0)*.8)*.008),7);
    // Keep the head aligned with the torso's forward axis. Camera yaw is
    // already applied to the character root, so only the small residual look
    // offset is applied here (never a 180-degree reversal).
    damp(head.rotation,'y',lookYaw*.22+(turning?Math.sin((group.userData.idleClock||0)*4)*.025:0),8);
    for(const side of [-1,1]){
      const s=side<0?'L':'R', cycle=safePhase+(side<0?0:Math.PI);
      const leg=bones['Thigh_'+s],knee=bones['Knee_'+s],ankle=bones['Ankle_'+s],foot=bones['Foot_'+s];
      const arm=bones['UpperArm_'+s],fore=bones['Forearm_'+s],hand=bones['Hand_'+s];
      const swing=Math.sin(cycle)*stride, lift=Math.max(0,Math.sin(cycle));
      const kneeFlex=prone?.12:crouch?.92:jumpingUp?1.02:falling?.48:landing?.92:(Math.max(0,Math.sin(cycle))*(fast?.82:.58)+Math.max(0,-Math.sin(cycle))*.10)*Math.min(1,safeSpeedFactor);
      const thighTarget=prone?-.08:jumpingUp?-.52:falling?-.22:landing?-.16:recovery?-.18:swing;
      const target=footTargets?.[side<0?0:1];
      const ik=target&&!prone&&!airborne&&!landing
        ?solveTwoBoneLegIK({hipY:hips.position.y-.055,hipZ:0,targetY:target.y,targetZ:target.z,upperLength:.385,lowerLength:.365,kneeBend:-1}):null;
      const requestedIKWeight=footTargets?.weight;
      const ikWeight=ik?THREE.MathUtils.clamp(Number.isFinite(requestedIKWeight)?requestedIKWeight:1,0,1):0;
      damp(leg.rotation,'x',ik?THREE.MathUtils.lerp(thighTarget,ik.hipAngle,ikWeight):thighTarget,10);
      damp(knee.rotation,'x',ik?THREE.MathUtils.lerp(kneeFlex,ik.kneeAngle,ikWeight):kneeFlex,11);
      // Terrain samples can briefly be incomplete at map seams or while
      // the character is spawned. Never let a non-finite normal reach a bone.
      const normalY=Number.isFinite(target?.normalY)&&Math.abs(target.normalY)>1e-4?target.normalY:1;
      const normalX=Number.isFinite(target?.normalX)?target.normalX:0;
      const normalZ=Number.isFinite(target?.normalZ)?target.normalZ:0;
      const terrainPitch=ik?Math.atan2(normalZ,normalY):0;
      const terrainRoll=ik?-Math.atan2(normalX,normalY):0;
      const ankleTarget=ik?terrainPitch-ik.hipAngle-ik.kneeAngle:-(thighTarget+kneeFlex*.86)+lift*.16;
      damp(ankle.rotation,'x',prone?0:ankleTarget,10);
      damp(foot.rotation,'x',ik?0:-ankleTarget-thighTarget-kneeFlex+lift*.10,10);
      damp(foot.rotation,'z',terrainRoll,10);
      // Late-stance toe extension creates a visible push-off; during swing
      // the toe lifts clear of the ground instead of staying rigidly flat.
      const gaitSignal=Math.sin(cycle);
      const toeOff=moving&&!prone&&!airborne&&!landing&&gaitWeight>0&&gaitSignal<0
        ?THREE.MathUtils.clamp((gaitSignal+.28)/.28,0,1):0;
      const toeTarget=prone?0:lift*.24-toeOff*(fast?.34:.27);
      damp(bones['Toe_'+s].rotation,'x',toeTarget,11);
      const armBase=prone?-1.05:jumpingUp?-.72:falling?-.38:landing?-.62:recovery?-.32:state==='start'?-.24:state==='stop'?.10:Math.sin(cycle+Math.PI)*stride*(fast?1.08:.78);
      const foreBase=prone?-.12:jumpingUp?-.72:falling?-.30:landing?-.62:fast?-.68:moving?-.20:-.10;
      const dominantPunch=side===1&&!prone;
      const punchArmTarget=dominantPunch?1.58:armBase;
      const punchForeTarget=dominantPunch?-.10:foreBase;
      const punchWindupArm=dominantPunch?-.62:armBase;
      const punchWindupFore=dominantPunch?1.02:foreBase;
      const armPunchPose=THREE.MathUtils.lerp(punchWindupArm,punchArmTarget,punchExtension);
      const forePunchPose=THREE.MathUtils.lerp(punchWindupFore,punchForeTarget,punchExtension);
      const armPose=dominantPunch?THREE.MathUtils.lerp(armBase,armPunchPose,Math.max(punchWindup,punchExtension)):armBase;
      const forePose=dominantPunch?THREE.MathUtils.lerp(foreBase,forePunchPose,Math.max(punchWindup,punchExtension)):foreBase;
      damp(arm.rotation,'x',armPose,dominantPunch?18:9);
      damp(arm.rotation,'z',side*(prone?-.08:fast?-.10:turning?-.13:.025)+(dominantPunch?-.16*punchWindup+.055*punchExtension:0)-turnDirection*turnAmount*.045,dominantPunch?16:9);
      damp(fore.rotation,'x',forePose,dominantPunch?20:9);
      damp(hand.rotation,'x',THREE.MathUtils.lerp(moving?-.035:0,-.20,punchWeight),dominantPunch?18:8);
      for(let finger=0;finger<4;finger++){
        const fingerBone=bones['Finger'+finger+'_'+s];
        const middleBone=bones['FingerMid'+finger+'_'+s],tipBone=bones['FingerTip'+finger+'_'+s];
        if(fingerBone)damp(fingerBone.rotation,'x',(moving?-.10:Math.sin((group.userData.idleClock||0)*.7+finger)*.012)+(side===1?-.62*punchWeight:0),side===1?18:8);
        if(middleBone)damp(middleBone.rotation,'x',(moving?-.14:0)+(side===1?-.48*punchWeight:0),side===1?18:8);
        if(tipBone)damp(tipBone.rotation,'x',(moving?-.10:0)+(side===1?-.34*punchWeight:0),side===1?18:8);
      }
      const thumbBone=bones['Thumb_'+s];
      if(thumbBone)damp(thumbBone.rotation,'z',side*(moving?-.08:0),8);
      damp(bones['Clavicle_'+s].rotation,'z',side*(moving?.025:breath*.006),8);
      damp(bones['Wrist_'+s].rotation,'x',moving?-.06:0,8);
    }
    if(prone){
      for(const s of ['L','R']){
        damp(bones['Thigh_'+s].rotation,'x',-.06,8);
        damp(bones['Knee_'+s].rotation,'x',.10+Math.sin((group.userData.idleClock||0)*1.7)*.025,8);
        damp(bones['UpperArm_'+s].rotation,'x',-1.10,8);
      }
    }
  };
  let disposed=false;
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    mesh.removeFromParent();
    geometry.dispose();
    material.dispose();
    skeleton.dispose();
    group.userData.mesh=null;
    group.userData.skeleton=null;
    group.userData.bones=null;
  };
  return group;
}
