import type { VenueData } from "../../../types/venue";

export type NativeRecipePart = Readonly<{
  shape: string; p: readonly [number,number,number]; s: readonly [number,number,number];
  color: string; yaw?: number; pitch?: number; roll?: number; glow?: boolean; texture?: string;
}>;
type JointCorner = {
  readonly key: number;
  readonly post: readonly [number,number,number];
};
export function referenceStageParts(
  width: number, depth: number, look: string, gardenDay?: boolean,
  revealGardenBacking?: boolean, sharedFinish?: unknown,
): NativeRecipePart[];
export function aasanOpenStadiumFromCorners<T extends JointCorner>(
  venue: VenueData, corners: readonly T[], read: (key:string)=>string|null,
): (T & {
  stadium:true; openStadium:true; lamp:true; on:boolean;
  p: readonly [number,number,number]; target: readonly [number,number,number];
  angle:number; distance:number; fieldPower:number;
})[];
