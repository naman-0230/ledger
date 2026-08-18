import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const API_URL = import.meta.env.VITE_API_URL;

// ═══════════════════════════════════════════════════════
//  QUERY KEYS — centralized so invalidation is consistent
// ═══════════════════════════════════════════════════════

export const queryKeys = {
  items: ["items"],
  archivedItems: ["items", "archived"],
  checkins: ["checkins"],
  notifications: ["notifications"],
  item: (id) => ["item", id],
  sectionItems: (section) => ["items", "section", section],
};

// ═══════════════════════════════════════════════════════
//  FETCH FUNCTIONS
// ═══════════════════════════════════════════════════════

async function fetchJson(url) {
  const res = await fetch(`${API_URL}${url}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Fetch failed: ${url}`);
  return res.json();
}

// ═══════════════════════════════════════════════════════
//  QUERY HOOKS — read data with caching
// ═══════════════════════════════════════════════════════

/**
 * All active (non-archived) items.
 * This is the primary data source for the entire app.
 */
export function useItems() {
  return useQuery({
    queryKey: queryKeys.items,
    queryFn: () => fetchJson("/items").then((d) => d.items ?? []),
  });
}

/**
 * All archived items.
 */
export function useArchivedItems() {
  return useQuery({
    queryKey: queryKeys.archivedItems,
    queryFn: () => fetchJson("/items?archived=true").then((d) => d.items ?? []),
  });
}

/**
 * All habit checkins.
 */
export function useCheckins() {
  return useQuery({
    queryKey: queryKeys.checkins,
    queryFn: () => fetchJson("/checkins").then((d) => d.checkins ?? []),
  });
}

/**
 * Notifications.
 */
export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: async () => {
      const data = await fetchJson("/notifications");
      // Apply client-side dismissal filter
      try {
        const { filterActive } = await import("../lib/notificationDismissal");
        return filterActive(data.notifications ?? []);
      } catch {
        return data.notifications ?? [];
      }
    },
    // Notifications can be slightly staler — 5 min
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Single item by ID (used in ItemDetailPage).
 */
export function useItem(id) {
  return useQuery({
    queryKey: queryKeys.item(id),
    queryFn: () => fetchJson(`/items/${id}`).then((d) => d.item),
    enabled: !!id,
  });
}

// ═══════════════════════════════════════════════════════
//  MUTATION HOOKS — write data with optimistic updates
// ═══════════════════════════════════════════════════════

/**
 * Patch (update) an item.
 * Optimistic: updates the local cache immediately, rolls back on error.
 */
export function usePatchItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patch }) => {
      const res = await fetch(`${API_URL}/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Patch failed");
      return res.json();
    },
    onMutate: async ({ id, patch }) => {
      // Cancel outgoing refetches so they don't overwrite optimistic update
      await queryClient.cancelQueries({ queryKey: queryKeys.items });

      // Snapshot previous value
      const previousItems = queryClient.getQueryData(queryKeys.items);

      // Optimistically update
      queryClient.setQueryData(queryKeys.items, (old) => {
        if (!old) return old;
        return old.map((item) =>
          item.id === id
            ? {
                ...item,
                ...patch,
                // Merge details if patch includes details
                details: patch.details
                  ? { ...(item.details ?? {}), ...patch.details }
                  : item.details,
                updatedAt: new Date().toISOString(),
              }
            : item,
        );
      });

      // Also update the individual item cache
      queryClient.setQueryData(queryKeys.item(id), (old) => {
        if (!old) return old;
        return {
          ...old,
          ...patch,
          details: patch.details
            ? { ...(old.details ?? {}), ...patch.details }
            : old.details,
          updatedAt: new Date().toISOString(),
        };
      });

      return { previousItems };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousItems) {
        queryClient.setQueryData(queryKeys.items, context.previousItems);
      }
    },
    onSettled: () => {
      // Refetch in background to sync with server truth
      queryClient.invalidateQueries({ queryKey: queryKeys.items });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Create a new item.
 */
export function useCreateItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (itemData) => {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itemData),
      });
      if (!res.ok) throw new Error("Create failed");
      return res.json();
    },
    onSuccess: (data) => {
      // Add the new item to cache immediately
      if (data.item) {
        queryClient.setQueryData(queryKeys.items, (old) => {
          if (!old) return [data.item];
          return [data.item, ...old];
        });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Archive (soft delete) an item.
 */
export function useArchiveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      const res = await fetch(`${API_URL}/items/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Archive failed");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.items });
      const previousItems = queryClient.getQueryData(queryKeys.items);

      // Optimistically remove from active items
      queryClient.setQueryData(queryKeys.items, (old) => {
        if (!old) return old;
        return old.filter((item) => item.id !== id);
      });

      return { previousItems };
    },
    onError: (err, id, context) => {
      if (context?.previousItems) {
        queryClient.setQueryData(queryKeys.items, context.previousItems);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.items });
      queryClient.invalidateQueries({ queryKey: queryKeys.archivedItems });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Toggle habit checkin.
 */
export function useToggleCheckin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ habitId, date, note, unitCount, updateOnly }) => {
      const res = await fetch(`${API_URL}/checkins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          habitId,
          date,
          ...(note ? { note } : {}),
          ...(unitCount !== undefined ? { unitCount } : {}),
          ...(updateOnly ? { updateOnly: true } : {}),
        }),
      });
      if (!res.ok) throw new Error("Checkin failed");
      return res.json();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.checkins });
      queryClient.invalidateQueries({ queryKey: queryKeys.items });
    },
  });
}

/**
 * Hard delete an item.
 */
export function useHardDelete() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      const res = await fetch(`${API_URL}/items/${id}/hard`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.items });
      const previousItems = queryClient.getQueryData(queryKeys.items);

      queryClient.setQueryData(queryKeys.items, (old) => {
        if (!old) return old;
        return old.filter((item) => item.id !== id);
      });

      return { previousItems };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.items });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Quick add (from the QuickAdd bar).
 */
export function useQuickAdd() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (parsed) => {
      const res = await fetch(`${API_URL}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: parsed.section,
          type: parsed.type,
          title: parsed.title,
          status: "active",
          dueDate: parsed.dueDate,
          amount: parsed.amount,
          isPinned: parsed.isPinned,
        }),
      });
      if (!res.ok) throw new Error("Quick add failed");
      return res.json();
    },
    onSuccess: (data) => {
      if (data.item) {
        queryClient.setQueryData(queryKeys.items, (old) => {
          if (!old) return [data.item];
          return [data.item, ...old];
        });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Bulk actions (archive, pin, tag, delete, etc.)
 */
export function useBulkAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ids, action, ...rest }) => {
      const res = await fetch(`${API_URL}/items/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action, ...rest }),
      });
      if (!res.ok) throw new Error("Bulk action failed");
      return res.json();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.items });
      queryClient.invalidateQueries({ queryKey: queryKeys.archivedItems });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

/**
 * Force refresh everything (replaces the old manual refresh).
 * Use sparingly — most mutations auto-invalidate.
 */
export function useRefreshAll() {
  const queryClient = useQueryClient();

  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.items });
    queryClient.invalidateQueries({ queryKey: queryKeys.archivedItems });
    queryClient.invalidateQueries({ queryKey: queryKeys.checkins });
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
  };
}

/**
 * Get the query client for advanced operations.
 */
export { useQueryClient };