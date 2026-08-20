import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Pencil,
  Pin,
  Share2,
  Trash2,
  Target,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { getFocusedGoalId, setFocusedGoalId } from "../../lib/personal";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { sectionConfigs } from "../../lib/sections";
import { displayDate, formatMoney, titleCase, tripSpent } from "../../lib/utils";

import { useSetting } from "../../hooks/useSettings";
import AttachmentZone from "../shared/AttachmentZone";
import Button from "../shared/Button";
import StatusPill from "../shared/StatusPill";

import CookingDetailBody from "./bodies/CookingDetailBody";
import TripDetailBody from "./bodies/TripDetailBody";
import PersonDetailBody from "./bodies/PersonDetailBody";
import ReflectionDetailBody from "./bodies/ReflectionDetailBody";
import GenericDetailBody from "./bodies/GenericDetailBody";
import ItemHistoryCard from "./ItemHistoryCard";
import GoalDetailBody from "./bodies/GoalDetailBody";
import DeleteForeverPopover from "../shared/DeleteForeverPopover";
import MediaDetailBody from "./bodies/MediaDetailBody";
import SkillDetailBody from "./bodies/SkillDetailBody";
import FlashcardDetailBody from "./bodies/FlashcardDetailBody";
import KnowledgeDetailBody from "./bodies/KnowledgeDetailBody";
import VocabularyDetailBody from "./bodies/VocabularyDetailBody";
import HobbyDetailBody from "./bodies/HobbyDetailBody";
import WishDetailBody from "./bodies/WishDetailBody";
import PackingDetailBody from "./bodies/PackingDetailBody";
import DocumentDetailBody from "./bodies/DocumentDetailBody";
import ItineraryDetailBody from "./bodies/ItineraryDetailBody";
import VaultDocumentDetailBody from "./bodies/VaultDocumentDetailBody";
import WarrantyDetailBody from "./bodies/WarrantyDetailBody";
import InsuranceDetailBody from "./bodies/InsuranceDetailBody";
import ExternalVaultDetailBody from "./bodies/ExternalVaultDetailBody";
import AiInlinePanel from "../shared/AiInlinePanel";

const API_URL = import.meta.env.VITE_API_URL;

export default function ItemDetail({ item: initialItem, relatedItems }) {
  const navigate = useNavigate();
  const [item, setItem] = useState(initialItem);
  const config = sectionConfigs[item.section];
  const Icon = config?.icon;
  const [busy, setBusy] = useState(false);
  const [deleteForeverOpen, setDeleteForeverOpen] = useState(false);
    const aiEnabled = useSetting("ai_enabled", true);

  async function refreshItem() {
    const res = await fetch(`${API_URL}/items/${item.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItem({
        ...data.item,
        createdAt:
          typeof data.item.createdAt === "string"
            ? data.item.createdAt
            : new Date(data.item.createdAt).toISOString(),
        updatedAt:
          typeof data.item.updatedAt === "string"
            ? data.item.updatedAt
            : new Date(data.item.updatedAt).toISOString(),
        lastRolledAt: data.item.lastRolledAt
          ? typeof data.item.lastRolledAt === "string"
            ? data.item.lastRolledAt
            : new Date(data.item.lastRolledAt).toISOString()
          : null,
      });
    }
  }

  async function pinToggle() {
    setBusy(true);
    await fetch(`${API_URL}/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !item.isPinned }),
    });
    await refreshItem();
    setBusy(false);
  }

  async function duplicate() {
    setBusy(true);
    const res = await fetch(`${API_URL}/items/duplicate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    });
    if (res.ok) {
      const { item: newItem } = await res.json();
      navigate(`/item/${newItem.id}`);
    } else {
      setBusy(false);
    }
  }

  async function archive() {
    setBusy(true);
    await fetch(`${API_URL}/items/${item.id}`, { method: "DELETE" });
    navigate("/");
  }

  async function share() {
    const url = `${window.location.origin}/item/${item.id}`;
    if (navigator.share) {
      await navigator.share({ title: item.title, url });
    } else {
      await navigator.clipboard.writeText(url);
    }
  }

    // ─── AI panel config (only shows for supported sections/types) ─────
  const aiConfig = (() => {
    const section = item.section;
    const type = item.type;

    const configs = {
      "grow:skill": {
        title: "AI Skill Coach",
        contextType: "skill",
        tone: "violet",
        suggestions: [
          { label: "Next step", prompt: `Based on my current progress and roadmap, what should I focus on next for "${item.title}"?` },
          { label: "Generate roadmap", prompt: `Generate a learning roadmap for "${item.title}" at my current level.` },
          { label: "Suggest milestones", prompt: `Suggest 3-5 specific milestones for "${item.title}".` },
          { label: "Resources", prompt: `Recommend courses/books/videos for "${item.title}".` },
          { label: "Practice debrief", prompt: `Help me reflect on my practice for "${item.title}". What patterns do you see?` },
        ],
      },
      "grow:knowledge": {
        title: "AI Tutor",
        contextType: "knowledge",
        tone: "violet",
        suggestions: [
          { label: "Expand threads", prompt: `Suggest new threads to explore for "${item.title}".` },
          { label: "Summarize learning", prompt: `Summarize what I've learned so far about "${item.title}" based on my notes and journal.` },
          { label: "Quiz me", prompt: `Generate 5 comprehension questions about "${item.title}" based on my notes.` },
          { label: "Next step", prompt: `What should I study next about "${item.title}"?` },
          { label: "Resources", prompt: `Recommend books, articles, or videos about "${item.title}".` },
        ],
      },
      "grow:vocabulary": {
        title: "Vocab Helper",
        contextType: "vocabulary",
        tone: "violet",
        suggestions: [
          { label: "Example sentences", prompt: `Generate 3 vivid example sentences using the word "${item.title}".` },
          { label: "Word family", prompt: `What words are related to "${item.title}"? Synonyms, antonyms, word family.` },
          { label: "Memory trick", prompt: `Give me a mnemonic or memory trick for remembering "${item.title}".` },
        ],
      },
      "grow:cooking": {
        title: "Culinary Advisor",
        contextType: "cooking",
        tone: "amber",
        suggestions: [
          { label: "Similar recipes", prompt: `Suggest recipes similar to "${item.title}" I might enjoy.` },
          { label: "Technique tips", prompt: `What cooking techniques should I practice for "${item.title}"?` },
          { label: "Variations", prompt: `Suggest interesting variations of "${item.title}".` },
        ],
      },
      "grow:flashcard": {
        title: "Study Helper",
        contextType: "flashcard",
        tone: "violet",
        suggestions: [
          { label: "Explain differently", prompt: `Explain the answer to this flashcard in a different way: "${item.title}"` },
          { label: "Related cards", prompt: `What related flashcards should I create alongside "${item.title}"?` },
        ],
      },
      "hobbies:hobby": {
        title: "Hobby Coach",
        contextType: "hobby",
        tone: "rose",
        suggestions: [
          { label: "Practice plan", prompt: `Suggest a focused practice session for "${item.title}".` },
          { label: "Progress check", prompt: `Analyze my progress on "${item.title}" and suggest what to focus on.` },
          { label: "Goal suggestion", prompt: `Based on my "${item.title}" history, suggest a realistic next goal.` },
          { label: "Equipment", prompt: `What equipment or gear would help me improve at "${item.title}"?` },
        ],
      },
      "travel:trip": {
        title: "Travel Planner",
        contextType: "trip",
        tone: "sky",
        suggestions: [
          { label: "Generate itinerary", prompt: `Create a day-by-day itinerary for my trip to "${item.title}".` },
          { label: "Packing list", prompt: `Generate a packing list for "${item.title}".` },
          { label: "Local tips", prompt: `What should I know about local culture, etiquette, and food for "${item.title}"?` },
          { label: "Budget estimate", prompt: `Estimate a daily budget for "${item.title}".` },
          { label: "Places to visit", prompt: `Suggest must-visit places for "${item.title}" based on my interests.` },
        ],
      },
    };

    const key = `${section}:${type}`;
    return configs[key] ?? null;
  })();

  return (
    <main className="detail-shell">
      <div className={`detail-hero tone-${config?.tone ?? "ink"}-soft`}>
          {/* atmospheric watermark */}
      {Icon && (
      <div className="detail-hero-watermark" aria-hidden="true">
        <Icon size={120} strokeWidth={1} />
      </div>
      )}
        <div className="detail-hero-inner">
          <button
            type="button"
            className="detail-back"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                window.location.href = "/";
              }
            }}
          >
            <ArrowLeft size={15} /> Back to hub
          </button>

          <div className="detail-eyebrow">
            {Icon && <Icon size={13} />}
            <span>{config?.label ?? titleCase(item.section)}</span>
            <em>·</em>
            <span>{titleCase(item.type)}</span>
          </div>

          <div className="detail-title-row">
            {item.section === "media" && item.details?.poster && (
              <img
                src={item.details.posterLarge ?? item.details.poster}
                alt={item.title}
                className="detail-hero-poster"
              />
            )}
            <h1 className="detail-title">{item.title}</h1>
          </div>

          <div className="detail-meta">
            <StatusPill
              tone={
                item.status === "finished" || item.status === "mastered"
                  ? "success"
                  : "neutral"
              }
            >
              {item.status}
            </StatusPill>
            {item.dueDate && (
              <span className="detail-date">
                {displayDate(item.dueDate, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
            {item.amount && (
              <span className="detail-amount">
                {formatMoney(item.amount, item.currency)}
              </span>
            )}
          </div>

          {item.tags.length > 0 && (
            <div className="detail-tags">
              {item.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/tags?tag=${encodeURIComponent(tag)}`}
                  className="detail-tag"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          <div className="detail-actions">
            <Button variant="outline" size="sm" onClick={pinToggle} disabled={busy}>
              <Pin size={13} /> {item.isPinned ? "Pinned" : "Pin to Home"}
            </Button>
            {item.type === "goal" && <FocusToggleButton item={item} />}
            <Button variant="outline" size="sm" onClick={duplicate} disabled={busy}>
              <Copy size={13} /> Duplicate
            </Button>
            <Button variant="outline" size="sm" onClick={share}>
              <Share2 size={13} /> Share
            </Button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate(`/?edit=${item.id}`)}
            >
              <Pencil size={13} /> Edit
            </button>
            <Button variant="ghost" size="sm" onClick={archive} disabled={busy}>
              <Trash2 size={13} /> Archive
            </Button>
            {item.section === "finance" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteForeverOpen(true)}
                disabled={busy}
                style={{ color: "var(--warn)" }}
              >
                <Trash2 size={13} /> Delete forever
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="detail-body">
        <div className="detail-main">
          {item.type === "cooking" && <CookingDetailBody item={item} />}
          {item.type === "trip" && (
            <TripDetailBody
              item={item}
              spent={tripSpent(item.id, relatedItems)}
              expenses={relatedItems.filter(
                (r) => r.details?.tripId === item.id,
              )}
            />
          )}
          {item.type === "person" && <PersonDetailBody item={item} />}
          {item.type === "weekly review" && <ReflectionDetailBody item={item} />}
          {item.type === "goal" && <GoalDetailBody item={item} />}
          {item.type === "skill" && <SkillDetailBody item={item} />}
          {item.type === "flashcard" && <FlashcardDetailBody item={item} />}
          {item.type === "knowledge" && <KnowledgeDetailBody item={item} />}
          {item.type === "vocabulary" && <VocabularyDetailBody item={item} />}
                    {item.type === "packing" && <PackingDetailBody item={item} />}
          {item.type === "document" && item.section === "travel" && (
            <DocumentDetailBody item={item} />
          )}
          {item.type === "itinerary" && <ItineraryDetailBody item={item} />}
                    {item.type === "document" && item.section === "vault" && (
            <VaultDocumentDetailBody item={item} />
          )}
          {item.type === "warranty" && item.section === "vault" && (
            <WarrantyDetailBody item={item} />
          )}
          {item.type === "insurance" && item.section === "vault" && (
            <InsuranceDetailBody item={item} />
          )}
          {item.type === "external" && item.section === "vault" && (
            <ExternalVaultDetailBody item={item} />
          )}
          {item.type === "hobby" && <HobbyDetailBody item={item} />}
          {item.section === "wishlist" && <WishDetailBody item={item} />}
          {item.section === "media" && <MediaDetailBody item={item} />}
                    {![
            "cooking",
            "trip",
            "person",
            "weekly review",
            "goal",
            "skill",
            "flashcard",
            "knowledge",
            "vocabulary",
            "hobby",
            "packing",
            "itinerary",
          ].includes(item.type) &&
            !(item.type === "document" && item.section === "travel") &&
            !(item.type === "document" && item.section === "vault") &&
            !(item.type === "warranty" && item.section === "vault") &&
            !(item.type === "insurance" && item.section === "vault") &&
            !(item.type === "external" && item.section === "vault") &&
            item.section !== "media" &&
            item.section !== "wishlist" && (
              <GenericDetailBody item={item} />
            )}

          <div className="detail-attachments-block">
            <AttachmentZone
              itemId={item.id}
              attachments={item.attachments ?? []}
              onUpdate={refreshItem}
            />
          </div>
        </div>

        <aside className="detail-side">
          <div className="detail-side-card">
            <h4>Metadata</h4>
            <dl>
              <dt>Created</dt>
              <dd>
                {displayDate(item.createdAt.slice(0, 10), {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </dd>
              <dt>Last updated</dt>
              <dd>
                {displayDate(item.updatedAt.slice(0, 10), {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </dd>
              <dt>Section</dt>
              <dd>{config?.label ?? item.section}</dd>
              <dt>Type</dt>
              <dd>{titleCase(item.type)}</dd>
            </dl>
          </div>

          {item.details?.link && (
            <div className="detail-side-card">
              <h4>Reference link</h4>
              <a
                href={item.details.link}
                target="_blank"
                rel="noreferrer"
                className="detail-external"
              >
                <ExternalLink size={12} /> Open
              </a>
            </div>
          )}

          <ItemHistoryCard itemId={item.id} />
          {aiConfig && aiEnabled && (
            <AiInlinePanel
              section={item.section}
              contextType={aiConfig.contextType}
              itemId={item.id}
              title={aiConfig.title}
              tone={aiConfig.tone}
              suggestions={aiConfig.suggestions}
              sidebar
            />
          )}
        </aside>
      </div>
      {deleteForeverOpen && (
        <DeleteForeverPopover
          title={`Delete "${item.title}" forever?`}
          message="This transaction will be permanently removed from your ledger and all calculations."
          onConfirm={async () => {
            try {
              await fetch(`${API_URL}/items/${item.id}/hard`, { method: "DELETE" });
              navigate("/");
            } catch {
              alert("Could not delete.");
            }
          }}
          onCancel={() => setDeleteForeverOpen(false)}
        />
      )}
    </main>
  );
}

function FocusToggleButton({ item }) {
  const isFocused = getFocusedGoalId() === item.id;
  const queryClient = useQueryClient();

  function toggle() {
    if (isFocused) {
      setFocusedGoalId(null);
    } else {
      setFocusedGoalId(item.id);
    }
    queryClient.invalidateQueries({ queryKey: ["items"] });
  }

  return (
    <button
      className="btn btn-outline btn-sm"
      onClick={toggle}
      title={isFocused ? "Remove from Focus card" : "Show on Focus card"}
    >
      <Target size={13} /> {isFocused ? "Focused" : "Set as focus"}
    </button>
  );
}