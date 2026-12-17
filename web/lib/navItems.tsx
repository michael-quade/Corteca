import { isPhonePage } from "./phoneAccess";

// Canonical list of every top-level page — the single source of truth
// consumed by the dashboard grid, the full nav menu, and the command palette.

function DeviceSearchIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
      <rect x="8" y="9" width="6" height="4" rx="1" />
      <path d="M8 13v2M16 13v2" />
    </svg>
  );
}

function NetworkVisualizerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="5" rx="1" />
      <rect x="1" y="15" width="6" height="5" rx="1" />
      <rect x="17" y="15" width="6" height="5" rx="1" />
      <path d="M12 7v4M4 15V9a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6" />
    </svg>
  );
}

function McpNetworkVisualizerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="5" rx="1" />
      <rect x="1" y="15" width="6" height="5" rx="1" />
      <rect x="17" y="15" width="6" height="5" rx="1" />
      <path d="M12 7v4M4 15V9a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6" />
      <path d="M12 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function NetworkMapIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="6"  cy="8"  r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18" cy="15" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PerformanceReportsIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" />
      <path d="M7 16l4-4 4 4 4-7" />
    </svg>
  );
}

function DataModelIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6h16M4 10h16M4 14h10M4 18h6" />
      <circle cx="19" cy="16" r="3" />
      <path d="m21.5 18.5-1.5-1.5" />
    </svg>
  );
}

function SwOverviewIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="4" height="4" rx="0.5" />
      <rect x="10" y="3" width="4" height="4" rx="0.5" />
      <rect x="17" y="3" width="4" height="4" rx="0.5" />
      <rect x="3" y="10" width="4" height="4" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="10" y="10" width="4" height="4" rx="0.5" />
      <rect x="17" y="10" width="4" height="4" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="3" y="17" width="4" height="4" rx="0.5" />
      <rect x="10" y="17" width="4" height="4" rx="0.5" fill="currentColor" stroke="none" />
      <rect x="17" y="17" width="4" height="4" rx="0.5" />
    </svg>
  );
}

function FleetMetricsIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 16v-3M11 16V8M15 16v-5M19 16V6" />
    </svg>
  );
}

function AlarmsIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function RebootReportIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </svg>
  );
}

function ApiUsageIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}

function CertificateIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" />
      <path d="M14 3v5h5M8.5 13h7M8.5 17h4" />
    </svg>
  );
}

export interface NavItem {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  /** Offered on one kind of device only: Birth Cert on phones (computers start it from the MCP
   *  visualizer), the certificate list on computers (phones reach it from Birth Cert). */
  device?: "phone" | "desktop";
}

/** The pages to offer in the menu, on the dashboard and in ⌘K (phones: see phoneAccess.ts). */
export function visibleNavItems(phone: boolean): NavItem[] {
  return phone
    ? NAV_ITEMS.filter((i) => isPhonePage(i.href) && i.device !== "desktop")
    : NAV_ITEMS.filter((i) => i.device !== "phone");
}

/** Every top-level page in the app, in a sensible browsing order. */
export const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    description: "Landing page with every Corteca dashboard.",
    icon: <DashboardIcon />,
    href: "/dashboard",
  },
  {
    title: "Device Search",
    description: "Search for a subscriber and view all devices connected to their home WiFi network.",
    icon: <DeviceSearchIcon />,
    href: "/devices",
  },
  {
    title: "Performance Reports",
    description: "Tenant-wide analytics reports: reboots, congestion, noise, coverage, cloud disconnections, and more.",
    icon: <PerformanceReportsIcon />,
    href: "/reports",
  },
  {
    title: "Home Network Visualizer",
    description: "Graphically view the access points and topology of a subscriber's home WiFi mesh network.",
    icon: <NetworkVisualizerIcon />,
    href: "/network-visualizer",
  },
  {
    title: "Home Network Visualizer (MCP)",
    description: "Subscriber home network topology, access points, and clients fetched live through the Corteca AI MCP server.",
    icon: <McpNetworkVisualizerIcon />,
    href: "/mcp-network-visualizer",
  },
  {
    title: "Network Map",
    description: "Global map of every managed WiFi network — online and offline — plotted by geographic location.",
    icon: <NetworkMapIcon />,
    href: "/network-map",
  },
  {
    title: "Device Data Model Browser",
    description: "Explore and configure the complete USP TR-369 data model for any managed device.",
    icon: <DataModelIcon />,
    href: "/device-browser",
  },
  {
    title: "Beacon SW Overview",
    description: "Visual matrix of active Beacon software releases across the fleet — online/offline breakdown by model.",
    icon: <SwOverviewIcon />,
    href: "/sw-overview",
  },
  {
    title: "Fleet Metrics",
    description: "Fleet-wide health: WiFi points online / offline, reboots, cloud disconnections, coverage, noise and congestion across every network.",
    icon: <FleetMetricsIcon />,
    href: "/fleet-metrics",
  },
  {
    title: "Installation certificates",
    description: "Birth Cert records of each install (photos, floor plans, room-by-room WiFi walk test, customer signature) and their check-ups.",
    icon: <CertificateIcon />,
    href: "/certificates",
    device: "desktop",
  },
  {
    title: "Birth Cert",
    description: "Create a home's installation certificate, or run a check-up of device placement and coverage against it.",
    icon: <CertificateIcon />,
    href: "/install",
    device: "phone",
  },
  {
    title: "Network Alarms",
    description: "Query open alarms across all managed networks by severity and time range via the ouife fault manager.",
    icon: <AlarmsIcon />,
    href: "/alarms",
  },
  {
    title: "Reboot Report",
    description: "Dedicated view of the latest fleet reboot report.",
    icon: <RebootReportIcon />,
    href: "/reboot-report",
  },
  {
    title: "API Usage",
    description: "Live stats on Corteca API calls, bytes, and rate limit hits for the current session.",
    icon: <ApiUsageIcon />,
    href: "/api-usage",
  },
];

/** Wide tiles on the dashboard landing page, in display order. */
export const DASHBOARD_CARD_HREFS = [
  "/fleet-metrics",
  "/network-map",
  "/device-browser",
  "/sw-overview",
];

/** Tall feature tile on the dashboard landing page. */
export const DASHBOARD_FEATURED_HREF = "/mcp-network-visualizer";
