import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect } from "react";

export default function Toast({ message, kind = "success", onDismiss, duration = 3200 }) {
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