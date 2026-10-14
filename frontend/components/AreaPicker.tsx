"use client";

import dynamic from "next/dynamic";

/**
 * Map where the user picks an area
 */
const AreaPicker = dynamic(() => import("./AreaPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] w-full items-center justify-center rounded-lg bg-zinc-100">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
    </div>
  ),
});

export default AreaPicker;
