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
  assert.equal(typeof humanoid.userData.updatePose, 'function');
  humanoid.userData.updatePose('sprint', .016, 1.2, 1, 'standing', 0, .2);
  humanoid.userData.updatePose('crawl', .016, 2.2, .25, 'prone', 0, 0);
  humanoid.userData.updatePose('getting-up', .016, 2.4, 0, 'standing', 0, 0);
  humanoid.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
    else if (object.material) object.material.dispose();
  });
});
