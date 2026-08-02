import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import ItemDetail from "../components/detail/ItemDetail";

const API_URL = import.meta.env.VITE_API_URL;

export default function ItemDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [relatedItems, setRelatedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [itemRes, allItemsRes] = await Promise.all([
          fetch(`${API_URL}/items/${id}`, { cache: "no-store" }),
          fetch(`${API_URL}/items`, { cache: "no-store" }),
        ]);
        if (!itemRes.ok) throw new Error("not-found");
        const itemData = await itemRes.json();
        const allData = await allItemsRes.json();
        setItem(itemData.item);
        setRelatedItems(allData.items ?? []);
      } catch {
        setError("Could not load this item.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return <div className="detail-skeleton">Opening…</div>;
  }

  if (error || !item) {
    return (
      <div className="detail-skeleton">
        <p>{error || "Item not found."}</p>
      </div>
    );
  }

  return <ItemDetail key={item.id} item={item} relatedItems={relatedItems} />;
}