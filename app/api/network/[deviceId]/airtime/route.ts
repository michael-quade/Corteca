import { NextRequest, NextResponse } from 'next/server';
import { resolveUspEndpointId, uspPost, parseGetResp } from '@/web/lib/corteca/usp';
import { radiosFromDataElements } from '@/web/lib/wifiRadios';

// One quick read of every mesh AP's radio airtime from the gateway's EasyMesh Data Elements
// (busy, other networks, noise — instant and EWMA — plus operating classes for band / channel).
// The Home QoE score calls it a few times seconds apart and takes the median per radio
// (useAirtimeSamples), since a single reading jumps. Read-only.

export const maxDuration = 30;

const DE = 'Device.WiFi.DataElements.Network.Device.';
const R = `${DE}*.Radio.*.`;
const PATHS = [
  `${DE}*.ID`,
  ...['Utilization', 'X_ALU-COM_EWMA_Utilization', 'ReceiveOther', 'X_ALU-COM_EWMA_ReceiveOther', 'Noise', 'X_ALU-COM_EWMA_Noise']
    .map((p) => `${R}${p}`),
  `${R}CurrentOperatingClassProfile.*.Class`, `${R}CurrentOperatingClassProfile.*.Channel`,
];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ deviceId: string }> },
) {
  const token = req.cookies.get('corteca_token')?.value;
  if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const baseUrl = process.env.CORTECA_API_BASE_URL;
  if (!baseUrl) return NextResponse.json({ error: 'API not configured' }, { status: 503 });

  const { deviceId } = await params;
  const gatewayMac = decodeURIComponent(deviceId).toUpperCase().replace(/:/g, '-');
  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const endpointId = await resolveUspEndpointId(gatewayMac, baseUrl, authHeaders);
  const get = (paths: string[]) => uspPost(baseUrl, endpointId, gatewayMac, authHeaders, {
    header: { msgId: 'airtime', msgType: 'GET' },
    body: { request: { get: { param_paths: paths } } },
  });

  let result = await get(PATHS);
  let flat = result.ok ? parseGetResp((result.json as Record<string, unknown>)?.body) : {};
  // Gateways that reject search paths get the whole tree instead (as wifi-details does).
  if (!Object.keys(flat).some((k) => k.endsWith('.ID'))) {
    result = await get([DE]);
    flat = result.ok ? parseGetResp((result.json as Record<string, unknown>)?.body) : {};
  }
  if (!result.ok) {
    return NextResponse.json({ error: `Gateway Data Elements unavailable (HTTP ${result.status})` }, { status: 502 });
  }
  return NextResponse.json({ radios: radiosFromDataElements(flat), at: Date.now() });
}
