import * as THREE from "three";

export let hemiLight, ambLight, dirLight, fillLight;

const LIGHT = { hemi:1.15, amb:0.22, dir:2.2 };
const NIGHT = { hemi:0.52, amb:0.18, dir:0.8 };
/** The lamp pooled over the chair, in candela: without it and with the lamp upgrade. */
export const FILL = { base:9, lamp:16 };

export function createLighting(scene){
  /* Soft and cozy — but LIT. These were tuned against an older three.js whose
     lights were implicitly multiplied by π; on the physically-based units the
     current library uses, the same numbers (0.42 / 0.18 / 0.55) put a room of
     pale pastel walls on screen as a dim grey-violet box, while the bench
     scenes — authored later, at ~1.0 — looked like a different game. The
     values below are those intentions restated in today's units. Tone mapping
     still rolls the highlights off, so nothing clips to white. */
  hemiLight=new THREE.HemisphereLight(0xffffff,0xd8c3ae,LIGHT.hemi); scene.add(hemiLight);
  ambLight=new THREE.AmbientLight(0xffffff,LIGHT.amb); scene.add(ambLight);
  dirLight=new THREE.DirectionalLight(0xfff0dc,LIGHT.dir);
  dirLight.position.set(6,11,6); dirLight.castShadow=true;
  dirLight.shadow.mapSize.set(1024,1024); dirLight.shadow.radius=4; dirLight.shadow.normalBias=0.03; dirLight.shadow.camera.near=1; dirLight.shadow.camera.far=40;
  dirLight.shadow.camera.left=-8;dirLight.shadow.camera.right=8;dirLight.shadow.camera.top=9;dirLight.shadow.camera.bottom=-9;
  scene.add(dirLight);
  // a soft warm fill pooled over the chair/desk area for a cozy, lamplit feel (no shadow = cheap)
  fillLight=new THREE.PointLight(0xffd2a6, FILL.base, 24, 2); fillLight.position.set(-0.6,4.0,1.8); fillLight.castShadow=false; scene.add(fillLight);
  return {hemiLight,ambLight,dirLight,fillLight};
}

// called from materials.js's applyTheme() and from room.js when the lamp upgrade is bought
export function tuneLightsForTheme(dark, warmBonus){
  const L = dark ? NIGHT : LIGHT;
  const warm = warmBonus ? 0.3 : 0;
  if(hemiLight) hemiLight.intensity = L.hemi + warm*0.45;
  if(ambLight)  ambLight.intensity  = L.amb + warm*0.25;
  if(dirLight)  dirLight.intensity  = L.dir + warm;
}
