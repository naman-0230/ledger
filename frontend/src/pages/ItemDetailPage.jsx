import { useParams } from "react-router-dom";
import { useItem, useItems } from "../hooks/useAppData";
import ItemDetail from "../components/detail/ItemDetail";

export default function ItemDetailPage() {
  const { id } = useParams();
  const { data: item, isLoading: itemLoading, error: itemError } = useItem(Number(id));
  const { data: allItems = [] } = useItems();

  if (itemLoading) {
    return <div className="detail-skeleton">Opening…</div>;
  }

  if (itemError || !item) {
    return (
      <div className="detail-skeleton">
        <p>{itemError?.message || "Item not found."}</p>
      </div>
    );
  }

  return <ItemDetail key={item.id} item={item} relatedItems={allItems} />;
}