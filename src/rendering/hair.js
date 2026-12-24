/* =========================================================================
   HAIR AND HEADWEAR, for any head that faces +Z.

   The same patient is drawn twice: across the room, and again leaning over
   their own arm at the bench. Both heads are dressed from here so that the
   person you greeted in a green beanie is still wearing it when you look up
   from the needle.

   Pure three.js. `make(geometry, colour)` is the caller's own mesh factory,
   because the room and the bench own their materials differently.
   ========================================================================= */
import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

/** @param {{hair:string,hairColor:number,accent:number}} a  @param {number} R head radius */
export function buildHair(group, a, R, make){
  const hc = a.hairColor, ac = a.accent;
  const add = (geo, color, x, y, z)=>{
    const m = make(geo, color);
    m.position.set(x*R, y*R, z*R);
    m.material.side = THREE.DoubleSide;
    group.add(m);
    return m;
  };
  const ball = (r, color, x, y, z, sx, sy, sz)=>{
    const m = add(new THREE.SphereGeometry(r*R, 28, 20), color, x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1);
    return m;
  };
  /* A shell over the skull, open at the bottom and tipped back: high on the
     forehead, low on the nape, which is where hair actually stops. */
  const shell = (r, color, open, tip)=>{
    const m = add(new THREE.SphereGeometry(r*R, 40, 22, 0, Math.PI*2, 0, open), color, 0, 0.02, -0.02);
    m.scale.set(1, 1.08, 1);
    m.rotation.x = -tip;
    return m;
  };
  const strand = (from, to, r, color)=>{
    const p = new THREE.Vector3(...from), q = new THREE.Vector3(...to), d = q.clone().sub(p);
    const mid = p.clone().addScaledVector(d, 0.5);
    const m = add(new THREE.CapsuleGeometry(r*R, d.length()*R, 8, 18), color, mid.x, mid.y, mid.z);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    return m;
  };
  // one side-swept lock over the forehead, so the hairline is not a bowl's rim
  const fringe = color=>{
    ball(0.80, color, 0.10, 0.50, 0.26, 1.16, 0.66, 0.92).rotation.z = -0.16;
  };

  switch(a.hair){
    case "bald": break;
    case "buzz": shell(1.06, hc, 1.42, 0.50); break;
    case "long":
      shell(1.08, hc, 1.52, 0.50); fringe(hc);
      ball(0.98, hc, 0, -0.42, -0.46, 1.06, 1.22, 0.62);
      [-1, 1].forEach(s=>strand([s*0.94, 0.12, 0.02], [s*0.86, -0.98, 0.10], 0.21, hc));
      break;
    case "bun":
      shell(1.06, hc, 1.50, 0.50); fringe(hc);
      ball(0.42, hc, 0, 1.18, -0.36);
      break;
    case "ponytail":
      shell(1.06, hc, 1.50, 0.50); fringe(hc);
      ball(0.24, ac, 0, 0.52, -1.06);
      strand([0, 0.46, -1.22], [0, -0.66, -1.34], 0.25, hc);
      break;
    case "afro":
      ball(1.30, hc, 0, 0.52, -0.42);
      break;
    case "cap": {
      shell(1.09, ac, 1.30, 0.20);
      const brim = add(new THREE.CylinderGeometry(0.74*R, 0.78*R, 0.07*R, 36), ac, 0, 0.52, 0.74);
      brim.scale.set(1.05, 1, 0.80);
      brim.rotation.x = -0.06;
      ball(0.09, ac, 0, 1.18, -0.24);
      break;
    }
    case "beanie": {
      shell(1.11, ac, 1.30, 0.24);
      const cuff = add(new THREE.TorusGeometry(1.03*R, 0.13*R, 14, 48), ac, 0, 0.36, -0.10);
      cuff.rotation.x = Math.PI/2 - 0.24;
      cuff.scale.set(1, 1, 1.3);
      ball(0.24, 0xfdfaf5, 0, 1.30, -0.30);
      break;
    }
    case "hijab":
      ball(1.17, ac, 0, 0.06, -0.29, 1, 1.08, 1);
      ball(0.92, ac, 0, -1.02, -0.10, 1.08, 0.62, 0.92);
      break;
    default:
      shell(1.07, hc, 1.46, 0.50); fringe(hc);
  }
}

/** Headwear hides the crown, so brows take the hair's colour only when there is some. */
export function browColour(a){
  return new THREE.Color(a.hair === "bald" ? a.skin : a.hairColor).multiplyScalar(a.hair === "bald" ? 0.5 : 0.75).getHex();
}
