"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clamp, nearestWall, roomAt, snap, toMetres } from "@/web/lib/birthcert/plan";
import { ROOM_NAMES, type Floor, type RectM, type Room } from "@/web/lib/birthcert/types";
import type { Install } from "./useInstall";

// Floor-plan editing (prototype app.js planDown / planMove / planUp): draw, move and resize rooms,
// doors on walls, the stairs pin, device pins (via a sheet), undo (40 steps).

export type Tool = "room" | "door" | "device" | "stairs";

const rid = () => Math.random().toString(36).slice(2, 8);
const clone = (f: Floor[]) => JSON.parse(JSON.stringify(f)) as Floor[];

export function newFloor(name: string, level: number, base?: Floor, start?: "copy" | "blank" | "trace"): Floor {
  const f: Floor = { id: rid(), name, level, w: base?.w ?? 18, h: base?.h ?? 13.5, rooms: [], doors: [], pins: [] };
  if (base && start === "copy") {
    const rs = base.rooms;
    if (base.outline) f.outline = { ...base.outline };
    else if (rs.length) {
      const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
      f.outline = { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
    }
    if (base.stairs) f.stairs = { ...base.stairs };
  }
  return f;
}

interface Drag {
  mode: "draw" | "move" | "tl" | "br";
  start?: { x: number; y: number };
  roomId?: string;
  p0: { x: number; y: number };
  orig?: Room;
  before: string;
  changed: boolean;
  draft?: RectM;
}

export function usePlanEditor(inst: Install, onMessage: (m: string) => void) {
  const floors = inst.record!.floors;
  const [floorId, setFloorId] = useState<string | null>(floors[0]?.id ?? null);
  const [tool, setTool] = useState<Tool>("room");
  const [selRoom, setSelRoom] = useState<string | null>(null);
  const [draft, setDraft] = useState<RectM | null>(null);
  const [pinAt, setPinAt] = useState<{ x: number; y: number; before: string } | null>(null);
  const undo = useRef<string[]>([]);
  const drag = useRef<Drag | null>(null);
  const [, bump] = useState(0);

  // A first floor to draw on.
  useEffect(() => {
    if (!floors.length) {
      const f = newFloor("Ground", 0);
      inst.setFloors([f]);
      setFloorId(f.id);
    } else if (!floors.some((f) => f.id === floorId)) setFloorId(floors[0].id);
  }, [floors, floorId, inst]);

  const cur = floors.find((f) => f.id === floorId) ?? floors[0];
  const pushUndo = (before: string) => { undo.current.push(before); if (undo.current.length > 40) undo.current.shift(); bump((n) => n + 1); };
  const edit = useCallback((fn: (fs: Floor[], f: Floor) => void) => {
    const fs = clone(inst.record!.floors);
    const f = fs.find((q) => q.id === (floorId ?? fs[0]?.id));
    if (!f) return;
    fn(fs, f);
    inst.setFloors(fs);
  }, [inst, floorId]);

  const down = (svg: SVGSVGElement, e: React.PointerEvent) => {
    if (!cur) return;
    const p = toMetres(svg, e);
    const before = JSON.stringify(floors);
    const near = (x: number, y: number) => Math.hypot(p.x - x, p.y - y) < 0.8;
    if (tool === "room") {
      const sel = cur.rooms.find((r) => r.id === selRoom);
      let d: Drag;
      if (sel && near(sel.x, sel.y)) d = { mode: "tl", roomId: sel.id, orig: { ...sel }, p0: p, before, changed: false };
      else if (sel && near(sel.x + sel.w, sel.y + sel.h)) d = { mode: "br", roomId: sel.id, orig: { ...sel }, p0: p, before, changed: false };
      else {
        const hit = roomAt(cur, p.x, p.y);
        if (hit) { d = { mode: "move", roomId: hit.id, orig: { ...hit }, p0: p, before, changed: false }; setSelRoom(hit.id); }
        else d = { mode: "draw", start: { x: clamp(snap(p.x), 0, cur.w), y: clamp(snap(p.y), 0, cur.h) }, p0: p, before, changed: false };
      }
      drag.current = d;
      svg.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "door") {
      const i = cur.doors.findIndex((d) => Math.hypot(d.x - p.x, d.y - p.y) < 0.9);
      if (i >= 0) { pushUndo(before); edit((_, f) => { f.doors.splice(i, 1); }); return; }
      const w = nearestWall(cur, p.x, p.y);
      if (!w || w.d > 1) { onMessage("Tap closer to a wall."); return; }
      pushUndo(before);
      edit((_, f) => { f.doors.push({ x: w.x, y: w.y, vertical: w.vertical }); });
      return;
    }
    if (tool === "stairs") {
      pushUndo(before);
      edit((_, f) => { f.stairs = { x: clamp(snap(p.x - 1.1), 0, f.w - 2.2), y: clamp(snap(p.y - 1.2), 0, f.h - 2.4), w: 2.2, h: 2.4 }; });
      return;
    }
    setPinAt({ x: p.x, y: p.y, before });
  };

  const move = (svg: SVGSVGElement, e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !cur) return;
    const p = toMetres(svg, e);
    const sx = clamp(snap(p.x), 0, cur.w), sy = clamp(snap(p.y), 0, cur.h);
    if (d.mode === "draw" && d.start) {
      d.draft = { x: Math.min(d.start.x, sx), y: Math.min(d.start.y, sy), w: Math.abs(sx - d.start.x), h: Math.abs(sy - d.start.y) };
      setDraft(d.draft);
      return;
    }
    const o = d.orig!;
    edit((_, f) => {
      const r = f.rooms.find((q) => q.id === d.roomId);
      if (!r) return;
      if (d.mode === "move") {
        const dx = snap(p.x - d.p0.x), dy = snap(p.y - d.p0.y);
        r.x = clamp(o.x + dx, 0, f.w - r.w);
        r.y = clamp(o.y + dy, 0, f.h - r.h);
        d.changed = d.changed || dx !== 0 || dy !== 0;
      } else if (d.mode === "tl") {
        const x2 = o.x + o.w, y2 = o.y + o.h;
        r.x = Math.min(sx, x2 - 1); r.y = Math.min(sy, y2 - 1); r.w = x2 - r.x; r.h = y2 - r.y; d.changed = true;
      } else {
        r.w = Math.max(1, sx - o.x); r.h = Math.max(1, sy - o.y); d.changed = true;
      }
    });
  };

  const up = () => {
    const d = drag.current;
    drag.current = null;
    setDraft(null);
    if (!d) return;
    if (d.mode === "draw") {
      const r = d.draft;
      if (r && r.w >= 1 && r.h >= 1) {
        pushUndo(d.before);
        const used = new Set(floors.flatMap((g) => g.rooms.map((q) => q.name)));
        const room: Room = { id: rid(), name: ROOM_NAMES.find((n) => !used.has(n)) ?? `Room ${(cur?.rooms.length ?? 0) + 1}`, ...r };
        edit((_, f) => { f.rooms.push(room); });
        setSelRoom(room.id);
      } else setSelRoom(null);
      return;
    }
    if (d.changed) pushUndo(d.before);
  };

  const undoLast = () => {
    const prev = undo.current.pop();
    if (!prev) return;
    inst.setFloors(JSON.parse(prev));
    setSelRoom(null);
    bump((n) => n + 1);
  };

  const renameRoom = (name: string) => edit((_, f) => { const r = f.rooms.find((q) => q.id === selRoom); if (r) r.name = name.slice(0, 40); });
  const deleteRoom = () => { pushUndo(JSON.stringify(floors)); edit((_, f) => { f.rooms = f.rooms.filter((r) => r.id !== selRoom); }); setSelRoom(null); };

  /** Pins a device where the user tapped (moving it off any other floor) and names its room. */
  const pinDevice = async (deviceId: string) => {
    if (!pinAt || !cur) return;
    pushUndo(pinAt.before);
    const fs = clone(floors);
    fs.forEach((g) => { g.pins = g.pins.filter((q) => q.deviceId !== deviceId); });
    const f = fs.find((g) => g.id === cur.id)!;
    f.pins.push({ deviceId, x: Math.round(pinAt.x * 4) / 4, y: Math.round(pinAt.y * 4) / 4 });
    const room = roomAt(f, pinAt.x, pinAt.y)?.name;
    const devices = inst.record!.devices.map((d) => (d.id === deviceId && room ? { ...d, room } : d));
    setPinAt(null);
    await inst.patch({ floors: fs, devices }).catch(() => undefined);
  };

  const addFloor = async (name: string, where: "above" | "below" | "separate", start: "copy" | "blank" | "trace") => {
    const levels = floors.map((f) => f.level);
    const level = where === "above" ? Math.max(...levels) + 1 : where === "below" ? Math.min(...levels) - 1 : 10 + floors.length;
    pushUndo(JSON.stringify(floors));
    const f = newFloor(name, level, cur, start);
    const fs = [...clone(floors), f];
    const site = inst.record!.site;
    await inst.patch({ floors: fs, site: { ...site, floors: Math.max(site.floors, fs.length) } }).catch(() => undefined);
    setFloorId(f.id);
    setSelRoom(null);
    setTool(f.stairs ? "room" : "stairs");
    return f;
  };

  return {
    floors, cur, floorId, setFloorId: (id: string) => { setFloorId(id); setSelRoom(null); },
    tool, setTool: (t: Tool) => { setTool(t); if (t !== "room") setSelRoom(null); },
    selRoom, setSelRoom, draft, canUndo: undo.current.length > 0, undoLast,
    down, move, up, renameRoom, deleteRoom, pinAt, cancelPin: () => setPinAt(null), pinDevice, addFloor,
  };
}

export type PlanEditor = ReturnType<typeof usePlanEditor>;
