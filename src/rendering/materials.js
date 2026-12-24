/* Mesh-building helpers + the light/dark theme system. World-layer modules
   (room, furniture, patient, tube rack) call box()/cyl()/sph() to build
   meshes and get automatic theme registration for free.

   Theme changes ripple into world objects (e.g. tube emissive glow) that
   this module must not import directly (materials sits below world in the
   dependency order). Instead it exposes onThemeChange() so world modules can
   subscribe, keeping the dependency arrow pointing the right way. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { getScene } from "./scene.js";
import { tuneLightsForTheme } from "./lighting.js";
import { DARK, setDark } from "../game/gameState.js";
import { hasUpgrade } from "../game/progression.js";
import { sfx } from "../audio/audioManager.js";

export let THEMED=[];               // room/furniture meshes that recolor with theme (NOT tubes)
export let REGISTER_THEME=true;     // when false, meshes built are excluded from theming
export function setRegisterTheme(v){ REGISTER_THEME=v; }

export function mat(color,opts){return new THREE.MeshStandardMaterial(Object.assign({color,roughness:0.72,metalness:0.02},opts||{}));}
export function regTheme(m,color){ if(REGISTER_THEME){ m.userData.themeLight=color; m.userData.themeDark=darken(color); THEMED.push(m);} return m; }
function mesh(geo,color,x,y,z,o){ const m=new THREE.Mesh(geo,mat(color,o)); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return regTheme(m,color); }
/* Furniture-sized boxes get a softened edge: a real object catches light along
   its corners, and a perfectly sharp one is what makes a room read as a
   diagram. Walls and hairline trim stay plain, where a bevel is either
   invisible or wrong. */
export function box(w,h,d,color,x,y,z,o){
  const thin=Math.min(w,h,d), long=Math.max(w,h,d);
  const geo = long>4 || thin<0.05 ? new THREE.BoxGeometry(w,h,d) : new RoundedBoxGeometry(w,h,d,3,Math.min(0.06,thin*0.24));
  return mesh(geo,color,x,y,z,o);
}
export function cyl(rt,rb,h,color,x,y,z,seg,o){ return mesh(new THREE.CylinderGeometry(rt,rb,h,seg&&seg<8?seg:32),color,x,y,z,o); }
export function sph(r,color,x,y,z,o){ return mesh(new THREE.SphereGeometry(r,32,22),color,x,y,z,o); }
/** A round-ended limb between two points. */
export function limb(from,to,r,color){
  const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to), d=b.clone().sub(a);
  const m=mesh(new THREE.CapsuleGeometry(r,d.length(),8,20),color,0,0,0);
  m.position.copy(a).addScaledVector(d,0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  return m;
}

// derive a deep, muted version of a color for the dark room
export function darken(hex){
  const c=new THREE.Color(hex), hsl={}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s*0.55, Math.max(0.05, hsl.l*0.20));
  return c;
}

export const THEME_BG={light:0xdfe6f5, dark:0x141221};

const themeListeners=[];
export function onThemeChange(fn){ themeListeners.push(fn); }

export function applyTheme(dark){
  setDark(dark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";   // the panels' half; see styles/base.css
  const scene=getScene();
  // Buying decor rebuilds the room, so forget (and free) what is no longer in it.
  THEMED=THEMED.filter(m=>{
    let top=m; while(top.parent) top=top.parent;
    if(top===scene) return true;
    if(m.geometry) m.geometry.dispose();
    if(m.material&&m.material.dispose) m.material.dispose();
    return false;
  });
  // recolor every themed (non-tube) surface
  THEMED.forEach(m=>{
    if(!m.material||!m.material.color)return;
    if(dark && m.userData.themeDark) m.material.color.copy(m.userData.themeDark);
    else if(m.userData.themeLight!=null) m.material.color.set(m.userData.themeLight);
  });
  // background + fog
  if(scene){
    if(scene.background&&scene.background.set) scene.background.set(dark?THEME_BG.dark:THEME_BG.light);
    if(scene.fog&&scene.fog.color&&scene.fog.color.set) scene.fog.color.set(dark?THEME_BG.dark:THEME_BG.light);
  }
  tuneLightsForTheme(dark, hasUpgrade("lamp"));
  const b=document.getElementById("themeBtn"); if(b) b.textContent = dark?"☀️ Light":"🌙 Dark";
  themeListeners.forEach(fn=>{ try{ fn(dark); }catch(e){} });
}
export function toggleTheme(){ applyTheme(!DARK); sfx("tap"); }
