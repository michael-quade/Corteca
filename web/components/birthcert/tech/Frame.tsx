"use client";

import type { ReactNode } from "react";

/** Phone-sized column: full screen on a phone, a centred phone frame on a desktop. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-0 flex justify-center bg-[#E9EDF1]">
      <div className="relative h-[100dvh] w-full max-w-[430px] overflow-hidden bg-white sm:my-4 sm:h-[calc(100dvh-2rem)] sm:rounded-[28px] sm:shadow-[0_10px_40px_rgba(0,17,53,0.25),0_0_0_10px_#12141A]">
        {children}
      </div>
    </div>
  );
}
