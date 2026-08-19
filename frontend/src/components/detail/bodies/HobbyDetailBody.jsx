import {
    Activity,
    BookOpen,
    ChefHat,
    Clock,
    Coins,
    Flame,
    Gamepad2,
    Heart,
    MapPin,
    Palette,
    Puzzle,
    Sparkles,
    Star,
    Trees,
    Trophy,
    Users,
    Wrench,
    Check,
    Calendar,
} from "lucide-react";
import { useState } from "react";
import { useSetting } from "../../../hooks/useSettings";
import ActivityHeatmap from "../../shared/ActivityHeatmap";
import LinkedItemsList from "../../shared/LinkedItemsList";
import TimeInvestedChart from "../../shared/TimeInvestedChart";
import {
    averagePracticeQuality,
    daysSinceLastPractice,
    displayDate,
    formatMoney,
    getCostBreakdown,
    getHobbyConsistency,
    getLastPracticedDate,
    getPracticeLog,
    getTotalPracticeMinutes,
    practiceStreak,
} from "../../../lib/utils";

const API_URL = import.meta.env.VITE_API_URL;

const CATEGORY_META = {
    physical: { label: "Physical", icon: Activity, color: "rose" },
    creative: { label: "Creative", icon: Palette, color: "purple" },
    social: { label: "Social", icon: Users, color: "amber" },
    gaming: { label: "Gaming", icon: Gamepad2, color: "violet" },
    mental: { label: "Mental", icon: Puzzle, color: "cyan" },
    collecting: { label: "Collecting", icon: Trophy, color: "orange" },
    outdoor: { label: "Outdoor", icon: Trees, color: "emerald" },
    cooking: { label: "Cooking", icon: ChefHat, color: "amber" },
    music: { label: "Music", icon: Sparkles, color: "acid" },
    reading: { label: "Reading", icon: BookOpen, color: "sky" },
    other: { label: "Other", icon: Heart, color: "slate" },
};

const FREQUENCY_LABEL = {
    daily: "Daily",
    weekly: "Weekly",
    biweekly: "Every 2 weeks",
    monthly: "Monthly",
    "when-inspired": "When inspired",
};

export default function HobbyDetailBody({ item }) {
    const d = item.details ?? {};
    const category = d.category ?? "other";
    const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
    const Icon = meta.icon;

    // Settings
    const showConsistency = useSetting("hobby_consistency_enabled", true);

    // Support legacy log key too
    const practiceLog = getPracticeLog(item).length > 0
        ? getPracticeLog(item)
        : (d.progressLog ?? []);

    const streak = practiceStreak(item);
    const totalMinutes = getTotalPracticeMinutes(item);
    const totalHours = totalMinutes > 0 ? (totalMinutes / 60).toFixed(1) : null;
    const avgQuality = averagePracticeQuality(item);
    const daysSince = daysSinceLastPractice(item);
    const lastPracticed = getLastPracticedDate(item);
    const intensity = d.intensity;
    const enjoyment = Number(d.enjoymentRating ?? 0);
    const achievements = d.achievements ?? [];
    const equipment = d.equipment ?? [];
    const photos = d.photos ?? [];
    const totalCost = Number(d.totalCost ?? 0);

    const [lightboxPhoto, setLightboxPhoto] = useState(null);
    const [localAchievements, setLocalAchievements] = useState(achievements);
    const [heatmapWeeks, setHeatmapWeeks] = useState(26);
    const [togglingId, setTogglingId] = useState(null);

    const achievementsDone = localAchievements.filter((a) => a.done).length;

    async function toggleAchievement(achievementId) {
        if (togglingId) return;
        setTogglingId(achievementId);

        // Optimistic update
        const updated = localAchievements.map((a) =>
            a.id === achievementId
                ? {
                    ...a,
                    done: !a.done,
                    // Auto-stamp date on complete if not already set
                    date: !a.done && !a.date ? new Date().toISOString().slice(0, 10) : a.date,
                }
                : a,
        );
        setLocalAchievements(updated);

        // Persist to backend
        try {
            const res = await fetch(`${API_URL}/items/${item.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    details: { ...(item.details ?? {}), achievements: updated },
                }),
            });
            if (!res.ok) throw new Error();
        } catch {
            // Rollback on error
            setLocalAchievements(achievements);
        } finally {
            setTogglingId(null);
        }
    }

    // Compute avg session length
    const sessionsWithDuration = practiceLog.filter((e) => Number(e.durationMinutes) > 0);
    const avgSessionMinutes =
        sessionsWithDuration.length > 0
            ? Math.round(
                sessionsWithDuration.reduce((s, e) => s + Number(e.durationMinutes), 0) /
                sessionsWithDuration.length,
            )
            : null;

    return (
        <div className="hobby-detail">
            {/* ─── Snapshot: category, intensity, enjoyment, location ─── */}
            <section className="detail-block">
                <h3>At a glance</h3>
                <div className="hobby-snapshot">
                    <div>
                        <span className="detail-label">Category</span>
                        <b className={`hobby-snapshot-category tone-${meta.color}-soft`}>
                            <Icon size={13} /> {meta.label}
                        </b>
                    </div>
                    {intensity && (
                        <div>
                            <span className="detail-label">Intensity</span>
                            <b>{intensity}</b>
                        </div>
                    )}
                    {enjoyment > 0 && (
                        <div>
                            <span className="detail-label">Enjoyment</span>
                            <b className="hobby-enjoyment-stars">
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <Star
                                        key={n}
                                        size={13}
                                        fill={n <= enjoyment ? "currentColor" : "none"}
                                        className={n <= enjoyment ? "on" : "off"}
                                    />
                                ))}
                            </b>
                        </div>
                    )}
                    {d.location && (
                        <div>
                            <span className="detail-label">Location</span>
                            <b>
                                <MapPin size={12} /> {d.location}
                            </b>
                        </div>
                    )}
                    {d.frequencyGoal && (
                        <div>
                            <span className="detail-label">Frequency goal</span>
                            <b>
                                <Calendar size={12} /> {FREQUENCY_LABEL[d.frequencyGoal] ?? d.frequencyGoal}
                            </b>
                        </div>
                    )}
                    {d.startedAt && (
                        <div>
                            <span className="detail-label">Started</span>
                            <b>{displayDate(d.startedAt, { month: "short", day: "numeric", year: "numeric" })}</b>
                        </div>
                    )}
                </div>
            </section>

            {/* ─── Next action highlight ─── */}
            {d.nextAction && (
                <section className="detail-block hobby-next-action">
                    <h3>Next action</h3>
                    <p className="hobby-next-action-text">→ {d.nextAction}</p>
                </section>
            )}
            {/* ─── Consistency indicator (Round 5) ─── */}
            {showConsistency && (() => {
                const consistency = getHobbyConsistency(item);
                if (consistency.status === "no-goal") return null;

                const label = {
                    "on-track": "On track",
                    "above": "Ahead of goal",
                    "below": "Falling behind",
                }[consistency.status];

                const tone = {
                    "on-track": "success",
                    "above": "info",
                    "below": "warn",
                }[consistency.status];

                return (
                    <section className={`detail-block hobby-consistency hobby-consistency-${tone}`}>
                        <div className="hobby-consistency-inner">
                            <div>
                                <span className="detail-label">Consistency (last 30 days)</span>
                                <b className="hobby-consistency-title">{label}</b>
                            </div>
                            <div className="hobby-consistency-numbers">
                                <div>
                                    <b>{consistency.actualPerMonth}</b>
                                    <small>actual</small>
                                </div>
                                <div className="hobby-consistency-divider">/</div>
                                <div>
                                    <b>{consistency.targetPerMonth}</b>
                                    <small>target</small>
                                </div>
                            </div>
                        </div>
                        <div className="hobby-consistency-bar">
                            <div
                                className={`hobby-consistency-fill hobby-consistency-fill-${tone}`}
                                style={{ width: `${Math.min(100, consistency.ratio * 100).toFixed(0)}%` }}
                            />
                        </div>
                    </section>
                );
            })()}
            {/* ─── Practice stats + heatmap ─── */}
            {(streak > 0 || totalHours || practiceLog.length > 0) && (
                <section className="detail-block">
                    <h3>Practice</h3>
                    <div className="hobby-practice-stats">
                        {streak > 0 && (
                            <div className="hobby-practice-stat">
                                <Flame size={14} className="hobby-stat-icon-streak" />
                                <div>
                                    <b>{streak}d</b>
                                    <small>current streak</small>
                                </div>
                            </div>
                        )}
                        {totalHours && (
                            <div className="hobby-practice-stat">
                                <Clock size={14} />
                                <div>
                                    <b>{totalHours}h</b>
                                    <small>total invested</small>
                                </div>
                            </div>
                        )}
                        <div className="hobby-practice-stat">
                            <div>
                                <b>{practiceLog.length}</b>
                                <small>total sessions</small>
                            </div>
                        </div>
                        {avgSessionMinutes && (
                            <div className="hobby-practice-stat">
                                <div>
                                    <b>{avgSessionMinutes}min</b>
                                    <small>avg session</small>
                                </div>
                            </div>
                        )}
                        {avgQuality && (
                            <div className="hobby-practice-stat">
                                <Star size={14} />
                                <div>
                                    <b>{avgQuality.toFixed(1)}/5</b>
                                    <small>avg quality</small>
                                </div>
                            </div>
                        )}
                        {daysSince !== null && (
                            <div className="hobby-practice-stat">
                                <div>
                                    <b>{daysSince === 0 ? "Today" : `${daysSince}d`}</b>
                                    <small>last practiced</small>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Heatmap */}
                    {practiceLog.length > 0 && (
                        <div className="hobby-heatmap-wrap">
                            <div className="hobby-heatmap-toggle-row">
                                <button
                                    className={`hobby-heatmap-toggle ${heatmapWeeks === 26 ? "is-active" : ""}`}
                                    onClick={() => setHeatmapWeeks(26)}
                                >
                                    6 months
                                </button>
                                <button
                                    className={`hobby-heatmap-toggle ${heatmapWeeks === 52 ? "is-active" : ""}`}
                                    onClick={() => setHeatmapWeeks(52)}
                                >
                                    Full year
                                </button>
                            </div>
                            <ActivityHeatmap item={item} weeks={heatmapWeeks} tone="rose" />
                        </div>
                    )}
                </section>
            )}

            {/* ─── Achievements ─── */}
            {localAchievements.length > 0 && (
                <section className="detail-block">
                    <h3>
                        Achievements{" "}
                        <em className="detail-count">
                            {achievementsDone}/{localAchievements.length}
                        </em>
                    </h3>
                    <ul className="hobby-achievements">
                        {localAchievements.map((a, i) => (
                            <li key={a.id ?? i} className={a.done ? "is-done" : ""}>
                                <button
                                    type="button"
                                    className="hobby-achievement-check"
                                    onClick={() => toggleAchievement(a.id)}
                                    disabled={togglingId === a.id}
                                    aria-label={a.done ? "Mark as not done" : "Mark as done"}
                                    title={a.done ? "Click to uncheck" : "Click to mark as achieved"}
                                >
                                    {a.done && <Check size={11} />}
                                </button>
                                <span className="hobby-achievement-text">{a.text}</span>
                                {a.date && (
                                    <em className="hobby-achievement-date">
                                        {displayDate(a.date, { month: "short", day: "numeric", year: "numeric" })}
                                    </em>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {/* ─── Photos ─── */}
            {photos.length > 0 && (
                <section className="detail-block">
                    <h3>Photos</h3>
                    <div className="hobby-photos-grid">
                        {photos.map((url, i) => (
                            <button
                                key={i}
                                className="hobby-photo-thumb"
                                onClick={() => setLightboxPhoto(url)}
                            >
                                <img src={url} alt={`Hobby photo ${i + 1}`} loading="lazy" />
                            </button>
                        ))}
                    </div>
                    <small className="detail-muted" style={{ display: "block", marginTop: 8 }}>
                        💡 Add proper file attachments in the section below.
                    </small>
                </section>
            )}

            {/* ─── Equipment ─── */}
            {equipment.length > 0 && (
                <section className="detail-block">
                    <h3>
                        <Wrench size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                        Equipment / gear
                    </h3>
                    <ul className="hobby-equipment-list">
                        {equipment.map((eq, i) => (
                            <li key={i}>{eq}</li>
                        ))}
                    </ul>
                </section>
            )}

            {/* ─── Cost breakdown (Round 5 enhancement) ─── */}
            {(() => {
                const cost = getCostBreakdown(item);
                if (cost.total === 0) return null;

                return (
                    <section className="detail-block">
                        <h3>
                            <Coins size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                            Spending
                        </h3>
                        <div className="hobby-cost-summary">
                            <div>
                                <span className="detail-label">Total invested</span>
                                <b>{formatMoney(cost.total, "INR")}</b>
                            </div>
                            {cost.manual > 0 && (
                                <div>
                                    <span className="detail-label">Lump-sum / gear</span>
                                    <b>{formatMoney(cost.manual, "INR")}</b>
                                </div>
                            )}
                            {cost.fromLog > 0 && (
                                <div>
                                    <span className="detail-label">
                                        Per-session (×{cost.sessionsWithCost})
                                    </span>
                                    <b>{formatMoney(cost.fromLog, "INR")}</b>
                                </div>
                            )}
                            {totalHours && cost.total > 0 && (
                                <div>
                                    <span className="detail-label">Cost per hour</span>
                                    <b>{formatMoney((cost.total / Number(totalHours)).toFixed(0), "INR")}</b>
                                </div>
                            )}
                        </div>
                    </section>
                );
            })()}

            {/* ─── Reminder ─── */}
            {d.reminderDate && (
                <section className="detail-block">
                    <h3>Upcoming reminder</h3>
                    <div className="hobby-reminder">
                        <Calendar size={14} />
                        <b>{displayDate(d.reminderDate, { weekday: "short", month: "short", day: "numeric" })}</b>
                        {d.reminderNote && <span>· {d.reminderNote}</span>}
                    </div>
                </section>
            )}
            {/* ─── Time invested chart (Round 5) ─── */}
            {getTotalPracticeMinutes(item) > 0 && (
                <section className="detail-block">
                    <h3>Time invested</h3>
                    <TimeInvestedChart item={item} months={6} tone="rose" />
                </section>
            )}

            {/* ─── Practice log (with cost display) ─── */}
            {practiceLog.length > 0 && (
                <section className="detail-block">
                    <h3>Practice log</h3>
                    <div className="hobby-practice-log">
                        {[...practiceLog]
                            .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
                            .slice(0, 30)
                            .map((entry, i) => (
                                <div key={i} className="hobby-practice-entry">
                                    <div className="hobby-practice-entry-date">
                                        <span>{entry.date}</span>
                                        {entry.durationMinutes && (
                                            <em>
                                                <Clock size={9} /> {entry.durationMinutes}m
                                            </em>
                                        )}
                                        {entry.cost > 0 && (
                                            <em className="hobby-practice-entry-cost">
                                                <Coins size={9} /> ₹{entry.cost}
                                            </em>
                                        )}
                                    </div>
                                    <div className="hobby-practice-entry-body">
                                        <p className="hobby-practice-entry-note">{entry.note}</p>
                                        <div className="hobby-practice-entry-meta">
                                            {entry.quality > 0 && (
                                                <span className="hobby-practice-entry-quality">
                                                    {[1, 2, 3, 4, 5].map((n) => (
                                                        <Star
                                                            key={n}
                                                            size={9}
                                                            fill={n <= entry.quality ? "currentColor" : "none"}
                                                        />
                                                    ))}
                                                </span>
                                            )}
                                            {entry.stat && (
                                                <em className="hobby-practice-stat-chip">{entry.stat}</em>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        {practiceLog.length > 30 && (
                            <p className="detail-muted hobby-practice-more">
                                + {practiceLog.length - 30} earlier sessions
                            </p>
                        )}
                    </div>
                </section>
            )}

            {/* ─── Note ─── */}
            {item.note && (
                <section className="detail-block">
                    <h3>Why this matters</h3>
                    <p className="detail-prose">{item.note}</p>
                </section>
            )}

            {/* ─── Linked items (skills, people, media, wishlist) ─── */}
            <LinkedItemsList itemId={item.id} title="Linked items" />

            {/* ─── Lightbox for photos ─── */}
            {lightboxPhoto && (
                <div
                    className="hobby-lightbox"
                    onClick={() => setLightboxPhoto(null)}
                >
                    <img src={lightboxPhoto} alt="Photo" />
                    <button
                        className="hobby-lightbox-close"
                        onClick={() => setLightboxPhoto(null)}
                    >
                        ✕
                    </button>
                </div>
            )}
        </div>
    );
}