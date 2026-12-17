"use client";

import { useCallback, useEffect, useState } from "react";
import { Frame } from "./Frame";
import { HomePickerScreen } from "./HomePickerScreen";
import { HomeStatusScreen } from "./HomeStatusScreen";
import { setTarget } from "./installTarget";
import { TechApp } from "./TechApp";

// Birth Cert (/install), signed-in users only. The URL says where you are, so back / reload work:
//   /install                         pick a home (phone: from the home-screen app's Birth Cert)
//   /install?network=MAC             that home: create / continue / check-up / history
//   /install?network=MAC&cert=ID     the install flow     (&checkup=ID: the check-up flow)
// `embed=1`: inside the MCP visualizer's panel (no home picker; certificate pages open a new tab).

interface Where { network: string | null; cert: string | null; checkup: string | null; embed: boolean }

function read(): Where {
  const p = new URLSearchParams(window.location.search);
  return { network: p.get("network"), cert: p.get("cert"), checkup: p.get("checkup"), embed: p.get("embed") === "1" };
}

export function BirthCertApp() {
  const [where, setWhere] = useState<Where | null>(null);
  useEffect(() => {
    const sync = () => setWhere(read());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const go = useCallback((w: Partial<Where>, replace = false) => {
    const next = { ...read(), ...w };
    const p = new URLSearchParams();
    if (next.network) p.set("network", next.network);
    if (next.cert) p.set("cert", next.cert);
    if (next.checkup) p.set("checkup", next.checkup);
    if (next.embed) p.set("embed", "1");
    const url = `/install${p.size ? `?${p}` : ""}`;
    if (replace) window.history.replaceState(null, "", url); else window.history.pushState(null, "", url);
    setWhere(next);
  }, []);

  if (!where) return <Frame><span /></Frame>;
  if ((where.cert || where.checkup) && where.network) {
    setTarget(where.checkup ? "checkup" : "cert", (where.checkup ?? where.cert)!);
    return <TechApp key={where.checkup ?? where.cert} checkupId={where.checkup} onExit={() => go({ cert: null, checkup: null })} />;
  }
  if (where.network) {
    return (
      <Frame>
        <HomeStatusScreen
          key={where.network} network={where.network} external={where.embed}
          onBack={where.embed ? undefined : () => go({ network: null })}
          onOpen={(kind, id) => go(kind === "checkup" ? { checkup: id, cert: null } : { cert: id, checkup: null })}
        />
      </Frame>
    );
  }
  return <Frame><HomePickerScreen onPick={(network) => go({ network })} onBack={() => { window.location.href = "/dashboard"; }} /></Frame>;
}
