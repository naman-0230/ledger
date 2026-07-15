"use client";

import { AlertTriangle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { IMPORT_CONFIRM_WORD } from "@/lib/constants";
import Button from "./Button";

type Props = {
  fileName: string;
  itemCount: number;
  checkinCount: number;
  onConfirm: (mode: "replace" | "merge") => Promise<void>;
  onCancel: () => void;
};

export default function ImportConfirm({ fileName, itemCount, checkinCount, onConfirm, onCancel }: Props) {
  const [typed, setTyped] = useState("");
  const [mode, setMode] = useState<"replace" | "merge">("merge");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onEsc(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [onCancel]);

  const canConfirm = mode === "merge" || typed === IMPORT_CONFIRM_WORD;

  async function go() {
    if (!canConfirm || busy) return;
    setBusy(true);
    try {
      await onConfirm(mode);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="import-confirm">
        <div className="import-head">
          <div>
            <span className="import-icon">
              <AlertTriangle size={17} />
            </span>
            <div>
              <span className="eyebrow">Restore backup</span>
              <h2>Choose how to import</h2>
            </div>
          </div>
          <button className="icon-button" onClick={onCancel} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <p className="import-file">
          <strong>{fileName}</strong>
          <span>· {itemCount} items · {checkinCount} check-ins</span>
        </p>

        <div className="import-modes">
          <label className={`import-mode ${mode === "merge" ? "is-active" : ""}`}>
            <input
              type="radio"
              checked={mode === "merge"}
              onChange={() => setMode("merge")}
            />
            <div>
              <strong>Add alongside</strong>
              <small>Safer. Keeps existing entries and adds these on top. May create duplicates.</small>
            </div>
          </label>
          <label className={`import-mode ${mode === "replace" ? "is-active" : ""}`}>
            <input
              type="radio"
              checked={mode === "replace"}
              onChange={() => setMode("replace")}
            />
            <div>
              <strong>Replace everything</strong>
              <small className="warn">Destroys all current data first. Cannot be undone.</small>
            </div>
          </label>
        </div>

        {mode === "replace" && (
          <div className="import-confirm-input">
            <label>
              Type <code>{IMPORT_CONFIRM_WORD}</code> to confirm this destructive action:
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value.toUpperCase())}
              placeholder={IMPORT_CONFIRM_WORD}
              autoFocus
            />
          </div>
        )}

        <div className="import-actions">
          <Button variant="soft" onClick={onCancel}>Cancel</Button>
          <Button
            variant={mode === "replace" ? "danger" : "primary"}
            onClick={() => void go()}
            disabled={!canConfirm || busy}
          >
            {busy ? "Restoring…" : mode === "replace" ? "Replace all data" : "Add to my daybook"}
          </Button>
        </div>
      </div>
    </div>
  );
}