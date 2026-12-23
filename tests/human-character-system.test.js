import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HumanCharacterStateMachine, capsuleForPosture } from '../src/human-character-system.js';
import { createProceduralHumanoid } from '../src/procedural-humanoid.js';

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

  const pose = humanoid.userData.updatePose;
  assert.equal(typeof pose, 'function');
  const chest = humanoid.userData.bones.Chest;
  const initialBreath = chest.rotation.x;
  for (let frame = 0; frame < 90; frame++) pose('idle', 1/60, 0, 0, 'standing', 0, 0);
  assert.notEqual(chest.rotation.x, initialBreath, 'idle breathing should animate while stationary');

  for (const state of ['walk','jog','run','sprint','jump','falling','landing','landing-recovery','crouch','crouch-walk','prone','crawl','getting-up','turn-left','turn-right','turn-180']) {
    pose(state, 1/60, 2.2, .85, state === 'prone' || state === 'crawl' ? 'prone' : state === 'crouch' || state === 'crouch-walk' ? 'crouching' : 'standing', 0, .35);
  }
  for (const bone of Object.values(humanoid.userData.bones)) {
    for (const axis of ['x','y','z']) {
      assert.ok(Number.isFinite(bone.position[axis]), bone.name+' position '+axis+' must stay finite');
      assert.ok(Number.isFinite(bone.rotation[axis]), bone.name+' rotation '+axis+' must stay finite');
    }
  }

  humanoid.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
    else if (object.material) object.material.dispose();
  });
});
