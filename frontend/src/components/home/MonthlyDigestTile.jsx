import { CheckCircle2, DollarSign, Film, GraduationCap, Heart, KeyRound, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";
import { computeMonthlyDigest } from "../../lib/digest";
import { formatMoney, lsGet, lsSet } from "../../lib/utils";
import { sectionConfigs } from "../../lib/sections";


const DISMISSED_KEY = "daybook-monthly-digest-dismissed";

export default function MonthlyDigestTile({ items, checkins }) {
  const today = new Date();
  const dayOfMonth = today.getDate();

  // Only show on the 1st–7th of the month (the "look back" window)
  if (dayOfMonth > 7) return null;

  // Digest is for the PREVIOUS month
  const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);
  const digest = computeMonthlyDigest(items, checkins, prevMonth);

  const [dismissed, setDismissed] = useState(
    () => lsGet(DISMISSED_KEY) === digest.monthOf,
  );

  if (dismissed) return null;

  // Skip if the month was empty
 const isMeaningful =
    digest.tasksCompleted > 0 ||
    digest.habitCheckins > 0 ||
    digest.itemsCreated > 0 ||
    digest.mediaFinished > 0 ||
    digest.practiceSessions > 0 ||
    digest.newVocab > 0 ||
    digest.hobbySessions > 0 ||
    digest.peopleInteractions > 0 ||
    digest.wishlistAdded > 0 ||
    digest.wishlistReceived > 0 ||
    digest.tripsFinished > 0 ||
    digest.tripsPlanned > 0 ||
    digest.vaultExpiringInWindow > 0 ||
    digest.vaultAdded > 0;

  if (!isMeaningful) return null;

  function dismiss() {
    lsSet(DISMISSED_KEY, digest.monthOf);
    setDismissed(true);
  }

  const netMoney = digest.moneyEarned - digest.moneySpent;

  return (
    <section className="digest-tile monthly-digest">
      <button className="digest-dismiss" onClick={dismiss} aria-label="Dismiss">
        <X size={13} />
      </button>

      <div className="digest-head">
        <span className="eyebrow">Looking back · {digest.monthLabel}</span>
        <h2>
          The <i>month</i> in a glance.
        </h2>
      </div>

      <div className="digest-stats">
        {digest.tasksCompleted > 0 && (
          <div className="digest-stat">
            <CheckCircle2 size={15} />
            <div>
              <b>{digest.tasksCompleted}</b>
              <small>tasks done</small>
            </div>
          </div>
        )}
        {digest.habitCheckins > 0 && (
          <div className="digest-stat">
            <TrendingUp size={15} />
            <div>
              <b>{digest.habitCheckins}</b>
              <small>habit check-ins</small>
            </div>
          </div>
        )}
        {digest.itemsCreated > 0 && (
          <div className="digest-stat">
            <Sparkles size={15} />
            <div>
              <b>{digest.itemsCreated}</b>
              <small>new entries</small>
            </div>
          </div>
        )}
        {digest.tripsFinished > 0 && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished}</b>
              <small>trip{digest.tripsFinished === 1 ? "" : "s"}</small>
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
              <small>practice sessions</small>
            </div>
          </div>
        )}
        {digest.hobbySessions > 0 && (
          <div className="digest-stat">
            <Heart size={15} />
            <div>
              <b>{digest.hobbySessions}</b>
              <small>hobby sessions</small>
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
              <b>{digest.wishlistReceived}</b>
              <small>wishlist items received</small>
            </div>
          </div>
        )}
        {(digest.moneyEarned > 0 || digest.moneySpent > 0) && (
          <div className="digest-stat">
            <DollarSign size={15} />
            <div>
              <b>{formatMoney(netMoney.toFixed(2), digest.currency)}</b>
              <small>net</small>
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
              {digest.topHabit.count} check-in{digest.topHabit.count === 1 ? "" : "s"}.
            </p>
          </div>
        )}

        {digest.topCategory && (
          <div className="digest-line">
            <span className="digest-icon">💸</span>
            <p>
              You spent most on <b>{digest.topCategory.name}</b>:{" "}
              <b>{formatMoney(digest.topCategory.total.toFixed(2), digest.currency)}</b>.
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
              this month.
            </p>
          </div>
        )}

                {digest.practiceSessions > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎯</span>
            <p>
              <b>{digest.practiceSessions}</b> practice session
              {digest.practiceSessions === 1 ? "" : "s"}
              {digest.practiceHours && ` (${digest.practiceHours}h)`}
              {digest.skillsWorkedOn > 0 && (
                <>
                  {" across "}
                  <b>{digest.skillsWorkedOn}</b> skill
                  {digest.skillsWorkedOn === 1 ? "" : "s"}
                </>
              )}
              .
            </p>
          </div>
        )}
        {digest.tripsFinished > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✈️</span>
            <p>
              Returned from <b>{digest.tripsFinished}</b> trip
              {digest.tripsFinished === 1 ? "" : "s"}
              {digest.travelDaysAbroad > 0 && (
                <>
                  {" — "}
                  <b>{digest.travelDaysAbroad}</b> day
                  {digest.travelDaysAbroad === 1 ? "" : "s"} away
                </>
              )}
              {digest.travelSpent > 0 && (
                <>
                  {", spent "}
                  <b>
                    {formatMoney(
                      digest.travelSpent.toFixed(2),
                      digest.travelSpentCurrency,
                    )}
                  </b>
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
              {digest.tripsPlanned === 1 ? "" : "s"} this month.
            </p>
          </div>
        )}

        {(digest.vaultExpiringSoon > 0 || digest.vaultCurrentlyExpired > 0) && (
          <div className="digest-line">
            <span className="digest-icon">🔐</span>
            <p>
              Vault status:{" "}
              {digest.vaultExpiringSoon > 0 && (
                <>
                  <b>{digest.vaultExpiringSoon}</b> expiring soon
                </>
              )}
              {digest.vaultExpiringSoon > 0 && digest.vaultCurrentlyExpired > 0 && " · "}
              {digest.vaultCurrentlyExpired > 0 && (
                <>
                  <b>{digest.vaultCurrentlyExpired}</b> expired
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.hobbySessions > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🎨</span>
            <p>
              <b>{digest.hobbySessions}</b> hobby session
              {digest.hobbySessions === 1 ? "" : "s"}
              {digest.hobbyHours && ` (${digest.hobbyHours}h)`}
              {" across "}
              <b>{digest.hobbyContributors}</b> hobb
              {digest.hobbyContributors === 1 ? "y" : "ies"}
              {digest.topHobby && (
                <>
                  {". Most consistent: "}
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
              {digest.peopleInteractions === 1 ? "" : "s"} with{" "}
              <b>{digest.peopleContacted}</b>{" "}
              {digest.peopleContacted === 1 ? "person" : "people"}.
            </p>
          </div>
        )}

        {digest.peopleNew > 0 && (
          <div className="digest-line">
            <span className="digest-icon">👋</span>
            <p>
              Added <b>{digest.peopleNew}</b> new{" "}
              {digest.peopleNew === 1 ? "person" : "people"} to your circle.
            </p>
          </div>
        )}
                {digest.wishlistReceived > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🛍️</span>
            <p>
              Received <b>{digest.wishlistReceived}</b> wishlist item
              {digest.wishlistReceived === 1 ? "" : "s"}
              {digest.wishlistSpent > 0 && (
                <>
                  {" ("}
                  <b>
                    {formatMoney(
                      digest.wishlistSpent.toFixed(2),
                      digest.wishlistCurrency,
                    )}
                  </b>
                  {")"}
                </>
              )}
              . Added <b>{digest.wishlistAdded}</b>. Dropped{" "}
              <b>{digest.wishlistDropped}</b>.
            </p>
          </div>
        )}

        {digest.wishlistCurrentValue > 0 && (
          <div className="digest-line">
            <span className="digest-icon">💭</span>
            <p>
              Currently wanting <b>{digest.wishlistCurrentWanting}</b> item
              {digest.wishlistCurrentWanting === 1 ? "" : "s"} worth{" "}
              <b>
                {formatMoney(
                  digest.wishlistCurrentValue.toFixed(2),
                  digest.wishlistCurrency,
                )}
              </b>
              .
            </p>
          </div>
        )}

        {digest.peopleStaleCount > 0 && (
          <div className="digest-line">
            <span className="digest-icon">⚠️</span>
            <p>
              <b>{digest.peopleStaleCount}</b>{" "}
              {digest.peopleStaleCount === 1 ? "person is" : "people are"} overdue for a check-in.
            </p>
          </div>
        )}

        {digest.newHobbies > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🌱</span>
            <p>
              Started <b>{digest.newHobbies}</b> new hobb
              {digest.newHobbies === 1 ? "y" : "ies"} this month.
            </p>
          </div>
        )}

        {(digest.newVocab > 0 || digest.cardsMastered > 0) && (
          <div className="digest-line">
            <span className="digest-icon">🔤</span>
            <p>
              {digest.newVocab > 0 && (
                <>
                  <b>{digest.newVocab}</b> new word
                  {digest.newVocab === 1 ? "" : "s"} added
                </>
              )}
              {digest.newVocab > 0 && digest.cardsMastered > 0 && " · "}
              {digest.cardsMastered > 0 && (
                <>
                  <b>{digest.cardsMastered}</b> mastered
                </>
              )}
              .
            </p>
          </div>
        )}

        {digest.cookCount > 0 && (
          <div className="digest-line">
            <span className="digest-icon">🍳</span>
            <p>
              Cooked <b>{digest.cookCount}</b> time{digest.cookCount === 1 ? "" : "s"} this month.
            </p>
          </div>
        )}

        {digest.reflectionsWritten > 0 && (
          <div className="digest-line">
            <span className="digest-icon">✍️</span>
            <p>
              You reflected {digest.reflectionsWritten} time
              {digest.reflectionsWritten === 1 ? "" : "s"} this month.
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