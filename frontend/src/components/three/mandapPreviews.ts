import type { VenueData } from "@/types/venue";
import type { Appearance } from "./native/scene69db.mjs";

type Angle = "floral-front" | "floral-side" | "opening" | "wide" | "low";
type Lens = readonly [Angle, string];
type Preview = {
  id: string; label: string; reference: "gilded-ceremony" | "evening-lawn" | "manual";
  setting: "hall" | "lawn" | "open"; lighting: "day" | "night"; theme: Appearance;
  style: string; views: readonly Lens[];
};
type Walk = { x: number; z: number; yaw: number; pitch: number };
type Move = readonly [string, number, number?];

const full = [["wide", "Full stage"]] as const;
const close = [["low", "Close three-quarter"]] as const;
export const mandapPreviews: ReadonlyArray<readonly [string, readonly Preview[]]> = [
  ["Original", [{ id:"original-floral", label:"Original Floral · Garden lawn · Day", reference:"evening-lawn",
    setting:"lawn", lighting:"day", theme:"floral", style:"theme",
    views:[["floral-front","Front"],["floral-side","Side"],["opening","Opening view"]] }]],
  ["Gilded Ceremony", [
    { id:"gilded-open-day", label:"Open ground · Day", reference:"gilded-ceremony", setting:"open", lighting:"day",
      theme:"marigold", style:"theme", views:[...full,...close] },
    { id:"gilded-open-night", label:"Open ground · Night", reference:"gilded-ceremony", setting:"open", lighting:"night",
      theme:"marigold", style:"theme", views:close },
    { id:"gilded-hall-day", label:"Banquet hall · Day", reference:"gilded-ceremony", setting:"hall", lighting:"day", theme:"marigold", style:"theme", views:full },
    { id:"gilded-hall-night", label:"Banquet hall · Night", reference:"gilded-ceremony", setting:"hall", lighting:"night", theme:"marigold", style:"theme", views:full },
    { id:"gilded-garden-night", label:"Garden lawn · Night", reference:"gilded-ceremony", setting:"lawn", lighting:"night", theme:"marigold", style:"theme", views:full },
  ]],
  ["Other approved mandaps",[
    { id:"own-royal", label:"Royal Marigold · Open ground", reference:"manual", setting:"open", lighting:"day", theme:"marigold", style:"theme", views:full },
    { id:"own-ivory", label:"Ivory Garden · Garden lawn", reference:"manual", setting:"lawn", lighting:"day", theme:"ivory", style:"theme", views:full },
    { id:"temple-pavilion", label:"Stepped temple pavilion", reference:"evening-lawn", setting:"open", lighting:"day", theme:"marigold", style:"temple-pavilion", views:full },
    { id:"gold-dome", label:"Open brass dome", reference:"evening-lawn", setting:"open", lighting:"day", theme:"marigold", style:"gold-dome", views:full },
    { id:"garden-canopy", label:"Draped garden canopy", reference:"evening-lawn", setting:"lawn", lighting:"day", theme:"ivory", style:"garden-canopy", views:full },
  ]],
];

export const mandapPreview = (id: string) => mandapPreviews.flatMap(([,list])=>list).find(p=>p.id===id);
export const primaryMandap = (venue: VenueData) =>
  venue.objects.find(o=>o.id==="S1"&&o.type==="stage"&&!/\b(?:DJ|VJ|sangeet)\b/i.test(o.label??""));

export function isApprovedCameraLayout(venue: VenueData) {
  const stage=primaryMandap(venue);
  return venue.width===45&&venue.depth===34&&venue.objects.filter(o=>o.type==="table").length===42&&
    stage?.x===19&&stage.y===2.5&&stage.w===8&&stage.d===4&&(stage.rotation??0)===0&&
    venue.objects.some(o=>o.id==="G1"&&o.type==="gate"&&o.x===19&&o.y===32.5);
}

export function mandapWalk(venue: VenueData, angle: Angle, spawn: Walk): Walk {
  const clamp=(x:number,z:number)=>({
    x:Math.min(venue.width-.15,Math.max(.15,x)),z:Math.min(venue.depth-.15,Math.max(.15,z)),
  });
  if(isApprovedCameraLayout(venue)){
    // Replay the original 69db camera only on its matching geometry.
    const opening:Move[]=[["w",38],["a",6],["q",3]];
    const front:Move[]=[["s",4],["drag",0,-10]];
    const poses:Record<Exclude<Angle,"opening">,Move[]>={
      wide:[["s",7],["drag",0,-13]],
      low:[["w",3],["a",5],["w",5],["e",2],["drag",11,19],["a",2],["e",1],["drag",0,16]],
      "floral-front":front,
      "floral-side":[...front,["w",3],["a",4],["e",1],["drag",5,7]],
    };
    const path:Move[]=angle==="opening"?opening:
      [...opening,["e",3],["d",6],["s",38],["q",1],["w",32],["drag",-19,14],...poses[angle]];
    let walk=spawn;
    for(const [kind,count,pitch] of path){
      if(kind==="drag"){
        walk={...walk,yaw:walk.yaw-count*.006,pitch:Math.max(-.8,Math.min(.8,walk.pitch-(pitch??0)*.006))};
        continue;
      }
      for(let i=0;i<count;i++){
        const forward=kind==="w"?1:kind==="s"?-1:0, right=kind==="d"?1:kind==="a"?-1:0;
        const sin=Math.sin(walk.yaw),cos=Math.cos(walk.yaw);
        walk={...walk,...clamp(walk.x+.62*(forward*sin-right*cos),walk.z+.62*(forward*cos+right*sin)),
          yaw:walk.yaw+(kind==="q"?.19:kind==="e"?-.19:0)};
      }
    }
    return walk;
  }
  const stage=primaryMandap(venue);
  if(!stage || angle==="opening")return spawn;
  // Other user layouts retain their exact stage and use a fitted guest-height camera.
  const turn=(stage.rotation??0)*Math.PI/180;
  const distance=Math.max(3.35,(stage.d??3)/2+(angle==="low"?2.7:angle==="floral-front"?4.8:6.2),
    (stage.w??6)*(angle==="low"?.48:.95));
  const side=angle==="low"?.42*distance:angle==="floral-side"?.69*distance:0;
  const reach=(sign:number)=>clamp(stage.x+side*Math.cos(turn)-sign*distance*Math.sin(turn),
    stage.y+side*Math.sin(turn)+sign*distance*Math.cos(turn));
  const front=reach(1),back=reach(-1);
  const separation=(p:{x:number;z:number})=>Math.hypot(p.x-stage.x,p.z-stage.y);
  const position=separation(front)<distance*.55&&separation(back)>separation(front)?back:front;
  return {...position,yaw:Math.atan2(stage.x-position.x,stage.y-position.z),pitch:angle==="low"?.07:0};
}
