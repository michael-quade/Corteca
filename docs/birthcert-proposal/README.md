# Birth Cert proposal (design canvas copy)

A copy of the design canvas "Installation Birth Certificate proposal"
(claude.ai/artifact/NANrJs78yYCt1TTWN4M2pa), updated 2026-12-17 to match what shipped.

- `canvas.json`: the canvas index (artboard positions, titles, notes).
- `*.dc.html`: one artboard each. They need the canvas runtime (`support.js`), so they don't render
  on their own: read them as HTML source.
  - Proposal pages: `Main`, `Features`, `Access` (who can do what), `Architecture`,
    `Certificate`, `Checkup` (check-up report), `Export` (records, history, print),
    `Build` (status, measurements, open questions).
  - Phone screens, option A (field tool, not built): `T0`–`T9`.
  - Phone screens, option B (Nokia WiFi app style, built as `/install`): `B1`–`B11`.

The canvas is the source; refresh this copy when the canvas changes. Mockups use sample data.
The original gateway-app proposal is in `/home/mquade/BirthCert/docs/proposal/`.
