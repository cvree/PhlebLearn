import { box, cyl, sph } from "../rendering/materials.js";
import { buildSharpsBin } from "./sharpsBin.js";

const WOOD=0xc99b6d, CREAM=0xf6f1ea, METAL=0xb9c0ca, SEAT=0x6f7fc4, SEAT_DK=0x5a69ab;

/* Positions and heights here are load-bearing: config.js's STACK_SURFACES and
   SURFACE_OBSTACLES say where decor may rest, in these same numbers. */
export function buildFurniture(scene){
  const add=(...m)=>m.forEach(o=>scene.add(o));

  // --- desk, down the left side: drawers, a wooden top, and the computer
  add(box(2.25,0.66,0.92,CREAM,-2.45,0.39,1.55), box(2.15,0.08,0.82,0x8d8798,-2.45,0.04,1.55));
  [-3.18,-2.45,-1.72].forEach(x=>{
    add(box(0.68,0.50,0.05,0xffffff,x,0.40,2.01), box(0.24,0.05,0.06,METAL,x,0.52,2.05));
  });
  add(box(2.45,0.12,1.05,WOOD,-2.45,0.78,1.55));
  const screen=box(1.0,0.60,0.07,0x2f2b45,-2.45,1.34,1.33);
  const glow=box(0.90,0.50,0.03,0x9fd0ec,-2.45,1.34,1.37,{emissive:0x5aa9f0,emissiveIntensity:0.45});
  glow.userData={pickType:"screen"};
  add(screen,glow, box(0.10,0.26,0.07,METAL,-2.45,0.98,1.30), box(0.42,0.035,0.26,METAL,-2.45,0.855,1.33));
  [[0.13,0.52],[0.02,0.66],[-0.09,0.40]].forEach(([dy,w])=>add(box(w,0.045,0.01,0xf4fbff,-2.84+w/2,1.34+dy,1.392)));
  add(box(0.56,0.05,0.24,0xffffff,-2.55,0.865,1.68));

  // --- the draw chair: padded, on a pedestal, with wide armrests to work on
  add(cyl(0.44,0.48,0.06,METAL,1.35,0.03,-0.05), cyl(0.09,0.11,0.40,METAL,1.35,0.24,-0.05));
  add(box(1.12,0.10,1.06,SEAT_DK,1.35,0.45,-0.05), box(1.10,0.20,1.04,SEAT,1.35,0.57,-0.03));
  const back=box(1.08,1.12,0.20,SEAT,1.35,1.22,-0.60); back.rotation.x=-0.08;
  const rest=box(0.62,0.26,0.20,SEAT_DK,1.35,1.92,-0.66); rest.rotation.x=-0.08;
  add(back,rest);
  [0.68,2.02].forEach(x=>{
    add(box(0.07,0.46,0.07,METAL,x,0.74,-0.36), box(0.07,0.46,0.07,METAL,x,0.74,0.22));
    add(box(0.27,0.11,1.16,SEAT_DK,x,1.00,0.02));
  });

  // --- supply cart behind the chair: two shelves and a tote of gauze
  add(box(0.95,0.06,0.68,CREAM,2.7,0.20,-1.7), box(1.02,0.08,0.75,WOOD,2.7,0.92,-1.7), box(0.95,0.06,0.68,CREAM,2.7,0.55,-1.7));
  [[2.27,-1.39],[3.13,-1.39],[2.27,-2.01],[3.13,-2.01]].forEach(([x,z])=>add(cyl(0.03,0.03,0.90,METAL,x,0.47,z), sph(0.06,0x4a4658,x,0.06,z)));
  add(box(0.34,0.22,0.40,0x8fc7bd,2.48,0.70,-1.7), box(0.34,0.16,0.40,0xf2b8c6,2.90,0.67,-1.7), box(0.70,0.24,0.44,0xb9a7e0,2.7,0.36,-1.7));
  add(box(0.46,0.20,0.36,0xffffff,2.65,1.06,-1.7), box(0.40,0.03,0.30,0xe9e2f5,2.65,1.165,-1.7));

  // --- a small tray on the desk
  add(box(0.50,0.07,0.38,0x8fc7bd,-2.45,0.875,1.86));

  buildSharpsBin(scene);
}
