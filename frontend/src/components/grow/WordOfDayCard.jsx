import { BookOpen, Loader2, Plus, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function WordOfDayCard({ language = "english", onAddWord }) {
  const [word, setWord] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [added, setAdded] = useState(false);

  async function fetchWord() {
    setLoading(true);
    setError(null);
    setAdded(false);

    try {
      const res = await fetch(`${API_URL}/ai/daybook/word-of-day`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language }),
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setWord(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!word || !onAddWord) return;
    await onAddWord({
      title: word.word,
      meaning: word.meaning,
      pronunciation: word.pronunciation,
      example: word.example,
      etymology: word.etymology,
      wordType: word.wordType,
      language,
    });
    setAdded(true);
  }

  if (!word && !loading) {
    return (
      <div className="wod-card wod-card-empty">
        <div className="wod-card-icon">
          <Sparkles size={18} />
        </div>
        <div>
          <strong>Word of the day</strong>
          <small>AI picks a word you don't already know</small>
        </div>
        <button className="wod-fetch-btn" onClick={fetchWord}>
          Get word
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="wod-card wod-card-loading">
        <Loader2 size={16} className="spin" />
        <span>Finding a good word for you…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="wod-card wod-card-error">
        <span>⚠️ {error}</span>
        <button onClick={fetchWord}>Retry</button>
      </div>
    );
  }

  return (
    <div className="wod-card">
      <div className="wod-word">{word.word}</div>
      {word.pronunciation && (
        <div className="wod-pronunciation">/{word.pronunciation}/</div>
      )}
      {word.wordType && <em className="wod-type">{word.wordType}</em>}
      <p className="wod-meaning">{word.meaning}</p>
      {word.example && (
        <blockquote className="wod-example">"{word.example}"</blockquote>
      )}
      {word.etymology && (
        <p className="wod-etymology">
          <BookOpen size={11} /> {word.etymology}
        </p>
      )}
      <div className="wod-actions">
        {!added ? (
          <button className="wod-add-btn" onClick={handleAdd}>
            <Plus size={12} /> Add to vocabulary
          </button>
        ) : (
          <span className="wod-added">✓ Added</span>
        )}
        <button className="wod-refresh-btn" onClick={fetchWord}>
          <RefreshCw size={12} /> Different word
        </button>
      </div>
    </div>
  );
}