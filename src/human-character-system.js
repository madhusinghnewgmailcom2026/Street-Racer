// Central human locomotion state and posture-aware capsule profile.
// Physics remains deterministic and independent from the render frame rate.
export const HUMAN_CAPSULES = Object.freeze({
  standing: Object.freeze({ radius: 0.38, height: 1.78, eyeHeight: 1.62 }),
  crouching: Object.freeze({ radius: 0.39, height: 1.12, eyeHeight: 0.98 }),
  prone: Object.freeze({ radius: 0.36, height: 0.48, eyeHeight: 0.34 })
});

const VALID_STATES = new Set([
  'idle', 'walk', 'run', 'sprint', 'turn', 'jump', 'falling', 'landing',
  'crouch', 'prone', 'crawl', 'getting-up',
  'entering-vehicle', 'driving', 'exiting-vehicle'
]);

export class HumanCharacterStateMachine {
  constructor() {
    this.current = 'idle';
    this.previous = 'idle';
    this.elapsed = 0;
    this.revision = 0;
  }

  transition(next) {
    if (!VALID_STATES.has(next) || next === this.current) return false;
    this.previous = this.current;
    this.current = next;
    this.elapsed = 0;
    this.revision++;
    return true;
  }

  update(dt, input) {
    this.elapsed += Math.max(0, Math.min(dt || 0, 0.05));
    const {
      posture = 'standing', jumping = false, verticalVelocity = 0,
      landing = false, moving = false, turning = false,
      sprinting = false, running = false
    } = input || {};
    let next;
    if (jumping) next = verticalVelocity > 0.05 ? 'jump' : 'falling';
    else if (landing) next = 'landing';
    else if (posture === 'prone') next = moving ? 'crawl' : 'prone';
    else if (posture === 'crouching') next = 'crouch';
    else if (moving) next = turning ? 'turn' : sprinting ? 'sprint' : running ? 'run' : 'walk';
    else next = 'idle';
    this.transition(next);
    return this.current;
  }
}

export function capsuleForPosture(posture = 'standing') {
  return HUMAN_CAPSULES[posture] || HUMAN_CAPSULES.standing;
}
