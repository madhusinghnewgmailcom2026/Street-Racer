// Central human locomotion state and posture-aware capsule profile.
// Physics remains deterministic and independent from the render frame rate.
export const WALK_MODE_LABELS = Object.freeze(['WALK', 'JOG', 'RUN', 'SPRINT']);

export const HUMAN_CAPSULES = Object.freeze({
  standing: Object.freeze({ radius: 0.38, height: 1.78, eyeHeight: 1.62 }),
  crouching: Object.freeze({ radius: 0.39, height: 1.12, eyeHeight: 0.98 }),
  prone: Object.freeze({ radius: 0.36, height: 0.48, eyeHeight: 0.34 })
});

const VALID_STATES = new Set([
  'idle', 'start', 'stop', 'walk', 'jog', 'run', 'sprint', 'turn', 'turn-left', 'turn-right', 'turn-180', 'jump', 'falling', 'landing', 'landing-recovery',
  'crouch', 'crouch-walk', 'prone', 'crawl', 'getting-up',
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
      sprinting = false, running = false, jogging = false, turnDirection = 0, turn180 = false
    } = input || {};
    let next;
    if (jumping) next = verticalVelocity > 0.05 ? 'jump' : 'falling';
    else if (landing) next = this.elapsed < .11 ? 'landing' : 'landing-recovery';
    else if (this.current === 'getting-up' && this.elapsed < .28) next = 'getting-up';
    else if (posture === 'standing' && ['crouch','crouch-walk','prone','crawl'].includes(this.current) && this.elapsed < .28) next = 'getting-up';
    else if (posture === 'prone') next = moving ? 'crawl' : 'prone';
    else if (posture === 'crouching') next = moving ? 'crouch-walk' : 'crouch';
    else if (moving && (this.current === 'idle' || this.current === 'stop') && this.elapsed < .16) next = 'start';
    else if (!moving && (this.current === 'walk' || this.current === 'jog' || this.current === 'run' || this.current === 'sprint' || this.current === 'turn') && this.elapsed < .16) next = 'stop';
    else if (moving) next = turning ? (turn180 ? 'turn-180' : turnDirection < 0 ? 'turn-left' : 'turn-right') : sprinting ? 'sprint' : running ? 'run' : jogging ? 'jog' : 'walk';
    else next = 'idle';
    this.transition(next);
    return this.current;
  }
}

export function capsuleForPosture(posture = 'standing') {
  return HUMAN_CAPSULES[posture] || HUMAN_CAPSULES.standing;
}
