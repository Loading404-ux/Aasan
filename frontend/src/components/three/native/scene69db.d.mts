import type { ReactElement } from "react";
import type { VenueData, VenueObject } from "../../../types/venue";
export type Appearance = "marigold" | "floral" | "ivory" | "sangeet";
export type NativeSceneProps = {
 venue: VenueData; themeId: Appearance; stageLook: string; stageLooks: Record<string,string>;
 buffet: "classic" | "minimal"; mode: "orbit"|"top"|"walk"|"chair";
 walk: {x:number;z:number;yaw:number;pitch:number}; selected?: string; chair?: VenueObject;
 seat?: {tableId:string;index:number}; heatColors: Record<string,string>;
 overrides: Record<string,Appearance>; diningStyleByTable: Record<string,{table?:Appearance;chair?:Appearance}>;
 centerpieces: Record<string,"flowers"|"water"|"study-rose"|"study-tulip"|"study-marigold">; flowerStudyFocus?: boolean; pick: (id:string)=>void;
 pickSeat: (seat:{tableId:string;index:number})=>void; inspect: (id:string)=>void;
 setting:"hall"|"lawn"|"open"; surface:"carpet"|"grass"|"wood"|"stone";
 reference:"gilded-ceremony"|"evening-lawn"|"manual"; lighting:"day"|"night";
 showPathwayArches:boolean; eveningStageRole:"ceremony"|"reception"|null;
};
export function Scene_Scene(props:NativeSceneProps):ReactElement;
