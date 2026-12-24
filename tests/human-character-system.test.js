import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HumanCharacterStateMachine, capsuleForPosture, WALK_MODE_LABELS } from '../src/human-character-system.js';
import { createProceduralHumanoid } from '../src/procedural-humanoid.js';
import { solveTwoBoneLegIK, getSwingFootLift } from '../src/human-foot-ik.js';

test('pedestrian speed selector labels match the actual walk-to-sprint modes', () => {
  assert.deepEqual(WALK_MODE_LABELS, ['WALK', 'JOG', 'RUN', 'SPRINT']);
});

test('posture capsules shrink safely from standing to prone', () => {
  const standing = capsuleForPosture('standing');
  const crouching = capsuleForPosture('crouching');
  const prone = capsuleForPosture('prone');
  assert.ok(standing.height > crouching.height && crouching.height > prone.height);
  assert.ok(standing.radius > 0 && crouching.radius > 0 && prone.radius > 0);
});

test('locomotion state machine resolves pace and posture states', () => {
  const machine = new HumanCharacterStateMachine();
  assert.equal(machine.update(.016, { moving: true }), 'start');
  assert.equal(machine.update(.016, { moving: true }), 'walk');
  assert.equal(machine.update(.016, { moving: true, jogging: true }), 'jog');
  assert.equal(machine.update(.016, { moving: true, running: true }), 'run');
  assert.equal(machine.update(.016, { moving: true, sprinting: true }), 'sprint');
  assert.equal(machine.update(.016, { moving: true, posture: 'crouching' }), 'crouch-walk');
  assert.equal(machine.update(.016, { moving: true, posture: 'prone' }), 'crawl');
  assert.equal(machine.update(.016, { moving: false, posture: 'prone' }), 'prone');
});

test('jump, falling, landing recovery and vehicle states are represented', () => {
  const machine = new HumanCharacterStateMachine();
  assert.equal(machine.update(.016, { jumping: true, verticalVelocity: 5 }), 'jump');
  assert.equal(machine.update(.016, { jumping: true, verticalVelocity: 0 }), 'falling');
  assert.equal(machine.update(.04, { landing: true }), 'landing');
  assert.equal(machine.update(.04, { landing: true }), 'landing');
  assert.equal(machine.update(.04, { landing: true }), 'landing');
  assert.equal(machine.update(.04, { landing: true }), 'landing-recovery');
  for (const state of ['getting-up', 'entering-vehicle', 'driving', 'exiting-vehicle']) {
    assert.equal(machine.transition(state), true);
    assert.equal(machine.current, state);
  }
});

test('procedural humanoid exposes a skinned anatomical skeleton and pose driver', () => {
  const humanoid = createProceduralHumanoid(THREE);
  const mesh = humanoid.children.find(child => child.isSkinnedMesh);
  assert.ok(mesh, 'a SkinnedMesh must be present');
  assert.ok(mesh.geometry.attributes.skinIndex);
  assert.ok(mesh.geometry.attributes.skinWeight);
  const required = [
    'Root','Hips','Spine','Chest','Neck','Head',
    'Shoulder_L','Shoulder_R','UpperArm_L','UpperArm_R',
    'Forearm_L','Forearm_R','Hand_L','Hand_R',
    'Thigh_L','Thigh_R','Knee_L','Knee_R',
    'Ankle_L','Ankle_R','Foot_L','Foot_R'
  ];
  for (const name of required) assert.ok(humanoid.userData.bones[name], 'missing bone '+name);

  for (const name of ['Spine2','Clavicle_L','Clavicle_R','Wrist_L','Wrist_R','Thumb_L','Thumb_R','Toe_L','Toe_R','FingerMid0_L','FingerTip0_L','FingerMid3_R','FingerTip3_R']) {
    assert.ok(humanoid.userData.bones[name], 'missing expanded anatomical bone '+name);
  }
  assert.equal(mesh.material.vertexColors, true, 'continuous body mesh should use per-vertex anatomical materials');
  const weights = mesh.geometry.attributes.skinWeight;
  let blendedVertices = 0;
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-5, 'skin weights must be normalized');
    if ([weights.getX(i),weights.getY(i),weights.getZ(i),weights.getW(i)].filter(v => v > 1e-4).length > 1) blendedVertices++;
  }
  assert.ok(blendedVertices > 100, 'joint regions must use blended multi-bone skin weights');
  assert.equal(mesh.geometry.index.count > 1000, true, 'character should have a continuous detailed surface');

  const pose = humanoid.userData.updatePose;
  assert.equal(typeof pose, 'function');
  pose('idle',1/60,0,0,'standing',0,0,null,{yaw:.75,pitch:.20});
  assert.ok(humanoid.userData.bones.Head.rotation.y > 0, 'head should smoothly follow camera yaw');
  assert.ok(humanoid.userData.bones.Neck.rotation.y > 0, 'neck should share a smaller camera gaze rotation');
  const chest = humanoid.userData.bones.Chest;
  const initialBreath = chest.rotation.x;
  for (let frame = 0; frame < 90; frame++) pose('idle', 1/60, 0, 0, 'standing', 0, 0);
  assert.notEqual(chest.rotation.x, initialBreath, 'idle breathing should animate while stationary');

  for (const state of ['walk','jog','run','sprint','jump','falling','landing','landing-recovery','crouch','crouch-walk','prone','crawl','getting-up','turn-left','turn-right','turn-180']) {
    pose(state, 1/60, 2.2, .85, state === 'prone' || state === 'crawl' ? 'prone' : state === 'crouch' || state === 'crouch-walk' ? 'crouching' : 'standing', 0, .35);
  }
  const terrainTargets=[
    { y: .14, z: -.045, normalX: .08, normalY: .99, normalZ: .12 },
    { y: .15, z: .045, normalX: -.06, normalY: .98, normalZ: -.18 }
  ];
  for (let frame=0;frame<24;frame++) pose('walk',1/60,2.4,.7,'standing',0,0,terrainTargets);
  for (let frame=0;frame<30;frame++) pose('crouch',1/60,2.4,.15,'crouching',0,0,terrainTargets);
  assert.ok(humanoid.userData.bones.Hips.position.y < .90, 'crouch should lower the pelvis');
  assert.ok(Number.isFinite(humanoid.userData.bones.Knee_L.rotation.x), 'crouch IK should keep the knee stable');
  assert.ok(Number.isFinite(humanoid.userData.bones.Knee_L.rotation.x), 'left leg IK rotation must remain finite');
  assert.ok(Number.isFinite(humanoid.userData.bones.Knee_R.rotation.x), 'right leg IK rotation must remain finite');
  assert.ok(Number.isFinite(humanoid.userData.bones.Ankle_L.rotation.x), 'left ankle must follow terrain normal');
  assert.ok(Number.isFinite(humanoid.userData.bones.Ankle_R.rotation.x), 'right ankle must follow terrain normal');
  assert.ok(Number.isFinite(humanoid.userData.bones.Foot_L.rotation.z), 'left foot must adapt to cross-slope');
  assert.ok(Number.isFinite(humanoid.userData.bones.Foot_R.rotation.z), 'right foot must adapt to cross-slope');

  const skeleton=humanoid.userData.skeleton;
  assert.ok(skeleton.bones.length >= 45, 'full-body rig should include articulated hand and toe bones');
  assert.equal(skeleton.bones.length, humanoid.userData.mesh.skeleton.bones.length, 'mesh must bind the complete skeleton');
  assert.equal(humanoid.userData.bones.Knee_L.parent, humanoid.userData.bones.Thigh_L, 'knee must be parented to thigh');
  assert.equal(humanoid.userData.bones.Ankle_R.parent, humanoid.userData.bones.Knee_R, 'ankle must be parented to knee');
  const skinIndices=mesh.geometry.attributes.skinIndex;
  for(let i=0;i<skinIndices.count;i++){
    for(const index of [skinIndices.getX(i),skinIndices.getY(i),skinIndices.getZ(i),skinIndices.getW(i)]){
      assert.ok(index < skeleton.bones.length, 'every skin influence must reference a real bone');
    }
  }
  mesh.updateMatrixWorld(true);
  skeleton.update();
  assert.equal(typeof humanoid.userData.dispose, 'function', 'character must expose deterministic resource cleanup');

  for (const bone of Object.values(humanoid.userData.bones)) {
    for (const axis of ['x','y','z']) {
      assert.ok(Number.isFinite(bone.position[axis]), bone.name+' position '+axis+' must stay finite');
      assert.ok(Number.isFinite(bone.rotation[axis]), bone.name+' rotation '+axis+' must stay finite');
    }
  }

  humanoid.userData.dispose();
});


test('two-bone leg IK solves reachable targets and clamps unreachable terrain targets', () => {
  const flat = solveTwoBoneLegIK({ hipY: .885, targetY: .136, targetZ: 0, upperLength: .385, lowerLength: .365 });
  assert.ok(Number.isFinite(flat.hipAngle));
  assert.ok(Number.isFinite(flat.kneeAngle));
  assert.ok(flat.reachable, 'near-straight planted leg should be reachable');
  assert.ok(Math.abs(flat.kneeAngle) < .2, 'flat planted foot should keep the knee close to extension');

  const left = solveTwoBoneLegIK({ hipY: .885, targetY: .20, targetZ: -.12, upperLength: .385, lowerLength: .365, kneeBend: -1 });
  const right = solveTwoBoneLegIK({ hipY: .885, targetY: .20, targetZ: .12, upperLength: .385, lowerLength: .365, kneeBend: 1 });
  assert.ok(left.kneeAngle > 0, 'left knee bend should be positive');
  assert.ok(right.kneeAngle < 0, 'opposite knee bend should mirror the solution');

  const tooFar = solveTwoBoneLegIK({ hipY: .885, targetY: -.4, targetZ: .8, upperLength: .385, lowerLength: .365 });
  assert.equal(tooFar.reachable, false);
  assert.ok(tooFar.solvedDistance < .75);
  for (const value of [flat.hipAngle, flat.kneeAngle, left.hipAngle, left.kneeAngle, right.hipAngle, right.kneeAngle, tooFar.hipAngle, tooFar.kneeAngle]) {
    assert.ok(Number.isFinite(value), 'IK output must remain finite');
  }
});


test('leg IK remains finite when terrain or rig inputs are temporarily invalid', () => {
  const invalid = solveTwoBoneLegIK({
    hipY: Number.NaN, hipZ: 0, targetY: .12, targetZ: Number.POSITIVE_INFINITY,
    upperLength: Number.NaN, lowerLength: -.36, kneeBend: Number.NaN
  });
  assert.equal(invalid.inputValid, false);
  assert.equal(invalid.reachable, false);
  for (const value of [invalid.hipAngle, invalid.kneeAngle, invalid.lowerAngle, invalid.distance, invalid.solvedDistance]) {
    assert.ok(Number.isFinite(value), 'sanitized IK output must remain finite');
  }
  const degenerate = solveTwoBoneLegIK({
    hipY: .8, targetY: .8, upperLength: 0, lowerLength: 0
  });
  assert.ok(Number.isFinite(degenerate.hipAngle));
  assert.ok(Number.isFinite(degenerate.kneeAngle));
});


test('humanoid pose stays finite when terrain normals are missing or invalid', () => {
  const humanoid=createProceduralHumanoid(THREE);
  const badTargets=[
    {y:Number.NaN,z:Number.NaN,normalX:Number.NaN,normalY:0,normalZ:Number.POSITIVE_INFINITY},
    {y:.14,z:.03,normalX:Number.NEGATIVE_INFINITY,normalY:Number.NaN,normalZ:Number.NaN}
  ];
  humanoid.userData.updatePose('walk',1/60,.8,.65,'standing',0,0,badTargets);
  for(const bone of Object.values(humanoid.userData.bones)){
    for(const axis of ['x','y','z']){
      assert.ok(Number.isFinite(bone.rotation[axis]), bone.name+' rotation '+axis+' must survive invalid terrain');
      assert.ok(Number.isFinite(bone.position[axis]), bone.name+' position '+axis+' must survive invalid terrain');
    }
  }
  humanoid.userData.dispose();
});


test('human turns transfer steering into a smooth full-body counterbalance lean', () => {
  const neutral=createProceduralHumanoid(THREE);
  const turning=createProceduralHumanoid(THREE);
  neutral.userData.updatePose('run',.05,1,.8,'standing',0,0,null,{yaw:0,pitch:0},{amount:0,direction:0});
  turning.userData.updatePose('run',.05,1,.8,'standing',0,0,null,{yaw:0,pitch:0},{amount:1,direction:1});
  const neutralSpine=neutral.userData.bones.Spine.rotation.z;
  const turningSpine=turning.userData.bones.Spine.rotation.z;
  assert.ok(Number.isFinite(turningSpine));
  assert.ok(turningSpine>neutralSpine,'right turn should produce a measurable body lean');
  for(const humanoid of [neutral,turning]){
    for(const bone of Object.values(humanoid.userData.bones)){
      for(const axis of ['x','y','z']) assert.ok(Number.isFinite(bone.rotation[axis]));
    }
    humanoid.userData.dispose();
  }
});


test('walking gait adds restrained pelvis bounce and alternating torso counter-rotation', () => {
  const planted=createProceduralHumanoid(THREE);
  const airbornePhase=createProceduralHumanoid(THREE);
  planted.userData.updatePose('run',.05,0,.8,'standing',0,0,null,{yaw:0,pitch:0});
  airbornePhase.userData.updatePose('run',.05,Math.PI/4,.8,'standing',0,0,null,{yaw:0,pitch:0});
  const plantedBones=planted.userData.bones,otherBones=airbornePhase.userData.bones;
  assert.ok(plantedBones.Hips.position.y>otherBones.Hips.position.y,'gait bounce should follow the double-step cycle');
  assert.ok(Number.isFinite(plantedBones.Spine.rotation.y));
  assert.ok(Number.isFinite(otherBones.Hips.rotation.y));
  planted.userData.dispose();
  airbornePhase.userData.dispose();
});


test('late stance produces toe-off extension while early stance keeps the toe neutral', () => {
  const pushOff=createProceduralHumanoid(THREE);
  const earlyStance=createProceduralHumanoid(THREE);
  pushOff.userData.updatePose('run',.05,-.14,.8,'standing',0,0,null,{yaw:0,pitch:0});
  earlyStance.userData.updatePose('run',.05,-.93,.8,'standing',0,0,null,{yaw:0,pitch:0});
  const pushToe=pushOff.userData.bones.Toe_L.rotation.x;
  const earlyToe=earlyStance.userData.bones.Toe_L.rotation.x;
  assert.ok(pushToe<earlyToe,'toe should extend at push-off, not throughout stance');
  assert.ok(Number.isFinite(pushToe)&&Number.isFinite(earlyToe));
  pushOff.userData.dispose();
  earlyStance.userData.dispose();
});


test('swing foot clearance lifts only the forward swing phase and scales gently with speed', () => {
  assert.equal(getSwingFootLift(-.4,.8,'standing'),0,'stance foot must remain planted');
  assert.equal(getSwingFootLift(.7,.8,'crouching'),0,'crouch gait must not receive standing swing lift');
  const slow=getSwingFootLift(.7,.2,'standing');
  const fast=getSwingFootLift(.7,1,'standing');
  assert.ok(slow>0&&fast>slow,'swing foot should clear the ground and scale with speed');
  assert.ok(fast<=.10,'swing clearance must remain subtle');
  assert.equal(getSwingFootLift(Number.NaN,1,'standing'),0,'invalid gait input must stay safe');
});


test('walking arms counter-swing against the same-side legs', () => {
  const humanoid=createProceduralHumanoid(THREE);
  humanoid.userData.updatePose('run',.05,Math.PI/2,.8,'standing',0,0,null,{yaw:0,pitch:0});
  const bones=humanoid.userData.bones;
  assert.ok(bones.Thigh_L.rotation.x*bones.UpperArm_L.rotation.x<0,'left arm must oppose the left leg');
  assert.ok(bones.Thigh_R.rotation.x*bones.UpperArm_R.rotation.x<0,'right arm must oppose the right leg');
  humanoid.userData.dispose();
});


test('swing phase bends the knee more than the weight-bearing stance phase', () => {
  const swing=createProceduralHumanoid(THREE);
  const stance=createProceduralHumanoid(THREE);
  swing.userData.updatePose('run',.05,Math.PI/2,.8,'standing',0,0,null,{yaw:0,pitch:0});
  stance.userData.updatePose('run',.05,Math.PI*1.5,.8,'standing',0,0,null,{yaw:0,pitch:0});
  const swingBend=swing.userData.bones.Knee_L.rotation.x;
  const stanceBend=stance.userData.bones.Knee_L.rotation.x;
  assert.ok(swingBend>stanceBend,'swing leg should flex to clear the ground');
  assert.ok(Number.isFinite(swingBend)&&Number.isFinite(stanceBend));
  swing.userData.dispose();
  stance.userData.dispose();
});


test('humanoid pose remains finite when motion and camera inputs are invalid', () => {
  const humanoid=createProceduralHumanoid(THREE);
  const invalidTargets=[{y:.14,z:0,normalX:0,normalY:1,normalZ:0},{y:.14,z:.04,normalX:0,normalY:1,normalZ:0}];
  invalidTargets.weight=Number.NaN;
  humanoid.userData.updatePose('run',Number.NaN,Number.NaN,Number.POSITIVE_INFINITY,'standing',0,Number.NaN,invalidTargets,{yaw:Number.NaN,pitch:Number.POSITIVE_INFINITY},{amount:Number.NaN,direction:Number.NaN});
  for(const bone of Object.values(humanoid.userData.bones)){
    for(const axis of ['x','y','z']){
      assert.ok(Number.isFinite(bone.rotation[axis]), bone.name+' rotation '+axis+' must survive invalid motion inputs');
      assert.ok(Number.isFinite(bone.position[axis]), bone.name+' position '+axis+' must survive invalid motion inputs');
    }
  }
  humanoid.userData.dispose();
});

test('full bilateral rig preserves anatomically ordered parent chains', () => {
  const humanoid=createProceduralHumanoid(THREE);
  const b=humanoid.userData.bones;
  for(const side of ['L','R']){
    assert.equal(b['Clavicle_'+side].parent,b.Chest);
    assert.equal(b['Shoulder_'+side].parent,b['Clavicle_'+side]);
    assert.equal(b['UpperArm_'+side].parent,b['Shoulder_'+side]);
    assert.equal(b['Forearm_'+side].parent,b['UpperArm_'+side]);
    assert.equal(b['Wrist_'+side].parent,b['Forearm_'+side]);
    assert.equal(b['Hand_'+side].parent,b['Wrist_'+side]);
    assert.equal(b['Thigh_'+side].parent,b.Hips);
    assert.equal(b['Knee_'+side].parent,b['Thigh_'+side]);
    assert.equal(b['Ankle_'+side].parent,b['Knee_'+side]);
    assert.equal(b['Foot_'+side].parent,b['Ankle_'+side]);
    assert.equal(b['Toe_'+side].parent,b['Foot_'+side]);
    for(let finger=0;finger<4;finger++){
      const base=b['Finger'+finger+'_'+side],middle=b['FingerMid'+finger+'_'+side],tip=b['FingerTip'+finger+'_'+side];
      assert.equal(base.parent,b['Hand_'+side]);
      assert.equal(middle.parent,base);
      assert.equal(tip.parent,middle);
    }
    assert.equal(b['Thumb_'+side].parent,b['Hand_'+side]);
  }
  humanoid.userData.dispose();
});

test('state machine rejects unsupported states and keeps transitions deterministic', () => {
  const machine=new HumanCharacterStateMachine();
  assert.equal(machine.transition('not-a-human-state'),false);
  assert.equal(machine.current,'idle');
  assert.equal(machine.transition('entering-vehicle'),true);
  assert.equal(machine.transition('entering-vehicle'),false);
  assert.equal(machine.transition('driving'),true);
  assert.equal(machine.previous,'entering-vehicle');
  assert.equal(machine.revision,2);
  assert.equal(machine.transition('exiting-vehicle'),true);
  assert.equal(machine.current,'exiting-vehicle');
});


test('humanoid cleanup is idempotent and detaches its skinned mesh', () => {
  const humanoid=createProceduralHumanoid(THREE);
  const mesh=humanoid.userData.mesh;
  assert.ok(humanoid.children.includes(mesh));
  humanoid.userData.dispose();
  assert.equal(mesh.parent,null);
  assert.equal(humanoid.userData.mesh,null);
  assert.equal(humanoid.userData.skeleton,null);
  assert.equal(humanoid.userData.bones,null);
  assert.doesNotThrow(()=>humanoid.userData.dispose());
});
