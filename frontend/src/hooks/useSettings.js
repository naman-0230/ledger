import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const API_URL = import.meta.env.VITE_API_URL;

export const settingsQueryKey = ["daybook-settings"];

/**
 * Fetch all Daybook settings.
 * Cached with long stale time — settings rarely change.
 */
export function useSettings() {
  return useQuery({
    queryKey: settingsQueryKey,
    queryFn: async () => {
      const res = await fetch(`${API_URL}/daybook-settings`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load settings");
      const data = await res.json();
      return data.settings ?? {};
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000,
  });
}

/**
 * Get a single setting value with a default fallback.
 */
export function useSetting(key, defaultValue = null) {
  const { data: settings } = useSettings();
  if (!settings) return defaultValue;
  const value = settings[key];
  return value !== undefined && value !== null ? value : defaultValue;
}

/**
 * Mutation to update a setting.
 * Optimistic — updates cache immediately, syncs in background.
 */
export function useUpdateSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ key, value }) => {
      const res = await fetch(`${API_URL}/daybook-settings/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!res.ok) throw new Error("Save failed");
      return res.json();
    },
    onMutate: async ({ key, value }) => {
      await queryClient.cancelQueries({ queryKey: settingsQueryKey });
      const previous = queryClient.getQueryData(settingsQueryKey);

      queryClient.setQueryData(settingsQueryKey, (old) => ({
        ...(old ?? {}),
        [key]: value,
      }));

      return { previous };
    },
    onError: (err, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(settingsQueryKey, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: settingsQueryKey });
    },
  });
}

/**
 * Get the user's default currency. Used across all financial modals.
 */
export function useDefaultCurrency() {
  return useSetting("default_currency", "INR");
}