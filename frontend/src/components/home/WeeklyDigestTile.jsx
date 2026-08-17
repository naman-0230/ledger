import { CheckCircle2, Film, GraduationCap, Heart, KeyRound, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";
import { computeWeeklyDigest } from "../../lib/digest";
import { MOOD_OPTIONS } from "../../lib/constants";
import { formatMoney, lsGet, lsSet } from "../../lib/utils";
import { sectionConfigs } from "../../lib/sections";

const DISMISSED_KEY = "daybook-digest-dismissed";

export default function WeeklyDigestTile({ items, checkins }) {
  const digest = computeWeeklyDigest(items, checkins);
  const [dismissed, setDismissed] = useState(() => lsGet(DISMISSED_KEY) === digest.weekOf);

  if (dismissed) return null;

   const isMeaningful =
    digest.tasksCompleted > 0 ||
    digest.habitCheckins > 0 ||
    digest.itemsCreated > 0 ||
    digest.mediaFinished > 0 ||
    digest.practiceSessions > 0 ||
    digest.newVocab > 0 ||
    digest.cardsMastered > 0 ||
    digest.hobbySessions > 0 ||
    digest.peopleInteractions > 0 ||
    digest.peopleBirthdaysInWindow?.length > 0 ||
    digest.wishlistAdded > 0 ||
    digest.wishlistReceived > 0 ||
    digest.tripsPlanned > 0 ||
    digest.tripsFinished > 0 ||
    digest.vaultExpiringInWindow > 0 ||
    digest.vaultAdded > 0;
  if (!isMeaningful) return null;

  function dismiss() {
    lsSet(DISMISSED_KEY, digest.weekOf);
    setDismissed(true);
  }

  const moodInfo = digest.moodAverage
    ? MOOD_OPTIONS.reduce((closest, m) =>
        Math.abs(m.value - digest.moodAverage) < Math.abs(closest.value - digest.moodAverage)
          ? m
          : closest,
      )
    : null;

  return (
    <section className="digest-tile">
      <button className="digest-dismiss" onClick={dismiss} aria-label="Dismiss digest">
        <X size={13} />
      </button>

      <div className="digest-head">
        <span className="eyebrow">Week of {digest.weekOfLabel}</span>
        <h2>
          A quiet <i>recap</i> of the week.
        </h2>
      </div>

      <div className="digest-stats">
        {digest.tasksCompleted > 0 && (
          <div className="digest-stat">
            <CheckCircle2 size={15} />
            <div>
              <b>{digest.tasksCompleted}</b>
              <small>task{digest.tasksCompleted === 1 ? "" : "s"} done</small>
            </div>
          </div>
        )}
        {digest.habitCheckins > 0 && (
          <div className="digest-stat">
            <TrendingUp size={15} />
            <div>
              <b>{digest.habitCheckins}</b>
              <small>habit check-in{digest.habitCheckins === 1 ? "" : "s"}</small>
            </div>
          </div>
        )}
        {digest.itemsCreated > 0 && (
          <div className="digest-stat">
            <Sparkles size={15} />
            <div>
              <b>{digest.itemsCreated}</b>
              <small>new entr{digest.itemsCreated === 1 ? "y" : "ies"}</small>
            </div>
          </div>
        )}
        {(digest.tripsPlanned > 0 || digest.tripsFinished > 0) && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished + digest.tripsPlanned}</b>
              <small>travel activity</small>
            </div>
          </div>
        )}
          {digest.mediaFinished > 0 && (
          <div className="digest-stat">
            <Film size={15} />
            <div>
              <b>{digest.mediaFinished}</b>
              <small>media finished</small>
            </div>
          </div>
        )}
                {(digest.practiceSessions > 0 || digest.cookCount > 0) && (
          <div className="digest-stat">
            <GraduationCap size={15} />
            <div>
              <b>{digest.practiceSessions + digest.cookCount}</b>
              <small>
                {digest.practiceHours ? `${digest.practiceHours}h practice` : "sessions"}
              </small>
            </div>
          </div>
        )}
        {digest.hobbySessions > 0 && (
          <div className="digest-stat">
            <Heart size={15} />
            <div>
              <b>{digest.hobbySessions}</b>
              <small>
                {digest.hobbyHours ? `${digest.hobbyHours}h hobbies` : "hobby sessions"}
              </small>
            </div>
          </div>
        )}
                {digest.peopleInteractions > 0 && (
          <div className="digest-stat">
            <Users size={15} />
            <div>
              <b>{digest.peopleInteractions}</b>
              <small>interactions</small>
            </div>
          </div>
        )}
                {(digest.wishlistAdded > 0 || digest.wishlistReceived > 0) && (
          <div className="digest-stat">
            <ShoppingBag size={15} />
            <div>
              <b>{digest.wishlistAdded + digest.wishlistReceived}</b>
              <small>wishlist activity</small>
            </div>
          </div>
        )}
        {(digest.moneyEarned > 0 || digest.moneySpent > 0) && (
          <div className="digest-stat">
            <span className="digest-money-glyph">$</span>
            <div>
              <b>
                {formatMoney(
                  (digest.moneyEarned - digest.moneySpent).toFixed(2),
                  digest.currency,
                )}
              </b>
              <small>net this week</small>
            </div>
          </div>
        )}
      </div>

      <div className="digest-body">
        {digest.topHabit && (
          <div className="digest-line">
            <span className="digest-icon">🌱</span>
            <p>
              Your most consistent habit was <b>{digest.topHabit.title}</b> —{" "}
              {digest.topHabit.count} time{digest.topHabit.count === 1 ? "" : "s"}.
            </p>
          </div>
        )}
          {digest.mediaBreakdown.length > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎬</span>
            <p>
              You finished{" "}
              {digest.mediaBreakdown.map((m, i) => (
                <span key={m.type}>
                  {i > 0 &&
                    (i === digest.mediaBreakdown.length - 1 ? " and " : ", ")}
                  <b>
                    {m.count} {m.type}
                    {m.count === 1 ? "" : "s"}
                  </b>
                </span>
              ))}{" "}
              this week.
            </p>
          </div>
        )}
                {digest.practiceSessions > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎯</span>
            <p>
              You logged <b>{digest.practiceSessions}</b> practice session
              {digest.practiceSessions === 1 ? "" : "s"}
              {digest.practiceHours && (
                <>
                  {" — "}
                  <b>{digest.practiceHours} hours</b> total
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.newVocab > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🔤</span>
            <p>
              Added <b>{digest.newVocab}</b> new word
              {digest.newVocab === 1 ? "" : "s"} to your vocabulary.
            </p>
          </div>
        )}

        {digest.cardsMastered > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✨</span>
            <p>
              Mastered <b>{digest.cardsMastered}</b> card
              {digest.cardsMastered === 1 ? "" : "s"} this week.
            </p>
          </div>
        )}

        {digest.knowledgeTouched > 0 && (
          <div className="digest-line">
            <span className="digest-icon">📚</span>
            <p>
              Explored <b>{digest.knowledgeTouched}</b> knowledge topic
              {digest.knowledgeTouched === 1 ? "" : "s"}.
            </p>
          </div>
        )}

        {digest.tripsFinished > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✈️</span>
            <p>
              Returned from <b>{digest.tripsFinished}</b> trip
              {digest.tripsFinished === 1 ? "" : "s"}
              {digest.travelDestinations.length > 0 && (
                <>
                  {": "}
                  <b>{digest.travelDestinations.join(", ")}</b>
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.tripsPlanned > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🗺️</span>
            <p>
              Started planning <b>{digest.tripsPlanned}</b> new trip
              {digest.tripsPlanned === 1 ? "" : "s"}.
            </p>
          </div>
        )}

        {digest.vaultExpiringSoon > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🔐</span>
            <p>
              <b>{digest.vaultExpiringSoon}</b> vault item
              {digest.vaultExpiringSoon === 1 ? "" : "s"} expiring within 60 days.
            </p>
          </div>
        )}

        {digest.vaultCurrentlyExpired > 0 && (
          <div className="digest-line">
            <span className="digest-icon">⚠️</span>
            <p>
              <b>{digest.vaultCurrentlyExpired}</b> vault item
              {digest.vaultCurrentlyExpired === 1 ? " has" : "s have"} expired
              — check your documents.
            </p>
          </div>
        )}

        {digest.hobbySessions > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎨</span>
            <p>
              <b>{digest.hobbySessions}</b> hobby session
              {digest.hobbySessions === 1 ? "" : "s"} across{" "}
              <b>{digest.hobbyContributors}</b> hobb
              {digest.hobbyContributors === 1 ? "y" : "ies"}
              {digest.topHobby && (
                <>
                  {" — most on "}
                  <b>{digest.topHobby.title}</b>
                </>
              )}
              .
            </p>
          </div>
        )}

                {digest.peopleInteractions > 0 && (
          <div className="digest-line">
            <span className="digest-icon">💬</span>
            <p>
              <b>{digest.peopleInteractions}</b> interaction
              {digest.peopleInteractions === 1 ? "" : "s"} across{" "}
              <b>{digest.peopleContacted}</b>{" "}
              {digest.peopleContacted === 1 ? "person" : "people"}.
            </p>
          </div>
        )}

        {digest.peopleBirthdaysInWindow?.length > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎂</span>
            <p>
              Birthday{digest.peopleBirthdaysInWindow.length === 1 ? "" : "s"} this week:{" "}
              <b>{digest.peopleBirthdaysInWindow.join(", ")}</b>.
            </p>
          </div>
        )}
                {digest.wishlistReceived > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🛍️</span>
            <p>
              You received <b>{digest.wishlistReceived}</b> item
              {digest.wishlistReceived === 1 ? "" : "s"} from your wishlist
              {digest.wishlistSpent > 0 && (
                <>
                  {" — "}
                  <b>
                    {formatMoney(
                      digest.wishlistSpent.toFixed(2),
                      digest.wishlistCurrency,
                    )}
                  </b>{" "}
                  spent
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.wishlistAdded > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✨</span>
            <p>
              Added <b>{digest.wishlistAdded}</b> new item
              {digest.wishlistAdded === 1 ? "" : "s"} to your wishlist.
            </p>
          </div>
        )}

        {digest.wishlistDropped > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🗑️</span>
            <p>
              Removed <b>{digest.wishlistDropped}</b> wish
              {digest.wishlistDropped === 1 ? "" : "es"} — a win for restraint.
            </p>
          </div>
        )}

        {digest.reflectionsWritten > 0 && moodInfo && (
          <div className="digest-line">
            <span className="digest-icon">{moodInfo.emoji}</span>
            <p>
              You reflected {digest.reflectionsWritten} time
              {digest.reflectionsWritten === 1 ? "" : "s"} — mood was{" "}
              <b>{moodInfo.label.toLowerCase()}</b> on average.
            </p>
          </div>
        )}

        {digest.tasksAdded > digest.tasksCompleted && (
          <div className="digest-line">
            <span className="digest-icon">·</span>
            <p>
              You added <b>{digest.tasksAdded}</b> new task
              {digest.tasksAdded === 1 ? "" : "s"} —{" "}
              {digest.tasksAdded - digest.tasksCompleted} still open.
            </p>
          </div>
        )}

        {digest.entriesBySection.length > 0 && (
          <div className="digest-sections">
            <small className="digest-sections-label">Where you spent time</small>
            <div className="digest-section-chips">
              {digest.entriesBySection.map(({ section, count }) => {
                const config = sectionConfigs[section];
                return (
                  <span
                    key={section}
                    className={`digest-chip tone-${config?.tone ?? "slate"}-soft`}
                  >
                    {config?.label ?? section}
                    <em>{count}</em>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}