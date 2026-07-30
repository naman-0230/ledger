import { ArrowRight, History, Mic, MicOff, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseQuickAdd, quickAddPreview } from "../../lib/quickadd-parser";
import { sectionConfigs } from "../../lib/sections";
import { lsGet, lsSet } from "../../lib/utils";

const HISTORY_KEY = "daybook-quickadd-history";
const HISTORY_MAX = 8;

// ─── Autocomplete data ──────────────────────────

// Every alias that parseQuickAdd knows about
const SECTION_ALIASES = [
    "plan", "task", "todo",
    "grow", "learn", "learning", "study",
    "hobby", "hobbies",
    "guide", "guides",
    "finance", "money", "expense", "spend", "income",
    "wish", "wishlist", "buy",
    "travel", "trip",
    "news", "headline",
    "people", "person",
    "vault", "doc", "document",
    "home", "chore", "house",
    "car", "vehicle",
    "reflect", "reflection", "journal",
    "media", "movie", "show", "book",
    "fitness", "workout", "body", "gym",
    "music", "song", "track",
];

const DATE_TOKENS = [
    "today", "tomorrow", "yesterday",
    "mon", "tue", "wed", "thu", "fri", "sat", "sun",
    "nextweek", "nextmonth",
    "3d", "1w", "2w", "1m",
];

// ─── Component ──────────────────────────

export default function QuickAdd({ onSubmit, autoFocus }) {
    const [text, setText] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [history, setHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionFocus, setSuggestionFocus] = useState(0);
    const [listening, setListening] = useState(false);
    const [voiceSupported, setVoiceSupported] = useState(false);
    const inputRef = useRef(null);
    const recognitionRef = useRef(null);
    const containerRef = useRef(null);
    const holdModeRef = useRef(false);
    const holdTimerRef = useRef(null);
    const holdStartRef = useRef(0);
    const wasHeldRef = useRef(false);
    // ─── Load history from localStorage on mount ──────────────────────────

    useEffect(() => {
        const saved = lsGet(HISTORY_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) setHistory(parsed);
            } catch { }
        }
    }, []);

    // ─── Voice recognition setup ──────────────────────────

    useEffect(() => {
        if (typeof window === "undefined") return;
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        setVoiceSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = navigator.language || "en-US";

        recognition.onresult = (event) => {
            let transcript = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            setText(transcript);
        };

        recognition.onend = () => setListening(false);
        recognition.onerror = () => setListening(false);

        recognitionRef.current = recognition;
    }, []);

    // Add near other refs


    function startVoice() {
        if (!recognitionRef.current || listening) return;
        try {
            recognitionRef.current.start();
            setListening(true);
        } catch {
            setListening(false);
        }
    }

    function stopVoice() {
        if (!recognitionRef.current) return;
        try {
            recognitionRef.current.stop();
        } catch { }
        setListening(false);
    }

    // Mouse DOWN — start a timer. If held > 200ms, we're in "hold" mode.
    function handleVoiceMouseDown(e) {
        if (e.button !== 0) return;
        holdStartRef.current = Date.now();
        wasHeldRef.current = false;

        holdTimerRef.current = window.setTimeout(() => {
            // User is holding → start recording NOW (not on click)
            wasHeldRef.current = true;
            if (!listening) startVoice();
        }, 200);
    }

    // Mouse UP — decide based on how long they held
    function handleVoiceMouseUp() {
        if (holdTimerRef.current) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }

        const heldDuration = Date.now() - holdStartRef.current;

        if (heldDuration < 200) {
            // Short press = toggle
            if (listening) stopVoice();
            else startVoice();
        } else {
            // Long press (hold) = stop recording on release
            if (listening) stopVoice();
        }

        wasHeldRef.current = false;
    }

    // Cancel if mouse leaves while holding
    function handleVoiceMouseLeave() {
        if (holdTimerRef.current) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
        if (wasHeldRef.current && listening) {
            stopVoice();
        }
        wasHeldRef.current = false;
    }

    // ─── Autofocus ──────────────────────────

    useEffect(() => {
        if (autoFocus) inputRef.current?.focus();
    }, [autoFocus]);

    // ─── Close popovers on outside click ──────────────────────────

    useEffect(() => {
        function onDoc(e) {
            if (!containerRef.current?.contains(e.target)) {
                setShowHistory(false);
                setSuggestions([]);
            }
        }
        document.addEventListener("mousedown", onDoc);
        return () => document.removeEventListener("mousedown", onDoc);
    }, []);

    // ─── Compute live suggestions ──────────────────────────

    useEffect(() => {
        // Detect the token currently being typed (word after last @, #, or $)
        const cursorText = text;
        const atMatch = /(?:^|\s)@([a-z]*)$/i.exec(cursorText);
        const hashMatch = /(?:^|\s)#([a-z0-9-/]*)$/i.exec(cursorText);
        const dollarMatch = /(?:^|\s)\$(\d*)$/.exec(cursorText);

        if (atMatch) {
            const query = atMatch[1].toLowerCase();
            const filtered = SECTION_ALIASES.filter((a) => a.startsWith(query)).slice(0, 6);
            setSuggestions(filtered.map((a) => ({ type: "section", value: a, label: `@${a}` })));
            setSuggestionFocus(0);
            setShowHistory(false);
        } else if (hashMatch) {
            const query = hashMatch[1].toLowerCase();
            const filtered = DATE_TOKENS.filter((d) => d.startsWith(query)).slice(0, 8);
            setSuggestions(filtered.map((d) => ({ type: "date", value: d, label: `#${d}` })));
            setSuggestionFocus(0);
            setShowHistory(false);
        } else if (dollarMatch && dollarMatch[1] === "") {
            // Suggest common amounts when they just typed $
            setSuggestions([
                { type: "hint", value: "$10", label: "$10", hint: "small" },
                { type: "hint", value: "$50", label: "$50", hint: "meal" },
                { type: "hint", value: "$100", label: "$100" },
            ]);
            setSuggestionFocus(0);
            setShowHistory(false);
        } else {
            setSuggestions([]);
        }
    }, [text]);

    // ─── Apply suggestion ──────────────────────────

    function applySuggestion(suggestion) {
        // Replace the partial token with the full suggestion + trailing space
        let next = text;
        if (suggestion.type === "section") {
            next = text.replace(/@[a-z]*$/i, `@${suggestion.value} `);
        } else if (suggestion.type === "date") {
            next = text.replace(/#[a-z0-9-/]*$/i, `#${suggestion.value} `);
        } else if (suggestion.type === "hint") {
            next = text.replace(/\$\d*$/, `${suggestion.value} `);
        }
        setText(next);
        setSuggestions([]);
        inputRef.current?.focus();
    }

    // ─── Parse + preview ──────────────────────────

    const parsed = useMemo(() => parseQuickAdd(text), [text]);
    const preview = text.trim() ? quickAddPreview(parsed) : "";
    const config = sectionConfigs[parsed.section];

    // ─── Save history ──────────────────────────

    function saveToHistory(entry) {
        const trimmed = entry.trim();
        if (!trimmed) return;
        const withoutDupe = history.filter((h) => h !== trimmed);
        const next = [trimmed, ...withoutDupe].slice(0, HISTORY_MAX);
        setHistory(next);
        lsSet(HISTORY_KEY, JSON.stringify(next));
    }

    // ─── Submit ──────────────────────────

    async function handle(event) {
        event?.preventDefault();
        if (parsed.needsMoreInfo || submitting) return;
        setSubmitting(true);
        try {
            await onSubmit(parsed);
            saveToHistory(text);
            setText("");
            setSuggestions([]);
        } finally {
            setSubmitting(false);
        }
    }

    // ─── Keyboard navigation ──────────────────────────

    function onKeyDown(e) {
        // Suggestions have priority
        if (suggestions.length > 0) {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSuggestionFocus((i) => (i + 1) % suggestions.length);
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setSuggestionFocus((i) => (i - 1 + suggestions.length) % suggestions.length);
                return;
            }
            if (e.key === "Tab" || (e.key === "Enter" && suggestions[suggestionFocus])) {
                e.preventDefault();
                applySuggestion(suggestions[suggestionFocus]);
                return;
            }
            if (e.key === "Escape") {
                setSuggestions([]);
                return;
            }
        }

        // History nav
        if (showHistory && history.length > 0) {
            if (e.key === "Escape") {
                setShowHistory(false);
                return;
            }
        }
    }

    // ─── Delete history item ──────────────────────────

    function removeHistoryItem(idx) {
        const next = history.filter((_, i) => i !== idx);
        setHistory(next);
        lsSet(HISTORY_KEY, JSON.stringify(next));
        if (next.length === 0) setShowHistory(false);
    }

    return (
        <div className="quickadd-wrap" ref={containerRef}>
            <form className={`quickadd tone-${config.tone}-border`} onSubmit={handle}>
                <div className="quickadd-icon">
                    <Sparkles size={15} />
                </div>

                <input
                    ref={inputRef}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={onKeyDown}
                    onFocus={() => {
                        if (!text.trim() && history.length > 0) setShowHistory(true);
                    }}
                    placeholder={
                        listening
                            ? "Listening…"
                            : 'Quick add — try "buy milk #tomorrow @plan" or "coffee $4 @finance"'
                    }
                    aria-label="Quick add"
                    disabled={submitting}
                />

                {preview && (
                    <span className={`quickadd-preview tone-${config.tone}-fg`}>→ {preview}</span>
                )}

                {/* History toggle */}
                {history.length > 0 && !text.trim() && (
                    <button
                        type="button"
                        className="quickadd-history-btn"
                        onClick={() => setShowHistory((s) => !s)}
                        title="Recent quick-adds"
                        aria-label="Recent quick-adds"
                    >
                        <History size={14} />
                    </button>
                )}

                {/* Voice */}
                {voiceSupported && (
                    <button
                        type="button"
                        className={`quickadd-voice-btn ${listening ? "is-listening" : ""}`}
                        onMouseDown={handleVoiceMouseDown}
                        onMouseUp={handleVoiceMouseUp}
                        onMouseLeave={handleVoiceMouseLeave}
                        onContextMenu={(e) => e.preventDefault()}
                        title={listening ? "Click or release to stop" : "Click to toggle · Hold to talk"}
                        aria-label="Voice input"
                    >
                        {listening ? <MicOff size={14} /> : <Mic size={14} />}
                    </button>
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

            {/* Live suggestions */}
            {suggestions.length > 0 && (
                <div className="quickadd-suggestions">
                    {suggestions.map((s, i) => (
                        <button
                            key={`${s.type}-${s.value}`}
                            type="button"
                            className={`quickadd-suggestion ${i === suggestionFocus ? "is-focused" : ""}`}
                            onClick={() => applySuggestion(s)}
                            onMouseEnter={() => setSuggestionFocus(i)}
                        >
                            <span className="quickadd-suggestion-label">{s.label}</span>
                            {s.hint && <em>{s.hint}</em>}
                        </button>
                    ))}
                    <div className="quickadd-suggestion-hint">
                        <kbd>Tab</kbd> or <kbd>↵</kbd> to accept · <kbd>Esc</kbd> to close
                    </div>
                </div>
            )}

            {/* Recent history */}
            {showHistory && suggestions.length === 0 && history.length > 0 && (
                <div className="quickadd-history">
                    <div className="quickadd-history-head">
                        <span>Recent</span>
                        <button
                            type="button"
                            onClick={() => {
                                lsSet(HISTORY_KEY, JSON.stringify([]));
                                setHistory([]);
                                setShowHistory(false);
                            }}
                        >
                            Clear all
                        </button>
                    </div>
                    {history.map((entry, i) => (
                        <div key={i} className="quickadd-history-row">
                            <button
                                type="button"
                                className="quickadd-history-fill"
                                onClick={() => {
                                    setText(entry);
                                    setShowHistory(false);
                                    inputRef.current?.focus();
                                }}
                            >
                                <ArrowRight size={11} />
                                <span>{entry}</span>
                            </button>
                            <button
                                type="button"
                                className="quickadd-history-remove"
                                onClick={() => removeHistoryItem(i)}
                                aria-label="Remove"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}