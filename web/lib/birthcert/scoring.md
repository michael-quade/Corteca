# How an installation certificate scores a room

The Installation certificate (BirthCert) can't run a real Wi-Fi speed test from the cloud: a download
from the dashboard would measure the broadband line, not the Wi-Fi. A room is therefore scored on
what the **gateway** reports for the technician's phone while it stands in that room.

## What the gateway reports (checked on demo2, 2026-12-16)

The phone is a station in the gateway's Wi-Fi Data Elements:
`Device.WiFi.DataElements.Network.Device.{i}.Radio.{j}.BSS.{k}.STA.{l}.`

| Value | Unit | Checked on 60-98-49-FF-A4-A0 (Beacon 19.1 gateway, 3 Beacons) |
|---|---|---|
| `SignalStrength` | RCPI, dBm = value / 2 − 110 | Raw 102–128 → −59 to −46 dBm, as Corteca's client list shows them |
| `X_ALU-COM_EWMA_SignalStrength` | RCPI, smoothed | Moves 2–5 dB a minute where the instant value moves up to 7 dB |
| `LastDataDownlinkRate` | kbps | Rate of the last data frame sent to the station |
| `EstMACDataRateDownlink` | Mbps | **Always `LastDataDownlinkRate` / 1000**, rounded. It is not an independent estimate of achievable throughput |
| `TimeStamp` | local time with offset (`…-05:00`) | Refreshed about **every 5 s** |

So both rate figures are the **link (PHY) rate of the last frame**:

- an **idle phone reads ~1 Mbps** (it was sending nothing);
- a busy station's rate varies by ~25% within a minute with nothing moving.

Other paths, for the record:
- `MultiAPDevice.Backhaul.*` works.
- `X_ALU-COM_BackhaulQuality` is not in this firmware's schema (error 7026), so Corteca's `backhaulQuality` from MCP is used instead.
- Still unchecked:
  - `Device.Optical.Interface.{i}.OpticalSignalLevel` (thousandths of a dBm) needs an ONT gateway;
  - MLO `AffiliatedSTA.*` needs a Wi-Fi 7 multi-link phone.

## How a test point is taken

1. **Keep the link busy.** While the point runs, the phone downloads paced filler from `/api/install/traffic` (about 2 Mbps, not timed), so the radio runs at its working rate instead of idling at 1 Mbps.
2. **Collect fresh samples.** The server reads the phone's station every 2.5 s (`SAMPLE_EVERY_MS`) and keeps only readings with a **new gateway `TimeStamp`**. The first fresh reading is dropped, because it may describe the moment before the traffic started.
3. **Finish the point.** The point is done after **3 distinct refreshes** (`SAMPLES_WANTED`), or fails after 30 s.
4. **Roaming check.** If the phone changes AP or band in the middle, the point starts again.
5. **What is stored:**
   - **Link rate:** median of the samples' `EstMACDataRateDownlink`.
   - **Signal:** median of the smoothed signal (the instant signal where there's no average).
   - **Band, channel, AP:** taken from the samples.
   - **Raw samples:** kept with their gateway timestamps. Each sample is HMAC-signed by the server, so the phone can't send made-up figures.

## How a room passes

- **Each room scores as its worst test point** (as in the prototype's `Summarize()`), and passes when that point's link rate reaches the target.
- **Default target: 600 Mbps link rate.** It stands in for the original 250 Mbps throughput target, because real throughput is usually around 40–65% of link rate. The technician can change the target per job; the certificate prints the target used.
- The certificate says **"link rate"**, never "speed" or "throughput", and explains the difference to the homeowner.

## Known limits

- A link rate is what the radio negotiated, not what an app gets. Busy airtime or interference can make real throughput much lower at the same link rate.
- 2 Mbps of filler may not always push the link to its top rate. Check this with a real phone walked through a home before rollout.
- Phase 1 reads USP gateways only. Homes managed by the legacy Home Agent are refused when the certificate is created.
