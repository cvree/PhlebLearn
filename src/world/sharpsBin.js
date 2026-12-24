import { box, cyl } from "../rendering/materials.js";

// Tucked into the back-left corner of the room, near the desk.
export function buildSharpsBin(scene){
  const bin=box(0.70,0.72,0.70,0xd8483f,-2.7,0.36,-1.9); bin.userData={pickType:"bin"}; scene.add(bin);
  scene.add(box(0.78,0.08,0.78,0xf6f1ea,-2.7,0.76,-1.9));
  scene.add(cyl(0.20,0.20,0.02,0x5b5567,-2.7,0.805,-1.9));
  scene.add(box(0.42,0.30,0.05,0xf7d774,-2.7,0.40,-1.545));
  const mark=cyl(0.08,0.08,0.05,0x2f2b33,-2.7,0.40,-1.53); mark.rotation.x=Math.PI/2; scene.add(mark);
  return bin;
}
