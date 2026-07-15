"use client";

import { useState, useCallback } from "react";

export function useBulkSelect() {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [selectMode, setSelectMode] = useState(false);

  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSelected(new Set());
    setSelectMode(false);
  }, []);

  const selectAll = useCallback((ids: number[]) => {
    setSelected(new Set(ids));
  }, []);

  const has = useCallback((id: number) => selected.has(id), [selected]);

  return {
    selected,
    selectedCount: selected.size,
    selectMode,
    setSelectMode,
    toggle,
    clear,
    selectAll,
    has,
    ids: Array.from(selected),
  };
}