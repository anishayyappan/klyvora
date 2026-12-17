import React from "react";

export function KlyvoraLogo({
  size = "md",
  showTagline = false,
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}) {
  const iconSize = size === "sm" ? 26 : size === "lg" ? 38 : 32;
  const textClass =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Left vertical pillar + growth bars */}
        <path
          d="M5 7C5 5.34315 6.34315 4 8 4H13V19L5 25V7Z"
          fill="#00337C"
        />
        <rect x="5" y="30" width="3.5" height="6" rx="1.5" fill="#00337C" />
        <rect x="10" y="27" width="3.5" height="9" rx="1.5" fill="#00337C" />
        <rect x="15" y="23" width="3.5" height="13" rx="1.5" fill="#00337C" />
        {/* Upper gold wing */}
        <path
          d="M15 20L27 6H35L23 20H15Z"
          fill="#FFC400"
        />
        {/* Lower navy wing */}
        <path
          d="M15 20H23L35 36H26.5L15 20Z"
          fill="#00337C"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`${textClass} font-bold tracking-tight lowercase text-[#00337C]`}
        >
          kly<span className="text-[#00337C]">v</span>ora
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-slate-500 mt-0.5">
            Automate Engagement. Accelerate Growth.
          </span>
        )}
      </div>
    </div>
  );
}
