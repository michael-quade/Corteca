import type { Metadata, Viewport } from "next";
import { APP_SHORT_NAME, APP_THEME } from "@/web/lib/appIdentity";
import { Inter } from "next/font/google";
import { Providers } from "@/web/components/Providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Corteca",
  description: "Corteca Home Controller management",
  // Home-screen app (manifest: app/manifest.ts). iPhones read these instead of the manifest.
  appleWebApp: { capable: true, title: APP_SHORT_NAME, statusBarStyle: "default" },
  // Browser tab: the dashboard's own icon (tab-icon.svg). The home-screen app keeps the Birth Cert
  // icon (apple-touch-icon here, the manifest's icons on Android) — don't list those under `icon`.
  icons: {
    icon: [
      { url: "/app-icons/tab-icon.svg", type: "image/svg+xml" },
      { url: "/app-icons/tab-32.png", sizes: "32x32", type: "image/png" },
      { url: "/app-icons/tab-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/app-icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = { themeColor: APP_THEME };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
