"use client";

import React from "react";
import { audioManager } from "@/lib/audio/audioManager";

export type ChunkyButtonVariant =
  | "default"
  | "primary"
  | "ok"
  | "warn"
  | "danger"
  | "lcd";

export type ChunkyButtonSize = "sm" | "md" | "lg" | "icon";

export interface ChunkyButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ChunkyButtonVariant;
  size?: ChunkyButtonSize;
  active?: boolean;
  silent?: boolean;
}

const VARIANT_CLASSES: Record<ChunkyButtonVariant, string> = {
  default:
    "bg-[var(--dz-bg-paper)] text-[var(--dz-text-main)] hover:bg-[var(--dz-bg-paper-hover)]",
  primary:
    "bg-[var(--dz-accent-play)] text-[var(--dz-text-on-dark)] dz-text-shadow hover:brightness-105",
  ok: "bg-[var(--dz-accent-ok)] text-[var(--dz-text-on-dark)] dz-text-shadow hover:brightness-105",
  warn: "bg-[var(--dz-accent-warn)] text-[var(--dz-text-main)] hover:brightness-105",
  danger:
    "bg-[var(--dz-accent-danger)] text-[var(--dz-text-on-dark)] dz-text-shadow hover:brightness-105",
  lcd: "bg-[var(--dz-bg-lcd)] text-[var(--dz-text-main)] hover:brightness-95",
};

const SIZE_CLASSES: Record<ChunkyButtonSize, string> = {
  sm: "px-2.5 py-1.5 text-[13px] min-h-[34px]",
  md: "px-4 py-2 text-sm min-h-[40px]",
  lg: "px-5 py-2.5 text-base min-h-[46px]",
  icon: "p-1.5 min-w-[38px] min-h-[38px]",
};

export function ChunkyButton({
  variant = "default",
  size = "md",
  active = false,
  silent = false,
  className = "",
  onClick,
  disabled,
  type = "button",
  children,
  ...rest
}: ChunkyButtonProps) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !silent) {
      audioManager.playClick();
    }
    onClick?.(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      aria-pressed={active || undefined}
      style={{
        borderRadius: "var(--dz-radius-btn)",
      }}
      className={[
        "font-mono-ui font-bold inline-flex items-center justify-center gap-1.5 border-2 border-[var(--dz-border)] leading-none select-none transition-transform duration-75 cursor-pointer",
        active
          ? "dz-btn-pressed outline-2 outline-solid outline-[var(--dz-border)] outline-offset-1"
          : "dz-bevel-button active:translate-x-[2px] active:translate-y-[2px] active:shadow-[var(--dz-shadow-inset-pressed)]",
        "disabled:opacity-45 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
