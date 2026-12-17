// Installation certificate ("BirthCert"): the record a technician builds on install day and seals
// with the customer. Shared by client and server. Plans are in metres (see plan.ts).
// Ported from the gateway prototype (/home/mquade/BirthCert, internal/app/model.go).

export type Dwelling = "House" | "Apartment" | "Townhouse";
export type Compass = "N" | "E" | "S" | "W";

export interface Site {
  address: string;
  unit: string;
  dwelling: Dwelling;
  floors: number;
  doorFaces: Compass | "";
  gps?: { lat: number; lon: number; accuracy: number };
}

export type DeviceKind = "gateway" | "beacon" | "line" | "other";

export interface DeviceRec {
  /** AP MAC (AA-BB-CC-DD-EE-FF) for gateway / Beacons, a short id for the line and manual items. */
  id: string;
  kind: DeviceKind;
  /** The home's nickname for it ("Living Room"), else the formal model name, MAC suffix only to tell identical models apart ("Beacon 19.1 · A5-70"). */
  label: string;
  /** User-given name from the gateway's device map, when it has one (label then shows it; model stays the model). */
  nickname?: string;
  model: string;
  serial: string;
  firmware?: string;
  online?: boolean;
  /** Room it sits in (from its pin on the plan, or picked). */
  room: string;
  manual?: boolean;
  backhaul?: { type: "Wi-Fi" | "Ethernet" | "None"; signalDbm?: number; linkMbps?: number; band?: string };
}

/** Fiber line level at install (ONT gateways only). */
export interface LineRec { type: "fiber"; rxPowerDbm: number }

export interface Photo {
  id: string;
  /** Device id, or a floor id for a traced plan photo. */
  deviceId: string;
  shot: string;
  sha256: string;
  bytes: number;
  takenAt: string;
}

export interface RectM { x: number; y: number; w: number; h: number }
export interface Room extends RectM { id: string; name: string }
export interface Door { x: number; y: number; vertical: boolean }
export interface Pin { deviceId: string; x: number; y: number }

export interface Floor {
  id: string;
  name: string;
  /** 0 ground, +1 above, −1 below, 10+ separate building. */
  level: number;
  w: number;
  h: number;
  outline?: RectM;
  rooms: Room[];
  doors: Door[];
  stairs?: RectM;
  pins: Pin[];
  tracePhotoId?: string;
}

/** One gateway reading of the walk-test phone (signed by the server so it can't be made up). */
export interface PhoneSample {
  /** The gateway's own collection time for these figures (Data Elements STA TimeStamp). */
  ts: string;
  readAt: string;
  apMac: string;
  bssid: string;
  band: string;
  channel?: number;
  /** RCPI → dBm (value/2 − 110). */
  signalDbm: number;
  ewmaSignalDbm?: number;
  /** EstMACDataRateDownlink, Mbps. On the firmware checked this is LastDataDownlinkRate / 1000. */
  estMbps: number;
  /** LastDataDownlinkRate, kbps → Mbps. */
  lastDlMbps: number;
  mlo?: boolean;
}

export interface TestPoint {
  id: string;
  floorId: string;
  n: number;
  x: number;
  y: number;
  room: string;
  /** Median of the samples' smoothed signal (instant signal when the gateway has no average). */
  signalDbm: number;
  /** Median link rate (EstMACDataRateDownlink) — what a room is scored on. See scoring.md. */
  linkMbps: number;
  band: string;
  channel?: number;
  apMac: string;
  apLabel: string;
  at: string;
  samples: PhoneSample[];
}

export interface SignOff {
  acks: boolean[];
  photosConsent: boolean;
  customerName: string;
  signedAt: string;
  durationMin: number;
}

export interface BirthRecord {
  id: string;
  networkId: string;
  workOrder: string;
  revision: number;
  status: "draft" | "sealed";
  createdAt: string;
  startedAt?: string;
  sealedAt?: string;
  technicianId: string;
  site: Site;
  line?: LineRec;
  gateway?: { model: string; serial: string; firmware: string };
  devices: DeviceRec[];
  photos: Photo[];
  floors: Floor[];
  targetMbps: number;
  /** MAC of the walk-test phone the technician picked. */
  phoneMac?: string;
  points: TestPoint[];
  note: string;
  signOff?: SignOff;
  /** Only on the view of a check-up (work.ts): placement state and the sealed floors to compare. */
  checkup?: { placement: Record<string, "same" | "moved">; installFloors: Floor[] };
}

/**
 * Default pass mark, as a **link rate**. The gateway gives no throughput, only the rate of the
 * last data frame (≈ PHY rate); real throughput is roughly 50–65 % of it, so 600 Mbps of link rate
 * stands for about 250 Mbps of real speed. Changeable per job. See web/lib/birthcert/scoring.md.
 */
export const DEFAULT_TARGET_MBPS = 600;

/** Guided photos per device kind (model.go shotLists). */
export const SHOTS: Record<DeviceKind, string[]> = {
  gateway: ["placement", "label", "cable"],
  beacon: ["placement", "power"],
  line: ["wallplate", "cablepath"],
  other: ["placement"],
};

export const SHOT_NAME: Record<string, string> = {
  placement: "Placement", label: "Label", cable: "Cable entry", power: "Power",
  wallplate: "Wall plate", cablepath: "Cable path", trace: "Traced plan",
};

export const ROOM_NAMES = ["Living", "Kitchen", "Bedroom 1", "Bedroom 2", "Bath", "Office", "Hall", "Dining", "Main bedroom", "Garage"];

/**
 * What the customer confirms at sign-off. The first two are required. Without the third, photos
 * are removed before sealing. Wording says the operator keeps the record (decided 2026-12-16).
 */
export const SIGNOFF_ACKS = [
  "The technician showed me the coverage map for every floor.",
  "I understand my provider keeps this certificate. I can ask my provider for a copy.",
  "Equipment photos may be kept with the certificate. I can ask my provider to delete them.",
];

/**
 * A check-up in progress: the sealed floor plans with the device pins as found today (moved ones
 * dragged), a fresh walk test, today's equipment. Stored on BirthCertCheckup.draft; never sealed.
 */
export interface CheckupRecord {
  id: string;
  certId: string;
  networkId: string;
  /** Sealed revision it compares against. */
  revision: number;
  by: string;
  startedAt: string;
  targetMbps: number;
  /** Copy of the sealed floors; only pin positions change (placement step). */
  floors: Floor[];
  /** The sealed floors as installed, to show where each device was. */
  installFloors: Floor[];
  site: Site;
  /** Pins the user has looked at: "same" (still there) or "moved" (dragged to where it is now). */
  placement: Record<string, "same" | "moved">;
  /** Installed devices (labels, rooms) with today's online state / backhaul. */
  devices: DeviceRec[];
  line?: LineRec | null;
  phoneMac?: string;
  points: TestPoint[];
  note: string;
}

export function newRecord(init: { id: string; networkId: string; workOrder: string; technicianId: string; targetMbps?: number }): BirthRecord {
  return {
    ...init,
    revision: 1,
    status: "draft",
    createdAt: new Date().toISOString(),
    site: { address: "", unit: "", dwelling: "House", floors: 1, doorFaces: "" },
    devices: [],
    photos: [],
    floors: [],
    targetMbps: init.targetMbps ?? DEFAULT_TARGET_MBPS,
    points: [],
    note: "",
  };
}
