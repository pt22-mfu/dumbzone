"use client";

import React from "react";

export interface RetroWindowProps {
  title: string;
  headerRight?: React.ReactNode;
  statusBar?: React.ReactNode;
  hideDefaultMinimize?: boolean;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function RetroWindow({
  title,
  headerRight,
  statusBar,
  hideDefaultMinimize = false,
  children,
  className = "",
  bodyClassName = "",
}: RetroWindowProps) {
  return (
    <section
      style={{
        borderRadius: "var(--dz-radius-window)",
      }}
      className={[
        "dz-bevel-window flex flex-col border-2 border-[var(--dz-border)] bg-[var(--dz-bg-paper)] overflow-hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Classic 2000 OS Titlebar */}
      <header className="dz-titlebar-bevel shrink-0 flex items-center justify-between gap-2 border-b-2 border-[var(--dz-border)] bg-[var(--dz-bg-titlebar)] px-2.5 py-2 text-[var(--dz-text-on-dark)]">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {/* Decorative pixel window grip squares */}
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1 shrink-0"
          >
            <span className="h-3 w-3 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-warn)]" />
            <span className="h-3 w-3 border-2 border-[var(--dz-border)] bg-[var(--dz-accent-play)]" />
          </span>
          <h2 className="font-mono-ui font-bold dz-text-shadow truncate text-[13px] sm:text-sm tracking-wide">
            {title}
          </h2>
          {/* Classic retro OS horizontal titlebar lines */}
          <span
            aria-hidden="true"
            className="hidden sm:flex flex-1 flex-col gap-[3px] px-2 opacity-35"
          >
            <span className="h-[2px] w-full bg-[var(--dz-text-on-dark)]" />
            <span className="h-[2px] w-full bg-[var(--dz-text-on-dark)]" />
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {headerRight}
          {!hideDefaultMinimize && (
            <span
              aria-hidden="true"
              className="hidden sm:inline-flex h-6 w-6 items-center justify-center border-2 border-[var(--dz-border)] bg-[var(--dz-bg-desk)] text-[var(--dz-text-main)] font-mono-ui font-bold text-[13px] leading-none dz-bevel-panel"
            >
              _
            </span>
          )}
        </div>
      </header>

      <div className={["p-2.5 sm:p-4", bodyClassName].filter(Boolean).join(" ")}>
        {children}
      </div>

      {statusBar && (
        <footer className="dz-bevel-panel shrink-0 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--dz-border)] bg-[var(--dz-bg-panel-inset)] px-3 py-1.5 font-mono-ui font-bold text-[13px] text-[var(--dz-text-main)]">
          {statusBar}
        </footer>
      )}
    </section>
  );
}
