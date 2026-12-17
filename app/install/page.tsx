import type { Metadata } from "next";
import { BirthCertGate } from "@/web/components/birthcert/tech/BirthCertGate";

export const metadata: Metadata = { title: "Birth Cert", robots: { index: false, follow: false } };

// Birth Cert: create a home's installation certificate or run a check-up (signed-in users).
export default function InstallPage() {
  return <BirthCertGate />;
}
