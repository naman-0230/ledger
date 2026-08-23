import { AnimatePresence, motion } from "framer-motion";
import {
    Archive,
    Bell,
    ChevronRight,
    Download,
    Feather,
    LayoutGrid,
    Hash,
    Menu,
    Moon,
    Settings2,
    Sun,
    Upload,
    CalendarDays,
    Tag, Wallet,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { moreItems, navItems, sectionConfigs } from "../lib/sections";
import { BACKUP_REMINDER_DAYS } from "../lib/constants";
import { habitStreak, lsGet, lsSet, todayISO } from "../lib/utils";
import { personal } from "../lib/personal";
import { ANIM, crossedMilestone, fireConfetti } from "../lib/animations";
import {
    useItems,
    useArchivedItems,
    useCheckins,
    useNotifications,
    usePatchItem,
    useArchiveItem,
    useToggleCheckin,
    useQuickAdd,
    useBulkAction,
    useRefreshAll,
    useQueryClient,
} from "../hooks/useAppData";
import { useSetting } from "../hooks/useSettings";

// Views
import HomeView from "../components/views/HomeView";
import PlanView from "../components/views/PlanView";
import GrowView from "../components/views/GrowView";
import FinanceView from "../components/views/FinanceView";
import WishlistView from "../components/views/WishlistView";
import TravelView from "../components/views/TravelView";
import HobbiesView from "../components/views/HobbiesView";
import ReflectionView from "../components/views/ReflectionView";
import MusicView from "../components/views/MusicView";
import NewsView from "../components/views/NewsView";
import GenericView from "../components/views/GenericView";
import ArchiveView from "../components/views/ArchiveView";
import MediaView from "../components/views/MediaView";
import PeopleView from "../components/views/PeopleView";
import VaultView from "../components/views/VaultView";

// Modals
import TaskModal from "../components/modals/TaskModal";
import HabitModal from "../components/modals/HabitModal";
import GoalModal from "../components/modals/GoalModal";
import SkillModal from "../components/modals/SkillModal";
import CookingModal from "../components/modals/CookingModal";
import VocabularyModal from "../components/modals/VocabularyModal";
import KnowledgeModal from "../components/modals/KnowledgeModal";
import TransactionModal from "../components/modals/TransactionModal";
import IOUModal from "../components/modals/IOUModal";
import SubscriptionModal from "../components/modals/SubscriptionModal";
import InvestmentModal from "../components/modals/InvestmentModal";
import EntertainmentModal from "../components/modals/EntertainmentModal";
import ClothesModal from "../components/modals/ClothesModal";
import SkincareModal from "../components/modals/SkincareModal";
import TripModal from "../components/modals/TripModal";
import TripExpenseModal from "../components/modals/TripExpenseModal";
import ReflectionModal from "../components/modals/ReflectionModal";
import MusicListeningModal from "../components/modals/MusicListeningModal";
import MusicPlayingModal from "../components/modals/MusicPlayingModal";
import HobbyModal from "../components/modals/HobbyModal";
import PersonModal from "../components/modals/PersonModal";
import GenericModal from "../components/modals/GenericModal";
import TransferModal from "../components/modals/TransferModal";
import MediaModal from "../components/modals/MediaModal";
import FlashcardModal from "../components/modals/FlashcardModal";
import WishModal from "../components/modals/WishModal";
import PackingModal from "../components/modals/PackingModal";
import DocumentModal from "../components/modals/DocumentModal";
import ItineraryModal from "../components/modals/ItineraryModal";
import VaultDocumentModal from "../components/modals/VaultDocumentModal";
import WarrantyModal from "../components/modals/WarrantyModal";
import InsuranceModal from "../components/modals/InsuranceModal";
import ExternalVaultModal from "../components/modals/ExternalVaultModal";

// Shared
import BulkBar from "../components/shared/BulkBar";
import ImportConfirm from "../components/shared/ImportConfirm";
import NotificationPanel from "../components/shared/NotificationPanel";
import PushNotifier from "../components/shared/PushNotifier";
import ReminderWatcher from "../components/shared/ReminderWatcher";
import SearchPalette from "../components/shared/SearchPalette";
import Toast from "../components/shared/Toast";
import { useBulkSelect } from "../components/shared/useBulkSelect";

const API_URL = import.meta.env.VITE_API_URL;
const LS_THEME_KEY = "daybook-theme";
const LS_LAST_EXPORT_KEY = "daybook-last-export";

// At the top of LifeHub.jsx, outside the component:

function checkEditParam() {
    const params = new URLSearchParams(window.location.search);
    return params.get("edit") ? Number(params.get("edit")) : null;
}
function checkOpenParam() {
    const params = new URLSearchParams(window.location.search);
    const open = params.get("open");
    if (!open) return null;

    const prefill = {};
    params.forEach((value, key) => {
        if (key !== "open") prefill[key] = value;
    });

    return { open, prefill };
}

/**
 * Map URL params to modal-compatible "existing" object shape
 * Each modal reads existing?.field, so we shape the data accordingly
 */
function buildPrefillForModal(open, params) {
    switch (open) {
        case "expense":
        case "income": {
            return {
                type: open,
                title: params.title || (params.merchant ? `${open === "income" ? "From" : "Bill from"} ${params.merchant}` : ""),
                amount: params.amount || "",
                currency: params.currency || "INR",
                dueDate: params.dueDate || null,
                note: params.note ? decodeURIComponent(params.note) : null,
                isRefund: params.isRefund === "true",
                details: {
                    sourceEmailId: params.sourceEmailId ? Number(params.sourceEmailId) : undefined,
                    createdBy: params.sourceEmailId ? "pulse" : undefined,
                    merchant: params.merchant,
                },
                tags: params.sourceEmailId ? ["pulse", "from-email"] : [],
            };
        }
        case "subscription": {
            return {
                type: "subscription",
                title: params.service || params.title || "",
                amount: params.amount || "",
                currency: params.currency || "INR",
                dueDate: params.renewalDate || null,
                note: params.note ? decodeURIComponent(params.note) : null,
                recurrence: params.cadence === "yearly" ? "yearly" : params.cadence === "weekly" ? "weekly" : "monthly",
                details: {
                    billingCycle: params.cadence || "monthly",
                    subType: "subscription",
                    sourceEmailId: params.sourceEmailId ? Number(params.sourceEmailId) : undefined,
                    createdBy: params.sourceEmailId ? "pulse" : undefined,
                },
                tags: params.sourceEmailId ? ["pulse", "from-email"] : [],
            };
        }
        case "trip": {
            return {
                title: params.title || (params.from && params.to ? `${params.from} → ${params.to}` : params.provider ? `${params.travelType || "Trip"} — ${params.provider}` : "Trip"),
                status: "planning",
                dueDate: params.departDate || null,
                details: {
                    startDate: params.departDate || undefined,
                    endDate: params.arriveDate || undefined,
                    city: params.to || undefined,
                    transport: params.travelType === "flight" ? "flight" :
                              params.travelType === "train" ? "train" :
                              params.travelType === "bus" ? "bus" :
                              params.travelType === "hotel" ? undefined : "mixed",
                    accommodation: params.travelType === "hotel" ? "hotel" : undefined,
                    bookingReferences: params.ref ? [{
                        label: `${params.travelType || "Booking"}${params.provider ? ` — ${params.provider}` : ""}`,
                        ref: params.ref,
                    }] : [],
                    sourceEmailId: params.sourceEmailId ? Number(params.sourceEmailId) : undefined,
                    createdBy: params.sourceEmailId ? "pulse" : undefined,
                    provider: params.provider,
                },
                tags: params.sourceEmailId ? ["pulse", "from-email"] : [],
            };
        }
        case "person": {
            return {
                title: params.name || "",
                details: {
                    contact: {
                        email: params.email || undefined,
                        phone: params.phone || undefined,
                    },
                    sourceEmailId: params.sourceEmailId ? Number(params.sourceEmailId) : undefined,
                    createdBy: params.sourceEmailId ? "pulse" : undefined,
                },
                tags: params.sourceEmailId ? ["pulse", "from-email"] : [],
            };
        }
        default:
            return null;
    }
}

export default function LifeHub() {
    // React Query hooks — cached, instant navigation, background refresh
    const { data: items = [], isLoading: itemsLoading } = useItems();
    const { data: archivedItems = [] } = useArchivedItems();
    const { data: checkins = [] } = useCheckins();
    const { data: notifications = [] } = useNotifications();
    const [view, setView] = useState("home");
      // ─── Profile overrides from settings ─────
  const profileName = useSetting("profile_name", personal.name);
  const profileRole = useSetting("profile_role", personal.role);
  const profileAvatarUrl = useSetting("profile_avatar_url", null);
  const streakThreshold = useSetting("notif_streak_threshold", 3);

    // Restore last view from localStorage on mount
    useEffect(() => {
        const saved = lsGet("daybook-last-view");
        if (saved) {
            const validViews = [
                "home", "plan", "grow", "hobbies", "guides", "finance", "wishlist",
                "travel", "news", "people", "vault", "homecare", "vehicle",
                "reflection", "media", "fitness", "music", "archive",
            ];
            if (validViews.includes(saved)) {
                setView(saved);
            }
        }
    }, []);

    const [modal, setModal] = useState(null);
    const loading = itemsLoading;
    const [moreOpen, setMoreOpen] = useState(false);
const [dark, setDark] = useState(() => lsGet(LS_THEME_KEY) === "dark");
    const [toast, setToast] = useState(null);
    const [importing, setImporting] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [notifOpen, setNotifOpen] = useState(false);
    const [recentlyCreated, setRecentlyCreated] = useState(new Set());
    const [transferOpen, setTransferOpen] = useState(false);
    const importInputRef = useRef(null);
    const previousStreaks = useRef(new Map());
    const bulk = useBulkSelect();
    const location = useLocation();

    const moreRef = useRef(null);

    // Close "More" popover when clicking anywhere outside
    useEffect(() => {
        if (!moreOpen) return;
        function handleClickOutside(e) {
            if (moreRef.current && !moreRef.current.contains(e.target)) {
                setMoreOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [moreOpen]);

    // ─── DATA LOADING ──────────────────────────

    const refreshAll = useRefreshAll();
    const queryClient = useQueryClient();

    // Backward-compatible refresh function for components that need it
    const refresh = useCallback(async () => {
        refreshAll();
    }, [refreshAll]);

    const loadNotifications = useCallback(async () => {
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }, [queryClient]);

    // Run rollover once on mount (doesn't need to be tied to data fetching)
    useEffect(() => {
        fetch(`${API_URL}/items/rollover`, { method: "POST" }).catch(() => {});
        // Prune old notification dismissals
        try {
            import("../lib/notificationDismissal").then(({ pruneOldDismissals }) => {
                pruneOldDismissals();
            });
        } catch {}
    }, []);

    // ─── THEME ──────────────────────────
    useEffect(() => {
        document.documentElement.classList.toggle("dark", dark);
        document.body.classList.toggle("dark", dark);
        lsSet(LS_THEME_KEY, dark ? "dark" : "light");
    }, [dark]);


        // ─── IDLE AUTO-LOGOUT ──────────────────────────
    useEffect(() => {
        const IDLE_TIMEOUT_MINUTES = 30; // Auto-logout after 30 mins of inactivity
        let idleTimer;

        function resetIdleTimer() {
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                // Log user out
                localStorage.removeItem("pulse_auth_token");
                window.location.href = "/";
            }, IDLE_TIMEOUT_MINUTES * 60 * 1000);
        }

        // Listen for user activity
        const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
        events.forEach((e) => document.addEventListener(e, resetIdleTimer, { passive: true }));

        resetIdleTimer(); // Start initial timer

        return () => {
            if (idleTimer) clearTimeout(idleTimer);
            events.forEach((e) => document.removeEventListener(e, resetIdleTimer));
        };
    }, []);

    // Watch for ?edit=ID in URL — works even when navigating within same route
    useEffect(() => {
        function check() {
            const editId = checkEditParam();
            if (!editId) return;
            if (items.length === 0) return;

            const item = [...items, ...archivedItems].find((i) => i.id === editId);
            if (item) {
                openEdit(item);
                // Clean the URL immediately
                window.history.replaceState(null, "", "/");
            }
        }

        // Check immediately
        check();

        // Also listen for popstate (back/forward navigation)
        window.addEventListener("popstate", check);

        // And a short interval as fallback (catches programmatic navigate())
        const interval = window.setInterval(check, 300);

        return () => {
            window.removeEventListener("popstate", check);
            window.clearInterval(interval);
        };
    }, [items, archivedItems]);

        // Watch for ?open=TYPE&...prefill — opens modals prefilled from Pulse
    useEffect(() => {
        function check() {
            const parsed = checkOpenParam();
            if (!parsed) return;

            const { open, prefill } = parsed;
            const prefillObj = buildPrefillForModal(open, prefill);
            if (!prefillObj) return;

            // Map open param → section + type
            const modalMap = {
                expense: { section: "finance", type: "expense" },
                income: { section: "finance", type: "income" },
                subscription: { section: "finance", type: "subscription" },
                trip: { section: "travel", type: "trip" },
                person: { section: "people", type: "person" },
            };

            const target = modalMap[open];
            if (!target) return;

            selectView(target.section);

            // Open modal with prefill as pseudo-"existing" object
            setModal({
                key: modalKeyFor(target.section, target.type),
                section: target.section,
                type: target.type,
                existing: prefillObj,
                _isPrefill: true, // marker so we know it's not real existing
            });

            // Clean URL
            window.history.replaceState(null, "", "/");
        }

        check();
        window.addEventListener("popstate", check);
        return () => window.removeEventListener("popstate", check);
    }, []); // eslint-disable-line

    // ─── LAST EXPORTED TRACKING ──────────────────────────

    const daysSinceExport = useMemo(() => {
        const saved = lsGet(LS_LAST_EXPORT_KEY);
        if (!saved) return null;
        const savedDate = new Date(saved);
        if (Number.isNaN(savedDate.valueOf())) return null;
        return Math.floor((Date.now() - savedDate.valueOf()) / 86_400_000);
    }, [items.length, checkins.length]);

    // ─── STREAK CELEBRATION WATCHER ──────────────────────────

    useEffect(() => {
        for (const [habitId, beforeStreak] of previousStreaks.current.entries()) {
            const newStreak = habitStreak(habitId, checkins);
            const milestone = crossedMilestone(beforeStreak, newStreak);
      if (milestone && streakThreshold > 0) {
                const habit = items.find((i) => i.id === habitId);
                const habitName = habit?.title ?? "your habit";
                fireConfetti(null);
                setToast({
                    message: `🎉 ${milestone}-day streak on "${habitName}"! Keep going.`,
                    kind: "success",
                });
            }
            previousStreaks.current.delete(habitId);
        }
    }, [checkins, items, streakThreshold]);

    // ─── NEW ENTRY HIGHLIGHT ──────────────────────────

    useEffect(() => {
        if (recentlyCreated.size === 0) return;
        const timers = [];

        for (const id of recentlyCreated) {
            const timer = window.setTimeout(() => {
                const els = document.querySelectorAll(`[data-item-id="${id}"]`);
                els.forEach((el) => {
                    el.classList.add("is-new-entry");
                    window.setTimeout(() => el.classList.remove("is-new-entry"), 2000);
                });
            }, 100);
            timers.push(timer);
        }

        return () => timers.forEach((t) => window.clearTimeout(t));
    }, [recentlyCreated]);

    function markAsNew(id) {
        setRecentlyCreated((prev) => new Set([...prev, id]));
        window.setTimeout(() => {
            setRecentlyCreated((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        }, 2500);
    }

    // ─── ACTIONS ──────────────────────────

    function navigateFromNotification(kind, itemId) {
        switch (kind) {
            case "subscription":
                selectView("finance");
                window.history.replaceState(null, "", "/#subscriptions");
                break;
            case "birthday":
                selectView("people");
                break;
            case "overdue":
                selectView("plan");
                break;
            case "iou":
                selectView("finance");
                window.history.replaceState(null, "", "/#owed");
                break;
            default:
                selectView("home");
        }
    }

    const patchMutation = usePatchItem();

    async function patchItem(id, patch) {
        try {
            await patchMutation.mutateAsync({ id, patch });
        } catch {
            setToast({ message: "That change didn't save. Please try again.", kind: "error" });
        }
    }

    const archiveMutation = useArchiveItem();

    async function archiveItem(id) {
        try {
            await archiveMutation.mutateAsync(id);
            setToast({ message: "Moved safely to your archive.", kind: "success" });
        } catch {
            setToast({ message: "That entry couldn't be archived.", kind: "error" });
        }
    }

    const checkinMutation = useToggleCheckin();

    async function toggleCheckin(habitId, extras = {}) {
        const beforeStreak = habitStreak(habitId, checkins);
        previousStreaks.current.set(habitId, beforeStreak);
        try {
            await checkinMutation.mutateAsync({
                habitId,
                date: todayISO(),
                ...(extras.note ? { note: extras.note } : {}),
                ...(extras.unitCount !== undefined ? { unitCount: extras.unitCount } : {}),
                ...(extras.updateOnly ? { updateOnly: true } : {}),
            });
        } catch {
            setToast({ message: "Your check-in couldn't be saved.", kind: "error" });
        }
    }

    async function moveToMediaLog(item) {
        try {
            const details = item.details ?? {};
            const mediaType = details.mediaType || "movie";

            const createRes = await fetch(`${API_URL}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    section: "media",
                    type: mediaType,
                    title: item.title,
                    note: item.note,
                    status: "finished",
                    details: {
                        rating: details.rating,
                        fromWishlist: true,
                        finishedAt: todayISO(),
                    },
                    tags: item.tags,
                }),
            });

            if (createRes.ok) {
                const data = await createRes.json();
                if (data.item?.id) markAsNew(data.item.id);
            }

            await fetch(`${API_URL}/items/${item.id}`, { method: "DELETE" });
            setToast({ message: `${item.title} moved to your media log.`, kind: "success" });
            refreshAll();
        } catch {
            setToast({ message: "Couldn't move that item. Please try again.", kind: "error" });
        }
    }

    const quickAddMutation = useQuickAdd();

    async function quickAdd(parsed) {
        try {
            const data = await quickAddMutation.mutateAsync(parsed);
            if (data.item?.id) markAsNew(data.item.id);
            setToast({
                message: `Added to ${sectionConfigs[parsed.section].label}.`,
                kind: "success",
            });
        } catch {
            setToast({ message: "Couldn't quick-add that.", kind: "error" });
        }
    }

    // ─── BULK ACTIONS ──────────────────────────

    const bulkMutation = useBulkAction();

    async function bulkArchive() {
        try {
            const data = await bulkMutation.mutateAsync({ ids: bulk.ids, action: "archive" });
            setToast({ message: `Archived ${data.affected} items.`, kind: "success" });
            bulk.clear();
        } catch {
            setToast({ message: "Bulk archive failed.", kind: "error" });
        }
    }

    async function bulkPin() {
        try {
            const data = await bulkMutation.mutateAsync({ ids: bulk.ids, action: "pin" });
            setToast({ message: `Pinned ${data.affected} items.`, kind: "success" });
            bulk.clear();
        } catch {
            setToast({ message: "Bulk pin failed.", kind: "error" });
        }
    }

    async function bulkTag(tag) {
        try {
            const data = await bulkMutation.mutateAsync({ ids: bulk.ids, action: "tag", tag });
            setToast({ message: `Tagged ${data.affected} items with #${tag}.`, kind: "success" });
            bulk.clear();
        } catch {
            setToast({ message: "Bulk tag failed.", kind: "error" });
        }
    }

    async function bulkRestore() {
        try {
            const data = await bulkMutation.mutateAsync({ ids: bulk.ids, action: "restore" });
            setToast({ message: `Restored ${data.affected} items.`, kind: "success" });
            bulk.clear();
        } catch {
            setToast({ message: "Bulk restore failed.", kind: "error" });
        }
    }

    async function bulkDelete() {
        if (!confirm("Delete these items forever? This can't be undone.")) return;
        try {
            const data = await bulkMutation.mutateAsync({ ids: bulk.ids, action: "delete" });
            setToast({ message: `Permanently deleted ${data.affected} items.`, kind: "success" });
            bulk.clear();
        } catch {
            setToast({ message: "Delete failed.", kind: "error" });
        }
    }

    // ─── BACKUP ──────────────────────────

    async function exportBackup() {
        try {
            const res = await fetch(`${API_URL}/backup`);
            if (!res.ok) throw new Error();
            const data = await res.json();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `daybook-backup-${todayISO()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            lsSet(LS_LAST_EXPORT_KEY, new Date().toISOString());
            setToast({ message: "Backup downloaded. Keep it somewhere you trust.", kind: "success" });
        } catch {
            setToast({ message: "The backup could not be created.", kind: "error" });
        }
    }

    async function importBackupFile(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (parsed.format !== "life-hub-backup" || !parsed.items || !parsed.checkins) {
                throw new Error("bad-format");
            }
            setImporting({ file, parsed: { items: parsed.items, checkins: parsed.checkins } });
        } catch {
            setToast({ message: "That doesn't look like a Daybook backup file.", kind: "error" });
        }
    }

    async function performImport(mode) {
        if (!importing) return;
        try {
            const params = mode === "replace" ? "?confirmed=true" : "?mode=merge";
            const res = await fetch(`${API_URL}/backup${params}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(importing.parsed),
            });
            if (!res.ok) throw new Error();
            const data = await res.json();
            setImporting(null);
            refreshAll();
            await loadNotifications();
            const dupeInfo =
                data.skippedDuplicates > 0 ? ` (${data.skippedDuplicates} duplicates skipped)` : "";
            setToast({
                message: `Restored ${data.restoredItems} items + ${data.restoredCheckins} check-ins${dupeInfo}.`,
                kind: "success",
            });
        } catch {
            setToast({ message: "Could not restore this backup.", kind: "error" });
        }
    }

    // ─── KEYBOARD SHORTCUTS ──────────────────────────

    useEffect(() => {
        function onKey(event) {
            const t = event.target;
            if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable) return;

            if (event.key === "n" || event.key === "N") {
                event.preventDefault();
                openAdd("plan", "task");
            } else if (event.key === "h" || event.key === "H") {
                event.preventDefault();
                selectView("home");
            } else if (event.key === "d" || event.key === "D") {
                event.preventDefault();
                setDark((d) => !d);
            }
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    // ─── NAV ──────────────────────────

    function selectView(next) {
        setView(next);
        setMoreOpen(false);
        setSidebarOpen(false);
        lsSet("daybook-last-view", next);
    }

    function openAdd(section, type, extras) {
        const t = type ?? getDefaultTypeForSection(section);

        // Support legacy: openAdd("finance", "tripExpense", tripId) still works
        const presetTripId = typeof extras === "number" ? extras : extras?.presetTripId;
        const presetDueDate = typeof extras === "object" && extras !== null ? extras.presetDueDate : undefined;
        const presetStatus = typeof extras === "object" && extras !== null ? extras.presetStatus : undefined;

        setModal({
            key: modalKeyFor(section, t),
            section,
            type: t,
            presetTripId,
            presetDueDate,
            presetStatus,
        });
    }

    function openEdit(item) {
        setModal({
            key: modalKeyFor(item.section, item.type),
            section: item.section,
            type: item.type,
            existing: item,
        });
    }

    function closeModal() {
        setModal(null);
    }

    const habits = useMemo(
        () => items.filter((i) => i.section === "plan" && i.type === "habit"),
        [items],
    );

    const viewItems =
        view === "archive" ? archivedItems : items.filter((i) => i.section === view);

    const config = view !== "home" && view !== "archive" ? sectionConfigs[view] : null;

    return (
        <main className={`app-shell ${sidebarOpen ? "sidebar-open" : ""}`}>
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-mark">
                        <i />
                        <i />
                        <i />
                    </div>
                    <span>Daybook</span>
                </div>

                <nav>
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const displayLabel = personal.sectionLabels[item.id]?.trim() || item.label;
                        return (
                            <button
                                key={item.id}
                                onClick={() => selectView(item.id)}
                                className={view === item.id ? "nav-active" : ""}
                            >
                                <Icon size={17} />
                                <span>{displayLabel}</span>
                            </button>
                        );
                    })}


                    <Link to="/plan/calendar" className="sidebar-link-item">
                        <CalendarDays size={17} />
                        <span>Calendar</span>
                    </Link>


                    <div className="nav-divider" />

                    <div className="more-nav-wrap" ref={moreRef}>
                        <button
                            onClick={() => setMoreOpen(!moreOpen)}
                            className={moreItems.some((item) => item.id === view) ? "nav-active" : ""}
                        >
                            <Menu size={17} />
                            <span>More</span>
                            <ChevronRight className={moreOpen ? "chevron-open" : ""} size={13} />
                        </button>
                        {moreOpen && (
                            <div className="more-popover">
                                <p>More spaces</p>
                                <div className="more-grid">
                                    {moreItems.map((item) => {
                                        const displayLabel =
                                            personal.sectionLabels[item.id]?.trim() || item.label;
                                        return (
                                            <button
                                                key={item.id}
                                                onClick={() => selectView(item.id)}
                                                className={view === item.id ? "selected" : ""}
                                            >
                                                {displayLabel}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="more-divider" />
                                <p>Utilities</p>
                                <div className="more-links">
                                    <Link to="/tags" className="more-link" onClick={() => setMoreOpen(false)}>
                                        <Hash size={13} />
                                        <span>Tags</span>
                                    </Link>
                                    <Link to="/areas" className="more-link" onClick={() => setMoreOpen(false)}>
                                        <LayoutGrid size={13} />
                                        <span>Areas</span>
                                    </Link>
                                    <Link to="/finance/categories" className="more-link" onClick={() => setMoreOpen(false)}>
                                        <Tag size={13} />
                                        <span>Finance categories</span>
                                    </Link>
                                    <Link to="/finance/accounts" className="more-link" onClick={() => setMoreOpen(false)}>
                                        <Wallet size={13} />
                                        <span>Accounts</span>
                                    </Link>
                                    {personal.manifesto.showInNav && (
                                        <Link to="/manifesto" className="more-link" onClick={() => setMoreOpen(false)}>
                                            <Feather size={13} />
                                            <span>Manifesto</span>
                                        </Link>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </nav>

                <div className="sidebar-bottom">
                    <button
                        onClick={() => selectView("archive")}
                        className={view === "archive" ? "nav-active" : ""}
                    >
                        <Archive size={16} />
                        <span>Archive</span>
                    </button>
                    <button onClick={() => setDark(!dark)}>
                        <span className="theme-icon">
                            {dark ? <Sun size={16} /> : <Moon size={16} />}
                        </span>
                        <span>{dark ? "Light mode" : "Dark mode"}</span>
                    </button>
                                        <div className="profile-card">
                        <div className="profile-avatar">
                            {(() => {
                                // Priority: settings avatar URL > personal.js avatar > letter fallback
                                if (profileAvatarUrl) {
                                    return (
                                        <img
                                            src={profileAvatarUrl}
                                            alt={profileName}
                                            className="profile-avatar-img"
                                            onError={(e) => {
                                                // If image fails to load, hide it and show letter
                                                e.target.style.display = "none";
                                            }}
                                        />
                                    );
                                }
                                if (personal.avatar.kind === "image") {
                                    return (
                                        <img
                                            src={personal.avatar.value}
                                            alt={profileName}
                                            className="profile-avatar-img"
                                        />
                                    );
                                }
                                if (personal.avatar.kind === "emoji") {
                                    return personal.avatar.value;
                                }
                                return profileName.slice(0, 1).toUpperCase();
                            })()}
                        </div>
                        <div>
                            <b>{profileName}</b>
                            <span>{profileRole}</span>
                        </div>
                        <Link to="/settings" style={{ color: "inherit", display: "inline-flex" }}>
                            <Settings2 size={14} />
                        </Link>
                    </div>
                </div>
            </aside>

            {/* Backdrop: closes sidebar when tapping anywhere outside on mobile */}
            {sidebarOpen && (
                <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
            )}

            {/* Workspace */}
            <section className="workspace">
                <header className="topbar">
                    <button className="mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)}>
                        <Menu size={19} />
                    </button>
                    <div className="crumb">
                        <span>Personal life hub</span>
                        {view !== "home" && (
                            <>
                                <ChevronRight size={13} />
                                <b>
                                    {view === "archive"
                                        ? "Archive"
                                        : personal.sectionLabels[view]?.trim() || config?.label}
                                </b>
                            </>
                        )}
                    </div>
                    <div className="top-actions">
                        <SearchPalette
                            items={[...items, ...archivedItems]}
                            onSelect={(item) => {
                                if (item.isArchived) selectView("archive");
                                else selectView(item.section);
                            }}
                        />
                        <div className="notif-wrap">
                            <button
                                className="icon-button notification"
                                aria-label="Notifications"
                                onClick={() => setNotifOpen(!notifOpen)}
                            >
                                <Bell size={17} />
                                {notifications.length > 0 && <i />}
                            </button>
                            {notifOpen && (
                                <NotificationPanel
                                    notifications={notifications}
                                    onClose={() => setNotifOpen(false)}
                                    onRefresh={loadNotifications}
                                />
                            )}
                        </div>
                        <Link to="/settings" className="top-avatar" aria-label="Settings">
                            {(() => {
                                if (profileAvatarUrl) {
                                    return (
                                        <img
                                            src={profileAvatarUrl}
                                            alt={profileName}
                                            className="top-avatar-img"
                                            onError={(e) => {
                                                e.target.style.display = "none";
                                                e.target.nextSibling && (e.target.nextSibling.style.display = "flex");
                                            }}
                                        />
                                    );
                                }
                                if (personal.avatar.kind === "image") {
                                    return (
                                        <img
                                            src={personal.avatar.value}
                                            alt={profileName}
                                            className="top-avatar-img"
                                        />
                                    );
                                }
                                if (personal.avatar.kind === "emoji") {
                                    return personal.avatar.value;
                                }
                                return profileName.slice(0, 1).toUpperCase();
                            })()}
                        </Link>
                    </div>
                </header>

                <div className="content-scroll">
                    <div className="content-area">
                        {loading ? (
                            <div className="loading-stage">
                                <div className="loader-mark">
                                    <i />
                                    <i />
                                    <i />
                                </div>
                                <span>Opening your daybook…</span>
                            </div>
                        ) : (
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={view}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: ANIM.pageTransition, ease: "easeOut" }}
                                >
                                    {view === "home" && (
                                        <HomeView
                                            items={items}
                                            checkins={checkins}
                                            notifications={notifications}
                                            daysSinceExport={daysSinceExport}
                                            onQuickAdd={quickAdd}
                                            onAdd={openAdd}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                            onCheckin={toggleCheckin}
                                            onView={selectView}
                                            onExport={exportBackup}
                                            onNavigateNotification={navigateFromNotification}
                                            onOpenReflection={() => openAdd("reflection", "weekly review")}
                                            onLoadNotifications={loadNotifications}
                                        />
                                    )}
                                    {view === "plan" && (
                                        <PlanView
                                            items={viewItems}
                                            checkins={checkins}
                                            onAdd={(type) => openAdd("plan", type)}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                            onCheckin={toggleCheckin}
                                            onEdit={openEdit}
                                            onRefresh={refresh}
                                        />
                                    )}
                                    {view === "grow" && (
                                        <GrowView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("grow", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                        />
                                    )}
                                    {view === "finance" && (
                                        <FinanceView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("finance", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onTransfer={() => setTransferOpen(true)}
                                        />
                                    )}
                                    {view === "wishlist" && (
                                        <WishlistView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("wishlist", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onMoveToMedia={moveToMediaLog}
                                        />
                                    )}
                                    {view === "travel" && (
                                        <TravelView
                                            items={viewItems}
                                            allItems={items}
                                            onAdd={(type) => openAdd("travel", type)}
                                            onAddTripExpense={(tripId) =>
                                                openAdd("finance", "tripExpense", tripId)
                                            }
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                        />
                                    )}
                                    {view === "hobbies" && (
                                        <HobbiesView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("hobbies", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                        />
                                    )}
                                    {view === "reflection" && (
                                        <ReflectionView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("reflection", type)}
                                            onEdit={openEdit}
                                        />
                                    )}
                                    {view === "music" && (
                                        <MusicView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("music", type)}
                                            onEdit={openEdit}
                                        />
                                    )}
                                    {view === "news" && (
                                        <NewsView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("news", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                            onRefreshItems={refresh}
                                        />
                                    )}
                                    {view === "archive" && (
                                        <ArchiveView items={archivedItems} onPatch={patchItem} />
                                    )}
                                    {/* People view */}
                                    {view === "people" && (
                                        <PeopleView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("people", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                        />
                                    )}

                                                                        {/* Vault view */}
                                    {view === "vault" && (
                                        <VaultView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("vault", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                            onArchive={archiveItem}
                                            onBack={() => selectView("home")}
                                        />
                                    )}

                                    {/* Media view */}
                                    {view === "media" && (
                                        <MediaView
                                            items={viewItems}
                                            onAdd={(type) => openAdd("media", type)}
                                            onEdit={openEdit}
                                            onPatch={patchItem}
                                        />
                                    )}

                                    {/* Generic fallback */}
                                    {view !== "home" &&
                                        view !== "plan" &&
                                        view !== "grow" &&
                                        view !== "finance" &&
                                        view !== "wishlist" &&
                                        view !== "travel" &&
                                        view !== "hobbies" &&
                                        view !== "reflection" &&
                                        view !== "music" &&
                                        view !== "news" &&
                                        view !== "archive" &&
                                        view !== "media" &&
                                        view !== "people" &&
                                        view !== "vault" && (
                                            <GenericView
                                                section={view}
                                                items={viewItems}
                                                onAdd={(type) => openAdd(view, type)}
                                                onEdit={openEdit}
                                                onPatch={patchItem}
                                                onArchive={archiveItem}
                                            />
                                        )}
                                </motion.div>
                            </AnimatePresence>
                        )}
                    </div>

                    <footer className="backup-strip">
                        <div>
                            <div className="backup-icon">💾</div>
                            <span>
                                <b>Your data is yours.</b> Export a portable JSON copy regularly, especially for finance and document reminders.
                                {daysSinceExport !== null && (
                                    <em className={daysSinceExport >= BACKUP_REMINDER_DAYS ? "warn" : ""}>
                                        {" "}
                                        Last export:{" "}
                                        {daysSinceExport === 0
                                            ? "today"
                                            : `${daysSinceExport} day${daysSinceExport === 1 ? "" : "s"} ago`}
                                    </em>
                                )}
                            </span>
                        </div>
                        <div>
                            <button onClick={() => importInputRef.current?.click()}>
                                <Upload size={13} /> Import
                            </button>
                            <button className="backup-download" onClick={() => exportBackup()}>
                                <Download size={13} /> Export backup
                            </button>
                            <input
                                ref={importInputRef}
                                type="file"
                                accept="application/json"
                                onChange={importBackupFile}
                                hidden
                            />
                        </div>
                    </footer>
                </div>
            </section>

            {/* Modals */}
            {modal && renderModal(modal, closeModal, refresh, items)}

            {/* Import confirm */}
            {importing && (
                <ImportConfirm
                    fileName={importing.file.name}
                    itemCount={importing.parsed.items.length}
                    checkinCount={importing.parsed.checkins.length}
                    onConfirm={performImport}
                    onCancel={() => setImporting(null)}
                />
            )}

            {/* Bulk action bar */}
            <BulkBar
                selectedCount={bulk.selectedCount}
                onClear={bulk.clear}
                onArchive={bulkArchive}
                onPin={bulkPin}
                onTag={bulkTag}
                onRestore={bulkRestore}
                onDelete={bulkDelete}
                isArchiveView={view === "archive"}
            />

            {/* Habit reminders (invisible watcher) */}
            <ReminderWatcher
                habits={habits}
                checkins={checkins}
                onRemind={(habit) => {
                    const emoji = habit.details?.emoji ?? "🔔";
                    setToast({
                        message: `${emoji} Time for: ${habit.title}`,
                        kind: "info",
                    });
                }}
            />

            <PushNotifier
                notifications={notifications}
                onNavigate={navigateFromNotification}
            />

            {/* Toast */}
            {toast && (
                <Toast message={toast.message} kind={toast.kind} onDismiss={() => setToast(null)} />
            )}

            <TransferModal
                open={transferOpen}
                onClose={() => setTransferOpen(false)}
                onSaved={refresh}
            />
        </main>
    );
}

// ─── MODAL ROUTER ──────────────────────────

function modalKeyFor(section, type) {
    const map = {
        "plan:task": "task",
        "plan:habit": "habit",
        "plan:goal": "goal",
        "grow:skill": "skill",
        "grow:cooking": "cooking",
        "grow:vocabulary": "vocabulary",
        "grow:knowledge": "knowledge",
        "grow:flashcard": "flashcard",
        "finance:income": "transaction",
        "finance:expense": "transaction",
        "finance:tripExpense": "tripExpense",
        "finance:iou": "iou",
        "finance:subscription": "subscription",
        "finance:investment": "investment",
        "wishlist:wish": "wish",
        "wishlist:clothes": "clothes",
        "wishlist:skincare": "skincare",
        "travel:trip": "trip",
        "travel:packing": "packing",
        "travel:document": "travelDocument",
        "travel:itinerary": "itinerary",
        "reflection:weekly review": "reflection",
        "music:listening": "musicListening",
        "music:playing": "musicPlaying",
        "hobbies:hobby": "hobby",
        "people:person": "person",
        "vault:document": "vaultDocument",
        "vault:warranty": "warranty",
        "vault:insurance": "insurance",
        "vault:external": "externalVault",
        "media:movie": "media",
        "media:series": "media",
        "media:anime": "media",
        "media:manga": "media",
        "media:manhwa": "media",
        "media:novel": "media",
        "media:lightnovel": "media",
        "media:webnovel": "media",
        "media:book": "media",
        "media:game": "media",
    };
    return map[`${section}:${type}`] ?? "generic";
}

function getDefaultTypeForSection(section) {
    const defaults = {
        plan: "task",
        grow: "skill",
        hobbies: "hobby",
        guides: "guide",
        finance: "expense",
        wishlist: "wish",
        travel: "trip",
        news: "headline",
        people: "person",
        vault: "document",
        homecare: "chore",
        vehicle: "service",
        reflection: "weekly review",
        media: "movie",
        fitness: "workout",
        music: "listening",
    };
    return defaults[section];
}

function renderModal(modal, onClose, onSaved, allItems) {
    const commonProps = {
        open: true,
        onClose,
        onSaved,
        existing: modal.existing ?? null,
    };

    switch (modal.key) {
        case "task":
            return (
                <TaskModal
                    {...commonProps}
                    presetDueDate={modal.presetDueDate}
                    presetStatus={modal.presetStatus}
                />
            );
        case "habit":
            return <HabitModal {...commonProps} />;
        case "goal":
            return <GoalModal {...commonProps} />;
        case "skill":
            return <SkillModal {...commonProps} />;
        case "cooking":
            return <CookingModal {...commonProps} />;
        case "vocabulary":
            return <VocabularyModal {...commonProps} />;
        case "knowledge":
            return <KnowledgeModal {...commonProps} />;
        case "transaction":
            return (
                <TransactionModal {...commonProps} presetType={modal.type} />
            );
        case "tripExpense":
            return (
                <TripExpenseModal
                    {...commonProps}
                    trips={allItems.filter((i) => i.section === "travel" && i.type === "trip")}
                    presetTripId={modal.presetTripId}
                />
            );
        case "iou":
            return <IOUModal {...commonProps} />;
        case "subscription":
            return <SubscriptionModal {...commonProps} />;
        case "investment":
            return <InvestmentModal {...commonProps} />;
        case "entertainment":
            return <EntertainmentModal {...commonProps} />;
        case "wish":
            return <WishModal {...commonProps} />;
        case "clothes":
            return <ClothesModal {...commonProps} />;
        case "skincare":
            return <SkincareModal {...commonProps} />;
        case "trip":
            return <TripModal {...commonProps} />;
        case "packing":
            return (
                <PackingModal
                    {...commonProps}
                    trips={allItems.filter((i) => i.section === "travel" && i.type === "trip" && !i.isArchived)}
                    presetTripId={modal.presetTripId}
                />
            );
        case "travelDocument":
            return (
                <DocumentModal
                    {...commonProps}
                    trips={allItems.filter((i) => i.section === "travel" && i.type === "trip" && !i.isArchived)}
                    presetTripId={modal.presetTripId}
                />
            );
        case "itinerary":
            return (
                <ItineraryModal
                    {...commonProps}
                    trips={allItems.filter((i) => i.section === "travel" && i.type === "trip" && !i.isArchived)}
                    presetTripId={modal.presetTripId}
                />
            );
        case "reflection":
            return <ReflectionModal {...commonProps} />;
        case "musicListening":
            return <MusicListeningModal {...commonProps} />;
        case "musicPlaying":
            return <MusicPlayingModal {...commonProps} />;
        case "hobby":
            return <HobbyModal {...commonProps} />;
        case "person":
            return <PersonModal {...commonProps} />;
        case "vaultDocument":
            return <VaultDocumentModal {...commonProps} />;
        case "warranty":
            return <WarrantyModal {...commonProps} />;
        case "insurance":
            return <InsuranceModal {...commonProps} />;
        case "externalVault":
            return <ExternalVaultModal {...commonProps} />;

        case "flashcard":
            return <FlashcardModal {...commonProps} />;
        case "media":
            return <MediaModal {...commonProps} presetType={modal.type} />;
        default:
            return <GenericModal {...commonProps} section={modal.section} presetType={modal.type} />;
    }
}