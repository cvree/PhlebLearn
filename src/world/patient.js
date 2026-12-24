import * as THREE from "three";
import { box, sph, cyl, limb, mat, setRegisterTheme } from "../rendering/materials.js";
import { buildHair, browColour } from "../rendering/hair.js";
import { makeAppearance } from "../game/encounter.js";

export let patientGroup = null;
export let mascot = null;

// >0 happy bounce, <0 sad squash, decays each frame in animate()
export let mascotReact = 0;
export function reactMascot(k){ if(k==="good"||k==="coin"||k==="win")mascotReact=1; else if(k==="bad")mascotReact=-1; }
export function decayMascotReact(){ mascotReact*=0.90; if(Math.abs(mascotReact)<0.01)mascotReact=0; }

const SEAT_Y=0.67;            // top of the chair's cushion
const TROUSERS=[0x4a5578,0x5d6470,0x7a6a58,0x3f5a63];
const darker=(hex,k)=>new THREE.Color(hex).multiplyScalar(k).getHex();

/* The mouth is the mood. Everything else about a face at this distance is
   decoration; this is the part a learner reads before they say hello. */
const MOUTHS={
  smile:["Cheerful","Chatty","Bubbly","Curious","Brave","Calm"],
  frown:["Grumpy","Impatient","Anxious","Nervous"],
};
function mouthFor(mood){ return MOUTHS.smile.includes(mood)?"smile":MOUTHS.frown.includes(mood)?"frown":"flat"; }

function buildHead(p,a){
  const g=new THREE.Group(), R=0.37, skin=a.skin, lip=darker(skin,0.52);
  const skull=sph(R,skin,0,0,0); skull.scale.set(0.98,1.08,0.98); g.add(skull);
  [-1,1].forEach(s=>{
    const ear=sph(R*0.17,skin,s*R*0.97,-R*0.06,-R*0.02); ear.scale.set(0.55,1,0.8); g.add(ear);
    const cheek=sph(R*0.17,0xf07f7f,s*R*0.52,-R*0.28,R*0.76); cheek.scale.set(1,0.62,0.3);
    cheek.material.transparent=true; cheek.material.opacity=0.22; cheek.castShadow=false; g.add(cheek);
  });
  const eyeX=R*0.34, eyeY=-R*0.02, eyeZ=R*0.90, eyes=[];
  [-1,1].forEach(s=>{
    const eye=new THREE.Group(); eye.position.set(s*eyeX,eyeY,eyeZ);
    const iris=sph(R*0.115,0x2c2238,0,0,0,{roughness:0.25}); iris.scale.set(0.9,1.15,0.5); iris.castShadow=false;
    const glint=sph(R*0.036,0xffffff,-R*0.03,R*0.05,R*0.055); glint.castShadow=false;
    eye.add(iris,glint); g.add(eye); eyes.push(eye);
    const frown=mouthFor(p.mood)==="frown";
    const brow=limb([s*(eyeX-R*0.12),eyeY+R*(frown?0.21:0.27),eyeZ+R*0.02],[s*(eyeX+R*0.12),eyeY+R*(frown?0.28:0.25),eyeZ-R*0.05],R*0.024,browColour(a));
    brow.castShadow=false; g.add(brow);
  });
  const nose=sph(R*0.10,darker(skin,0.94),0,-R*0.18,R*0.97); nose.scale.set(0.9,0.85,0.8); g.add(nose);
  const kind=mouthFor(p.mood);
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(R*0.17,R*0.026,10,24,kind==="flat"?0.9:Math.PI*0.72),mat(lip));
  const half=(kind==="flat"?0.9:Math.PI*0.72)/2;
  mouth.rotation.z=(kind==="frown"?Math.PI/2:-Math.PI/2)-half;
  mouth.position.set(0,kind==="frown"?-R*0.60:kind==="flat"?-R*0.30:-R*0.33,R*0.84); mouth.rotation.x=kind==="frown"?0.35:0.30;
  g.add(mouth);
  buildHair(g,a,R,(geo,c)=>{ const m=new THREE.Mesh(geo,mat(c,{roughness:0.85})); m.castShadow=true; m.receiveShadow=true; return m; });
  if(a.facial==="beard"){ const b=sph(R*0.80,a.hairColor,0,-R*0.50,R*0.16); b.scale.set(1.02,0.66,0.94); g.add(b); mouth.position.z+=R*0.05; }
  else if(a.facial==="mustache") [-1,1].forEach(s=>g.add(limb([0,-R*0.33,R*0.96],[s*R*0.19,-R*0.38,R*0.90],R*0.045,a.hairColor)));
  else if(a.facial==="stubble"){ const b=sph(R*0.80,a.hairColor,0,-R*0.46,R*0.13); b.scale.set(1,0.66,0.96); b.material.transparent=true; b.material.opacity=0.28; b.castShadow=false; g.add(b); }
  if(a.glasses){
    const frame=0x2a2440;
    [-1,1].forEach(s=>{
      const ring=new THREE.Mesh(new THREE.TorusGeometry(R*0.21,R*0.022,10,32),mat(frame)); ring.position.set(s*eyeX,eyeY,eyeZ+R*0.10); ring.rotation.y=s*0.18; g.add(ring);
      g.add(limb([s*(eyeX+R*0.20),eyeY+R*0.03,eyeZ+R*0.05],[s*R*0.99,eyeY+R*0.03,0],R*0.02,frame));
    });
    g.add(limb([-R*0.13,eyeY+R*0.03,eyeZ+R*0.12],[R*0.13,eyeY+R*0.03,eyeZ+R*0.12],R*0.02,frame));
  }
  g.userData.eyes=eyes;
  return g;
}

/**
 * Seats a person in the draw chair: one sleeve rolled, that forearm on the
 * armrest, feet on the floor (or, for a child, not quite).
 */
export function spawnPatient(scene, p){
  removePatient(scene);
  setRegisterTheme(false);
  const a=p.appearance||makeAppearance(p.ageCat||"Adult");
  const w=a.width, k=0.62+0.38*Math.min(1.08,a.height);
  const shirt=p.shirt, legs=TROUSERS[(p.first||"").length%TROUSERS.length], cuff=darker(shirt,0.88);
  patientGroup=new THREE.Group();
  const fig=new THREE.Group(); fig.position.set(0,SEAT_Y,-0.42); fig.scale.setScalar(k); patientGroup.add(fig);

  const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.30,0.42,10,28),mat(shirt));
  body.position.set(0,0.46,0.02); body.scale.set(1.06*w,1,0.80*Math.sqrt(w)); body.castShadow=body.receiveShadow=true; fig.add(body);
  const hips=sph(0.32,legs,0,0.13,0.06); hips.scale.set(1.08*w,0.56,0.95); fig.add(hips);
  fig.add(cyl(0.10,0.12,0.20,a.skin,0,0.88,0.01));
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.125,0.032,12,32),mat(cuff)); collar.rotation.x=Math.PI/2; collar.position.set(0,0.835,0.01); fig.add(collar);

  // The armrests are fixed to the chair, so hands aim at them in chair units.
  const restX=0.67/k, restY=(1.075-SEAT_Y)/k, floorY=-SEAT_Y/k, hangs=k<0.92;
  [-1,1].forEach(s=>{
    const sh=[s*0.31*w,0.70,0.0], el=[s*Math.max(0.40*w,restX-0.04),restY+0.05,0.10/k], wr=[s*restX,restY+0.03,0.52/k];
    fig.add(limb(sh,el,0.098,shirt));
    const bare=s===1;                                   // the arm they have offered you
    fig.add(limb(el,wr,bare?0.074:0.084,bare?a.skin:shirt));
    if(bare){ const roll=limb([el[0]-0.03,el[1]+0.06,el[2]-0.03],el,0.104,cuff); fig.add(roll); }
    const hand=sph(0.088,a.skin,wr[0],wr[1]-0.005,wr[2]+0.09); hand.scale.set(0.85,0.62,1.25); fig.add(hand);
    fig.add(limb([wr[0]-s*0.05,wr[1]+0.01,wr[2]+0.05],[wr[0]-s*0.10,wr[1]+0.005,wr[2]+0.13],0.024,a.skin));

    const hip=[s*0.16*w,0.12,0.12], knee=[s*0.19*w,0.12,0.66], foot=[s*0.19*w,hangs?Math.max(floorY,-0.60)+0.12:floorY+0.12,0.74];
    fig.add(limb(hip,knee,0.135*Math.sqrt(w),legs), limb(knee,foot,0.105,legs));
    const shoe=box(0.20,0.13,0.36,0xf3f0f7,foot[0],foot[1]-0.05,foot[2]+0.07); fig.add(shoe);
    fig.add(box(0.205,0.045,0.365,0x6b6480,foot[0],foot[1]-0.10,foot[2]+0.07));
  });

  const head=buildHead(p,a); head.position.set(0,1.27,0.05); head.scale.setScalar(k<0.92?1.12:1); fig.add(head);
  patientGroup.position.set(1.35,0,0.35);
  patientGroup.userData={pickType:"patient",body,head,look:0.42};
  posePatient(0,true);
  scene.add(patientGroup);
  setRegisterTheme(true);
  return patientGroup;
}

/** Breathing, a blink, and a small turn of the head. Still, when motion is off. */
export function posePatient(t,still){
  if(!patientGroup) return;
  const {body,head,look}=patientGroup.userData;
  body.scale.y=still?1:1+Math.sin(t*1.7)*0.012;
  head.rotation.set(still?0:Math.sin(t*0.9)*0.025, look+(still?0:Math.sin(t*0.45)*0.10), 0);
  const shut=!still && (t%4.3)<0.13;
  head.userData.eyes.forEach(e=>{ e.scale.y=shut?0.12:1; });
}
export function removePatient(scene){
  if(!patientGroup) return;
  scene.remove(patientGroup);
  patientGroup.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material) o.material.dispose(); });
  patientGroup=null;
}

export function buildMascot(scene){
  setRegisterTheme(false);
  mascot=new THREE.Group();
  const dotPink=0xff9cc0, dotDeep=0xff7fb0;
  const aura=sph(0.58,0xffd0e4,0,0,0); aura.material.transparent=true; aura.material.opacity=0.20; aura.material.emissive.setHex(dotPink); aura.material.emissiveIntensity=0.6; aura.castShadow=false;
  const body=sph(0.45,dotPink,0,0,0); body.scale.set(1.05,0.92,1.0); body.material.emissive.setHex(dotDeep); body.material.emissiveIntensity=0.30;
  const shine=sph(0.13,0xffffff,-0.17,0.20,0.33); shine.material.transparent=true; shine.material.opacity=0.6; shine.castShadow=false;
  const stem=cyl(0.022,0.045,0.20,dotDeep,0,0.52,0,8);
  const bud=sph(0.075,0xffd98a,0,0.64,0); bud.material.emissive.setHex(0xffbf6f); bud.material.emissiveIntensity=0.45;
  const eyeL=sph(0.105,0x3a2f55,-0.165,0.06,0.36), eyeR=sph(0.105,0x3a2f55,0.165,0.06,0.36);
  const cL=sph(0.038,0xffffff,-0.20,0.11,0.43), cR=sph(0.038,0xffffff,0.13,0.11,0.43); cL.castShadow=false; cR.castShadow=false;
  const chL=sph(0.072,0xff85ad,-0.28,-0.06,0.27), chR=sph(0.072,0xff85ad,0.28,-0.06,0.27);
  [chL,chR].forEach(c=>{c.material.transparent=true;c.material.opacity=0.6;c.castShadow=false;});
  const smile=new THREE.Mesh(new THREE.TorusGeometry(0.11,0.02,8,18,Math.PI), mat(0x6e2f49)); smile.position.set(0,-0.03,0.40); smile.rotation.z=Math.PI; smile.castShadow=false;
  const armL=sph(0.085,dotPink,-0.43,-0.05,0.05), armR=sph(0.085,dotPink,0.43,-0.05,0.05);
  [aura,body,shine,stem,bud,eyeL,eyeR,cL,cR,chL,chR,smile,armL,armR].forEach(m=>mascot.add(m));
  mascot.position.set(-2.3,1.7,2.7); mascot.scale.set(0.52,0.52,0.52);
  mascot.userData={pickType:"mascot", eyes:[eyeL,eyeR], arms:[armL,armR]};
  scene.add(mascot);
  setRegisterTheme(true);
  return mascot;
}
