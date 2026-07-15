"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect } from "react";

export type ToastKind = "success" | "info" | "error";

type Props = {
  message: string;
  kind?: ToastKind;
  onDismiss: () => void;
  duration?: number;
};

export default function Toast({ message, kind = "success", onDismiss, duration = 3200 }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(t);
  }, [onDismiss, duration]);

  const Icon = kind === "success" ? CheckCircle2 : kind === "error" ? AlertCircle : Info;

  return (
    <div className={`toast toast-${kind}`} role="status">
      <Icon size={16} />
      <span>{message}</span>
      <button onClick={onDismiss} aria-label="Dismiss">
        <X size={13} />
      </button>
    </div>
  );
}