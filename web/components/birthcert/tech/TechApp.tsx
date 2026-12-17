"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BSheet } from "../modals/BSheet";
import { CheckupDoneScreen } from "./CheckupDoneScreen";
import { Frame } from "./Frame";
import { CoverageScreen } from "./CoverageScreen";
import { EquipmentScreen, BeaconScreen } from "./EquipmentScreens";
import { FloorsScreen } from "./FloorsScreen";
import { ManageSheet, type ManageAction } from "./ManageSheet";
import { PhoneScreen } from "./PhoneScreen";
import { PlacementScreen } from "./PlacementScreen";
import { SealedScreen } from "./SealedScreen";
import { SignOffScreen, type SealedInfo } from "./SignOffScreen";
import { SiteScreen } from "./SiteScreen";
import { BButton, BPage, Placeholder } from "./ui";
import { useInstall } from "./useInstall";
import { WalkScreen } from "./WalkScreen";

// The Birth Cert flow (option B, Nokia WiFi app style), phone-first. Steps live in the URL hash so
// the phone's back button works.
// Install:  site → equipment → one screen per Beacon → floors → phone → walk → coverage → sign-off.
// Check-up: placement → phone → walk → coverage → finish (report).

const HELP: Record<string, string> = {
  site: "Check the address against the house number. It ties the certificate to this home. Location from the phone is optional.",
  equipment: "Take the photos the list asks for. Show the equipment only: no people, documents or screens. Photos are shrunk on this phone before they're sent.",
  beacon: "Pick the room the Beacon is in. It names the Beacon on the coverage map and on the certificate.",
  floors: "Drag on the grid to draw a room. Tap a room to rename, move or resize it. Pin the gateway and each Beacon with the Device tool, and the stairs on every floor so the floors line up.",
  placement: "Check each device against the plan from the install. If it has moved, choose Moved and tap where it is now.",
  phone: "The gateway measures the walk test for one phone: this one. Pick it from the list of devices on the home WiFi.",
  walk: "Tap where you're standing, then Test this spot. Hold still for about 15 seconds. The gateway reports the signal and link rate it sees for this phone. Test every room where people use devices.",
  coverage: "Each room shows its weakest test point. A room passes when that point's link rate reaches the target.",
  signoff: "Hand the phone to the customer to read, tick and sign. Sealing stores the certificate for good.",
};

export function TechApp({ onExit, checkupId }: { onExit: () => void; checkupId?: string | null }) {
  const inst = useInstall();
  const [hash, setHash] = useState("");
  const [help, setHelp] = useState<string | null>(null);
  const [sealed, setSealed] = useState<SealedInfo | null>(null);
  const [finished, setFinished] = useState(false);
  const [manage, setManage] = useState<ManageAction | null>(null);

  useEffect(() => {
    const read = () => setHash(window.location.hash.replace(/^#\/?/, ""));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = useCallback((step: string) => { window.location.hash = `/${step}`; window.scrollTo(0, 0); }, []);
  const back = useCallback(() => window.history.back(), []);

  const rec = inst.record;
  const beacons = useMemo(() => rec?.devices.filter((d) => d.kind === "beacon") ?? [], [rec]);
  const checkup = inst.kind === "checkup";
  const step = hash || (checkup ? "placement" : "site");
  const [name, arg] = step.split(":");
  const afterBeacon = (i: number) => (beacons[i + 1] ? `beacon:${beacons[i + 1].id}` : "floors");

  if (sealed) return <Frame><SealedScreen sealed={sealed} onDone={onExit} /></Frame>;
  if (finished && rec) return <Frame><CheckupDoneScreen certId={rec.id} onDone={onExit} /></Frame>;
  if (inst.ended) return <Frame><Ended why={inst.ended.reason} message={inst.ended.message} onExit={onExit} /></Frame>;
  if (!rec || !inst.summary) {
    return <Frame><div className="flex h-full items-center justify-center bg-white"><span className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#005AFF]" /></div></Frame>;
  }
  const helpFor = () => setHelp(HELP[name] ?? HELP[checkup ? "placement" : "site"]);
  const common = { inst, onBack: back, onHelp: helpFor };
  const finish = async () => { try { await inst.call("POST", "/api/install/finish"); setFinished(true); } catch { /* shown */ } };

  let screen: React.ReactNode;
  if (checkup) {
    switch (name) {
      case "phone": screen = <PhoneScreen {...common} onNext={() => go("walk")} />; break;
      case "walk": screen = <WalkScreen {...common} onNext={() => go("coverage")} />; break;
      case "coverage": screen = <CoverageScreen {...common} onRetest={() => go("walk")} onNext={finish} nextLabel="Finish check-up" noteHint="It is kept with the check-up." />; break;
      default: screen = <PlacementScreen {...common} onBack={onExit} onNext={() => go("phone")} />;
    }
  } else {
    switch (name) {
      case "equipment": screen = <EquipmentScreen {...common} onNext={() => go(beacons[0] ? `beacon:${beacons[0].id}` : "floors")} />; break;
      case "beacon": {
        const i = beacons.findIndex((b) => b.id === arg);
        screen = i < 0 ? <FloorsScreen {...common} onNext={() => go("phone")} />
          : <BeaconScreen {...common} device={beacons[i]} index={i} count={beacons.length} onNext={() => go(afterBeacon(i))} />;
        break;
      }
      case "floors": screen = <FloorsScreen {...common} onNext={() => go("phone")} />; break;
      case "phone": screen = <PhoneScreen {...common} onNext={() => go("walk")} />; break;
      case "walk": screen = <WalkScreen {...common} onNext={() => go("coverage")} />; break;
      case "coverage": screen = <CoverageScreen {...common} onRetest={() => go("walk")} onNext={() => go("signoff")} />; break;
      case "signoff": screen = <SignOffScreen {...common} onPhotos={() => go("equipment")} onSealed={setSealed} />; break;
      default: screen = <SiteScreen {...common} onBack={onExit} onNext={() => go("equipment")} />;
    }
  }

  return (
    <Frame>
      {screen}
      {inst.error && (
        <div role="alert" className="absolute inset-x-4 bottom-24 z-30 flex items-start gap-3 rounded-xl bg-[#12141A] px-4 py-3 text-sm text-white shadow-lg">
          <span className="flex-1">{inst.error}</span>
          <button type="button" onClick={inst.clearError} className="font-semibold text-[#9DB9FF]">OK</button>
        </div>
      )}
      <BSheet open={!!help} onClose={() => setHelp(null)} title="Help">
        <p className="m-0 text-sm leading-relaxed text-[#3A404C]">{help}</p>
        <BButton onClick={() => setHelp(null)}>Close</BButton>
        <BButton variant="danger" onClick={() => { setHelp(null); setManage(checkup && checkupId ? { kind: "checkup", certId: rec.id, checkupId } : { kind: "install", certId: rec.id }); }}>
          {checkup ? "Discard this check-up…" : "Discard this install and start over…"}
        </BButton>
      </BSheet>
      <ManageSheet action={manage} onClose={() => setManage(null)} onDone={onExit} />
    </Frame>
  );
}

function Ended({ why, message, onExit }: { why: "taken" | "closed"; message: string; onExit: () => void }) {
  return (
    <BPage
      title={why === "taken" ? "Someone else has taken this over" : "This can't be changed any more"}
      sub={why === "taken" ? `${message} Your work so far is saved.` : message}
      foot={<BButton variant="primary" onClick={onExit}>Back to this home</BButton>}
    >
      <Placeholder kind={why === "taken" ? "Taken over" : "Closed"} />
    </BPage>
  );
}
