/* Owns the THREE.Scene itself. World-building (room/furniture/patient/tubes)
   lives in world/ and adds its objects to the scene this module returns. */
import * as THREE from "three";

let scene=null;

export function createScene(){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0xdfe6f5);
  scene.fog=new THREE.Fog(0xdfe6f5,14,34);
  return scene;
}
export function getScene(){ return scene; }
