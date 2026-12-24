// Lightweight two-bone leg IK in the character's local sagittal (Y/Z) plane.
// Inputs are sanitized so a bad terrain sample cannot inject NaNs into the rig.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finiteOr=(value,fallback)=>Number.isFinite(value)?value:fallback;

export function solveTwoBoneLegIK({
  hipY, hipZ=0, targetY, targetZ=0,
  upperLength, lowerLength, kneeBend=-1
}) {
  const inputValid=[hipY,hipZ,targetY,targetZ,upperLength,lowerLength,kneeBend].every(Number.isFinite);
  const safeHipY=finiteOr(hipY,0);
  const safeHipZ=finiteOr(hipZ,0);
  const safeTargetY=finiteOr(targetY,safeHipY);
  const safeTargetZ=finiteOr(targetZ,safeHipZ);
  const upper=Math.max(.001,Math.abs(finiteOr(upperLength,.001)));
  const lower=Math.max(.001,Math.abs(finiteOr(lowerLength,.001)));
  const dy=safeTargetY-safeHipY,dz=safeTargetZ-safeHipZ;
  const rawDistance=Math.hypot(dy,dz);
  const minReach=Math.abs(upper-lower)+1e-4;
  const maxReach=Math.max(minReach,upper+lower-1e-4);
  const distance=clamp(rawDistance,minReach,maxReach);
  const safeDistance=Math.max(1e-5,distance);
  const targetAngle=Math.atan2(-dz,-dy);
  const hipCos=clamp((upper*upper+safeDistance*safeDistance-lower*lower)/(2*upper*safeDistance),-1,1);
  const ankleCos=clamp((lower*lower+safeDistance*safeDistance-upper*upper)/(2*lower*safeDistance),-1,1);
  const hipOffset=Math.acos(hipCos);
  const ankleOffset=Math.acos(ankleCos);
  const bend=finiteOr(kneeBend,-1)<0?-1:1;
  const hipAngle=targetAngle+bend*hipOffset;
  const lowerAngle=targetAngle-bend*ankleOffset;
  return {
    hipAngle,
    kneeAngle:lowerAngle-hipAngle,
    lowerAngle,
    distance:rawDistance,
    solvedDistance:distance,
    reachable:inputValid&&rawDistance>=minReach&&rawDistance<=maxReach,
    kneeBend:bend,
    inputValid
  };
}


// Smooth ankle clearance during the forward swing half-cycle. Stance stays at zero
// so the world-space foot lock and planted-foot IK remain authoritative.
export function getSwingFootLift(gaitSignal, speedFactor=0, posture='standing') {
  if (posture==='prone' || posture==='crouching' || !Number.isFinite(gaitSignal)) return 0;
  const phase=clamp(gaitSignal,0,1);
  const speed=clamp(finiteOr(speedFactor,0),0,1);
  return phase*(.055+.045*speed);
}
