// Lightweight two-bone leg IK in the character's local sagittal (Y/Z) plane.
// Angles are rotations about local X: positive hip angle moves the foot toward -Z.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function solveTwoBoneLegIK({
  hipY, hipZ=0, targetY, targetZ=0,
  upperLength, lowerLength, kneeBend=-1
}) {
  const dy=targetY-hipY,dz=targetZ-hipZ;
  const rawDistance=Math.hypot(dy,dz);
  const minReach=Math.abs(upperLength-lowerLength)+1e-4;
  const maxReach=upperLength+lowerLength-1e-4;
  const distance=clamp(rawDistance,minReach,maxReach);
  const safeDistance=Math.max(1e-5,distance);
  const targetAngle=Math.atan2(-dz,-dy);
  const hipCos=clamp((upperLength*upperLength+safeDistance*safeDistance-lowerLength*lowerLength)/(2*upperLength*safeDistance),-1,1);
  const ankleCos=clamp((lowerLength*lowerLength+safeDistance*safeDistance-upperLength*upperLength)/(2*lowerLength*safeDistance),-1,1);
  const hipOffset=Math.acos(hipCos);
  const ankleOffset=Math.acos(ankleCos);
  const bend=kneeBend<0?-1:1;
  const hipAngle=targetAngle+bend*hipOffset;
  const lowerAngle=targetAngle-bend*ankleOffset;
  return {
    hipAngle,
    kneeAngle:lowerAngle-hipAngle,
    lowerAngle,
    distance:rawDistance,
    solvedDistance:distance,
    reachable:rawDistance>=minReach&&rawDistance<=maxReach,
    kneeBend:bend
  };
}
