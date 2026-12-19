export type VenueObjectType =
  | "table"
  | "stage"
  | "dance_floor"
  | "buffet"
  | "bar"
  | "gate"
  | "open_side"
  | "washroom"
  | "heater"
  | "speaker"
  | "parking"
  | "path";

export type TableShape = "round" | "rect" | "seat";
export type SeatPriority = "normal" | "special" | "vip";
export type WarmthOverride = "auto" | "warm" | "cold";
export type TableSource = "auto" | "manual";
export type BuffetServes = "veg" | "nonveg" | "both";
export type WallSide = "top" | "bottom" | "left" | "right";
export type AnchorFrom = "start" | "end";
export type TableZone = "front" | "lively" | "buffet" | "quiet" | "general";

export interface WallAnchor {
  wall: WallSide;
  from: AnchorFrom;
  /** Offset in metres from the chosen corner to the object's centre along the wall */
  offset: number;
}

export interface VenueObject {
  id: string;
  type: VenueObjectType;
  label?: string;
  /** Center X in metres */
  x: number;
  /** Center Y in metres */
  y: number;
  /** Rotation in degrees (0-360) */
  rotation: number;
  /** Explicit facing direction in degrees (0 = +Y / south, 90 = -X / west, 180 = -Y / north, 270 = +X / east) */
  facing?: number;
  /** Optional wall anchor for wall-mounted objects (gate, washroom, open_side, parking, or user-attached) */
  anchor?: WallAnchor;
  /** Radius in metres (for round table, heater, speaker) */
  r?: number;
  /** Width in metres (for rectangular objects) */
  w?: number;
  /** Depth/height in metres (for rectangular objects) */
  d?: number;
  /** Table-specific properties */
  shape?: TableShape;
  seats?: number;
  wheelchairSpots?: number;
  warmthOverride?: WarmthOverride;
  source?: TableSource;
  /** Semantic seating zone assigned by auto-layout (for solver / 3D view) */
  zone?: TableZone;
  pinned?: boolean;
  priority?: SeatPriority;
  /** Per-seat priority for 4-seat round/rect tables */
  seatPriorities?: SeatPriority[];
  /** Buffet properties */
  serves?: BuffetServes;
  /** Gate / open_side draught flag */
  draught?: boolean;
  /** Optional parent floor ID for the fixed booth in a DJ + Dance Floor placement. */
  djFloorId?: string;
  /** Path-specific properties for routed auto aisles */
  kind?: "aisle";
  auto?: boolean;
  points?: { x: number; y: number }[];
}

export interface VenueData {
  width: number;
  depth: number;
  objects: VenueObject[];
}

export interface PaletteItem {
  type: VenueObjectType;
  shape?: TableShape;
  name: string;
  description: string;
  group: "Seating" | "Event" | "Access" | "Climate and noise";
  defaultW?: number;
  defaultD?: number;
  defaultR?: number;
  defaultSeats?: number;
  defaultWheelchairSpots?: number;
  defaultDraught?: boolean;
  withDjBooth?: boolean;
  hidden?: boolean;
}
