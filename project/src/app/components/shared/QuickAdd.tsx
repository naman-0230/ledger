"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ParsedQuickAdd } from "@/lib/types";
import { parseQuickAdd, quickAddPreview } from "@/lib/quickadd-parser";
import { sectionConfigs } from "@/lib/sections";

type Props = {
  onSubmit: (parsed: ParsedQuickAdd) => Promise<void>;
  autoFocus?: boolean;
};

// Smart quick-add bar: parses !pin @section #date $amount from the text
export default function QuickAdd({ onSubmit, autoFocus }: Props) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseQuickAdd(text), [text]);
  const preview = text.trim() ? quickAddPreview(parsed) : "";

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  async function handle(event?: React.FormEvent) {
    event?.preventDefault();
    if (parsed.needsMoreInfo || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(parsed);
      setText("");
    } finally {
      setSubmitting(false);
    }
  }

  const config = sectionConfigs[parsed.section];

  return (
    <form className={`quickadd tone-${config.tone}-border`} onSubmit={handle}>
      <div className="quickadd-icon">
        <Sparkles size={15} />
      </div>
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='Quick add — try "buy milk #tomorrow @plan" or "coffee $4 @finance"'
        aria-label="Quick add"
        disabled={submitting}
      />
      {preview && (
        <span className={`quickadd-preview tone-${config.tone}-fg`}>
          → {preview}
        </span>
      )}
      <button
        type="submit"
        className={`quickadd-submit tone-${config.tone}-bg`}
        disabled={parsed.needsMoreInfo || submitting}
        aria-label="Add"
      >
        <ArrowRight size={15} />
      </button>
    </form>
  );
}