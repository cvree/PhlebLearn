import * as THREE from "three";
import { TUBE_KEYS, TUBES } from "../config.js";
import { box, mat, setRegisterTheme, onThemeChange } from "../rendering/materials.js";
import { DARK } from "../game/gameState.js";

export let tubeMeshes = [];
let rackBaseY = 0;

export function buildTubeRack(scene){
  // Small front table for tube practice, front and center as offices expand.
  const rackZ=2.7;
  scene.add(box(2.72,0.82,0.98,0xf6f1ea,0,0.41,rackZ));
  scene.add(box(2.92,0.13,1.14,0xc99b6d,0,0.89,rackZ));
  // the rack: two rails and end plates, so the tubes are seen standing in it
  scene.add(box(2.92,0.07,0.56,0xffffff,0,1.00,rackZ));
  scene.add(box(2.92,0.06,0.56,0x8f86d6,0,1.55,rackZ,{transparent:true,opacity:0.55}));
  [-1.45,1.45].forEach(x=>scene.add(box(0.08,0.66,0.56,0x8f86d6,x,1.29,rackZ)));
  rackBaseY=1.04;
  tubeMeshes=[];
  setRegisterTheme(false);            // tubes keep their exact colors, never themed
  TUBE_KEYS.forEach((key,i)=>{
    const t=TUBES[key];
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.115,0.66,8,28),
      new THREE.MeshStandardMaterial({color:0xf4f9ff,roughness:0.08,transparent:true,opacity:0.38}));
    body.position.y=0.45; body.castShadow=true;
    const label=new THREE.Mesh(new THREE.CylinderGeometry(0.119,0.119,0.30,28,1,true),mat(0xffffff,{roughness:0.9}));
    label.position.y=0.34;
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.145,0.138,0.24,32),mat(t.color,{roughness:0.5}));
    cap.position.y=0.92; cap.castShadow=true;
    const capTop=new THREE.Mesh(new THREE.CylinderGeometry(0.115,0.145,0.05,32),mat(t.color,{roughness:0.5}));
    capTop.position.y=1.065;
    g.add(body); g.add(label); g.add(cap); g.add(capTop);
    g.position.set(-1.22+i*0.35,rackBaseY,rackZ);
    g.userData={pickType:"tube",tubeKey:key,tubeColor:t.color,baseY:rackBaseY,selected:false,caps:[cap,capTop]};
    scene.add(g); tubeMeshes.push(g);
    setTubeEmissive(g);
  });
  setRegisterTheme(true);
}

// the cap is the identifier, glow it in dark mode; brighter when selected
export function setTubeEmissive(g){
  const base = DARK?0.5:0.0;
  const lvl = g.userData.selected ? base+0.55 : base;
  (g.userData.caps||[]).forEach(m=>{ if(m.material&&m.material.emissive){ m.material.emissive.setHex(g.userData.tubeColor); m.material.emissiveIntensity=lvl; } });
}
onThemeChange(()=>{ tubeMeshes.forEach(setTubeEmissive); });

export function resetTubeSelection(){
  tubeMeshes.forEach(g=>{ g.userData.selected=false; g.position.y=g.userData.baseY; setTubeEmissive(g); });
}
export function toggleTubeMesh(g){
  g.userData.selected=!g.userData.selected;
  g.position.y=g.userData.baseY+(g.userData.selected?0.35:0);
  setTubeEmissive(g);
  return g.userData.selected;
}
