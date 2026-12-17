"use client";

import React from "react";

function TapePiece({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={[
        "pointer-events-none absolute h-3.5 w-10 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)]",
        className,
      ].join(" ")}
    />
  );
}

export function LeftWallPosters() {
  return (
    <aside
      aria-hidden="true"
      className="hidden lg:flex w-44 shrink-0 flex-col items-center gap-7 pt-6 select-none"
    >
      {/* Space Cat 2000 Mini Poster */}
      <div
        style={{ boxShadow: "var(--dz-shadow-hard)" }}
        className="relative w-40 -rotate-3 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2.5"
      >
        <TapePiece className="-top-2 left-1/2 -translate-x-1/2 rotate-2" />
        <svg viewBox="0 0 140 170" className="w-full h-auto" fill="none">
          <rect
            x="4"
            y="4"
            width="132"
            height="162"
            fill="#C6CFA6"
            stroke="#1F1F1F"
            strokeWidth="3"
          />
          <rect
            x="12"
            y="12"
            width="116"
            height="22"
            fill="#F4C430"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          <text
            x="70"
            y="27"
            textAnchor="middle"
            fill="#1F1F1F"
            fontFamily="monospace"
            fontSize="11"
            fontWeight="700"
          >
            SPACE CAT 2000
          </text>
          {/* Ringed Planet */}
          <circle
            cx="50"
            cy="78"
            r="22"
            fill="#F26430"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          <ellipse
            cx="50"
            cy="78"
            rx="34"
            ry="8"
            transform="rotate(-18 50 78)"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          {/* Tiny UFO */}
          <path
            d="M84 56 A12 10 0 0 1 108 56 Z"
            fill="#FFFDF5"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <ellipse
            cx="96"
            cy="60"
            rx="20"
            ry="6"
            fill="#4B9CD3"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          {/* Star */}
          <polygon
            points="98,96 102,106 112,107 104,114 106,124 98,119 90,124 92,114 84,107 94,106"
            fill="#FFD12E"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <rect
            x="12"
            y="136"
            width="116"
            height="22"
            fill="#3B5B8A"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          <text
            x="70"
            y="151"
            textAnchor="middle"
            fill="#FFFDF5"
            fontFamily="monospace"
            fontSize="10"
            fontWeight="700"
          >
            IN CINEMAS!
          </text>
        </svg>
      </div>

      {/* DEC 2000 Tear-off Calendar Sticker */}
      <div
        style={{ boxShadow: "var(--dz-shadow-hard-sm)" }}
        className="relative w-32 rotate-3 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] overflow-hidden"
      >
        <div className="border-b-2 border-[var(--dz-border)] bg-[var(--dz-accent-danger)] py-1 text-center font-mono-ui font-bold text-[13px] text-[var(--dz-text-on-dark)] dz-text-shadow">
          DEC 2000
        </div>
        <div className="py-2 text-center">
          <div className="font-pixel text-2xl leading-none text-[var(--dz-text-main)]">
            17
          </div>
          <div className="font-hand text-sm text-[var(--dz-text-muted)]">
            No AI. Just vibes.
          </div>
        </div>
      </div>
    </aside>
  );
}

export function RightWallPosters() {
  return (
    <aside
      aria-hidden="true"
      className="hidden lg:flex w-44 shrink-0 flex-col items-center gap-7 pt-8 select-none"
    >
      {/* MIXTAPE '00 Cassette Poster */}
      <div
        style={{ boxShadow: "var(--dz-shadow-hard)" }}
        className="relative w-40 rotate-2 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] p-2.5"
      >
        <TapePiece className="-top-2 left-1/2 -translate-x-1/2 -rotate-3" />
        <svg viewBox="0 0 140 112" className="w-full h-auto" fill="none">
          <rect
            x="4"
            y="4"
            width="132"
            height="104"
            fill="#E8DFC8"
            stroke="#1F1F1F"
            strokeWidth="3"
          />
          <rect
            x="14"
            y="18"
            width="112"
            height="68"
            rx="6"
            fill="#FFFDF5"
            stroke="#1F1F1F"
            strokeWidth="2.5"
          />
          <rect
            x="22"
            y="25"
            width="96"
            height="22"
            fill="#F4C430"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <text
            x="70"
            y="40"
            textAnchor="middle"
            fill="#1F1F1F"
            fontFamily="monospace"
            fontSize="11"
            fontWeight="700"
          >
            MIXTAPE &apos;00
          </text>
          <circle
            cx="46"
            cy="63"
            r="9"
            fill="#3B5B8A"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <circle
            cx="94"
            cy="63"
            r="9"
            fill="#3B5B8A"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <rect
            x="57"
            y="58"
            width="26"
            height="10"
            fill="#DFD5BC"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
          <polygon
            points="30,86 110,86 102,75 38,75"
            fill="#DFD5BC"
            stroke="#1F1F1F"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* NO AI CLUB Bumper Sticker */}
      <div
        style={{ boxShadow: "var(--dz-shadow-hard-sm)" }}
        className="relative w-36 -rotate-3 border-2 border-[var(--dz-border)] bg-[var(--dz-bg-lcd)] px-2.5 py-2 text-center"
      >
        <TapePiece className="-top-2 right-2 rotate-6 w-8" />
        <div className="font-mono-ui font-bold text-[13px] leading-tight text-[var(--dz-text-main)]">
          ★ NO AI CLUB ★
        </div>
        <div className="font-hand text-sm text-[var(--dz-text-main)]">
          100% Human Hands
        </div>
      </div>
    </aside>
  );
}
