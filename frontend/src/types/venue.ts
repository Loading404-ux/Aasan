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
  pinned?: boolean;
  priority?: SeatPriority;
  /** Per-seat priority for 4-seat round/rect tables */
  seatPriorities?: SeatPriority[];
  /** Buffet properties */
  serves?: BuffetServes;
  /** Gate / open_side draught flag */
  draught?: boolean;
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
  hidden?: boolean;
}
