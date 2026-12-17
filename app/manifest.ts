import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT_NAME, APP_THEME } from "@/web/lib/appIdentity";

// Web app manifest (/manifest.webmanifest): lets technicians add the site to their home screen.
// It opens full screen at the dashboard, which on a phone offers only the MCP visualizer and
// Installation certificates (web/lib/phoneAccess.ts). Nothing works offline: no service worker.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: "Corteca network visualizer and WiFi installation certificates for field technicians.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f8fa",
    theme_color: APP_THEME,
    icons: [
      { src: "/app-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
