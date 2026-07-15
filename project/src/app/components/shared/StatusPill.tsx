import type { ReactNode } from "react";
import type { StatusTone } from "@/lib/types";

type Props = {
  children: ReactNode;
  tone?: StatusTone;
};

export default function StatusPill({ children, tone = "neutral" }: Props) {
  return <span className={`status-pill status-${tone}`}>{children}</span>;
}