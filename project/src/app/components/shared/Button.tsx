"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Tone } from "@/lib/types";

type Variant = "primary" | "soft" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  tone?: Tone;
  fullWidth?: boolean;
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  tone,
  fullWidth,
  className = "",
  ...rest
}: Props) {
  const classes = [
    "btn",
    `btn-${variant}`,
    `btn-${size}`,
    tone ? `btn-tone-${tone}` : "",
    fullWidth ? "btn-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  );
}