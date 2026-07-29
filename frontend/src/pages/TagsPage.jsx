import { useEffect, useState } from "react";
import TagsView from "../components/tags/TagsView";

const API_URL = import.meta.env.VITE_API_URL;

export default function TagsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_URL}/items`, { cache: "no-store" });
        const data = await res.json();
        setItems(data.items ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <div className="detail-skeleton">Loading tags…</div>;
  }

  return <TagsView items={items} />;
}