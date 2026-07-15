"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import type { Tone } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
};

// Base modal shell — handles overlay, esc, click-outside, focus trap, animation
export default function ModalShell({
  open,
  onClose,
  eyebrow,
  title,
  tone = "ink",
  size = "md",
  children,
  footer,
}: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActive = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    previousActive.current = document.activeElement;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
      // Focus trap
      if (event.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    // Focus first input inside modal
    window.setTimeout(() => {
      const firstInput = modalRef.current?.querySelector<HTMLElement>(
        "input:not([type='hidden']), textarea, select, button",
      );
      firstInput?.focus();
    }, 50);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      if (previousActive.current instanceof HTMLElement) previousActive.current.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={modalRef}
            className={`entry-modal modal-${size} modal-tone-${tone}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <header className={`modal-head modal-head-${tone}`}>
              <div className={`modal-tone-accent tone-${tone}-bg`} />
              <div>
                <span className="eyebrow">{eyebrow}</span>
                <h2 id="modal-title">{title}</h2>
              </div>
              <button className="icon-button" onClick={onClose} aria-label="Close">
                <X size={18} />
              </button>
            </header>

            <div className="modal-body">{children}</div>

            {footer && <footer className="modal-actions">{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}