import { CheckCircle2, DollarSign, Film, GraduationCap, Heart, KeyRound, Plane, ShoppingBag, Sparkles, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";
import { computeYearlyDigest } from "../../lib/digest";
import { formatMoney, lsGet, lsSet } from "../../lib/utils";

const DISMISSED_KEY = "daybook-yearly-digest-dismissed";

export default function YearlyDigestTile({ items, checkins }) {
  const today = new Date();
  const month = today.getMonth(); // 0 = Jan
  const dayOfMonth = today.getDate();

  // Only show in January
  if (month !== 0) return null;

  // Digest is for the PREVIOUS year
  const prevYear = new Date(today.getFullYear() - 1, 6, 15);
  const digest = computeYearlyDigest(items, checkins, prevYear);

  const [dismissed, setDismissed] = useState(
    () => lsGet(DISMISSED_KEY) === String(digest.year),
  );

  if (dismissed) return null;

  const isMeaningful =
    digest.tasksCompleted > 0 ||
    digest.habitCheckins > 0 ||
    digest.itemsCreated > 0 ||
    digest.hobbySessions > 0 ||
    digest.peopleInteractions > 0 ||
    digest.peopleNew > 0 ||
    digest.wishlistReceived > 0;

  if (!isMeaningful) return null;

  function dismiss() {
    lsSet(DISMISSED_KEY, String(digest.year));
    setDismissed(true);
  }

  const netMoney = digest.moneyEarned - digest.moneySpent;

  return (
    <section className="digest-tile yearly-digest">
      <button className="digest-dismiss" onClick={dismiss} aria-label="Dismiss">
        <X size={13} />
      </button>

      <div className="digest-head">
        <span className="eyebrow">Your year · {digest.year}</span>
        <h2>
          <i>{digest.year}</i>, in numbers.
        </h2>
      </div>

      <div className="digest-stats yearly-stats">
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
              <small>total entries</small>
            </div>
          </div>
        )}
       {digest.tripsFinished > 0 && (
          <div className="digest-stat">
            <Plane size={15} />
            <div>
              <b>{digest.tripsFinished}</b>
              <small>trips completed</small>
            </div>
          </div>
        )}

        {digest.travelDaysAbroad > 0 && (
          <div className="digest-stat">
            <div>
              <b>{digest.travelDaysAbroad}</b>
              <small>days abroad</small>
            </div>
          </div>
        )}

        {digest.travelAllTimeCountries > 0 && (
          <div className="digest-stat">
            <div>
              <b>{digest.travelAllTimeCountries}</b>
              <small>countries visited (all-time)</small>
            </div>
          </div>
        )}

        {digest.vaultTotal > 0 && (
          <div className="digest-stat">
            <KeyRound size={15} />
            <div>
              <b>{digest.vaultTotal}</b>
              <small>vault items tracked</small>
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
        {digest.wishlistReceived > 0 && (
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
              <small>net for the year</small>
            </div>
          </div>
        )}
      </div>

           {(digest.topHabits.length > 0 ||
        digest.mediaBreakdown?.length > 0 ||
        digest.practiceSessions > 0 ||
        digest.newVocab > 0 ||
        digest.hobbySessions > 0 ||
        digest.peopleInteractions > 0 ||
        digest.wishlistReceived > 0 ||
        digest.tripsFinished > 0 ||
        digest.vaultExpiringSoon > 0) && (
        <div className="digest-body">
          {digest.topHabits.length > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🌱</span>
              <p>
                Your top habits were{" "}
                {digest.topHabits.map((h, i) => (
                  <span key={i}>
                    {i > 0 && (i === digest.topHabits.length - 1 ? ", and " : ", ")}
                    <b>{h.title}</b> ({h.count})
                  </span>
                ))}
                .
              </p>
            </div>
          )}

          {digest.mediaBreakdown?.length > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🎬</span>
              <p>
                You finished{" "}
                {digest.mediaBreakdown.map((m, i) => (
                  <span key={m.type}>
                    {i > 0 &&
                      (i === digest.mediaBreakdown.length - 1 ? ", and " : ", ")}
                    <b>
                      {m.count} {m.type}
                      {m.count === 1 ? "" : "s"}
                    </b>
                  </span>
                ))}{" "}
                across the year.
              </p>
            </div>
          )}

          {digest.practiceSessions > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🎯</span>
              <p>
                Logged <b>{digest.practiceSessions}</b> practice sessions
                {digest.practiceHours && (
                  <>
                    {" — "}
                    <b>{digest.practiceHours} hours</b>
                  </>
                )}
                {" total, across "}
                <b>{digest.skillsWorkedOn}</b> skill
                {digest.skillsWorkedOn === 1 ? "" : "s"}.
              </p>
            </div>
          )}

          {digest.tripsFinished > 0 && (
            <div className="digest-line">
              <span className="digest-icon">✈️</span>
              <p>
                Completed <b>{digest.tripsFinished}</b> trip
                {digest.tripsFinished === 1 ? "" : "s"} across{" "}
                <b>{digest.travelCountries}</b> countr
                {digest.travelCountries === 1 ? "y" : "ies"}
                {digest.travelDaysAbroad > 0 && (
                  <>
                    {" — "}
                    <b>{digest.travelDaysAbroad}</b> days abroad
                  </>
                )}
                {digest.travelSpent > 0 && (
                  <>
                    {", "}
                    <b>
                      {formatMoney(
                        digest.travelSpent.toFixed(2),
                        digest.travelSpentCurrency,
                      )}
                    </b>{" "}
                    spent
                  </>
                )}
                .
              </p>
            </div>
          )}

          {digest.vaultExpiringSoon > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🔐</span>
              <p>
                <b>{digest.vaultExpiringSoon}</b> document
                {digest.vaultExpiringSoon === 1 ? "" : "s"} or policies expiring
                soon — review your vault.
              </p>
            </div>
          )}

          {digest.hobbySessions > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🎨</span>
              <p>
                <b>{digest.hobbySessions}</b> hobby sessions across{" "}
                <b>{digest.hobbyContributors}</b> hobb
                {digest.hobbyContributors === 1 ? "y" : "ies"}
                {digest.hobbyHours && (
                  <>
                    {" — "}
                    <b>{digest.hobbyHours} hours</b>
                  </>
                )}
                {digest.topHobby && (
                  <>
                    {". Your most consistent: "}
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
                <b>{digest.peopleInteractions}</b> logged interactions with{" "}
                <b>{digest.peopleContacted}</b>{" "}
                {digest.peopleContacted === 1 ? "person" : "people"} this year.
              </p>
            </div>
          )}

          {digest.peopleNew > 0 && (
            <div className="digest-line">
              <span className="digest-icon">👋</span>
              <p>
                Added <b>{digest.peopleNew}</b> new{" "}
                {digest.peopleNew === 1 ? "person" : "people"} to your life this year.
              </p>
            </div>
          )}

          {digest.wishlistReceived > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🛍️</span>
              <p>
                <b>{digest.wishlistReceived}</b> wishlist items received this year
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
                . Added <b>{digest.wishlistAdded}</b>, dropped{" "}
                <b>{digest.wishlistDropped}</b>.
              </p>
            </div>
          )}

          {digest.newVocab > 0 && (
            <div className="digest-line">
              <span className="digest-icon">🔤</span>
              <p>
                Added <b>{digest.newVocab}</b> word
                {digest.newVocab === 1 ? "" : "s"} to your vocabulary this year.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}