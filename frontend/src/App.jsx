import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { personal } from "./lib/personal";
import LifeHub from "./pages/LifeHub.jsx";
import ItemDetailPage from "./pages/ItemDetailPage.jsx";
import TagsPage from "./pages/TagsPage.jsx";
import ManifestoPage from "./pages/ManifestoPage.jsx";
import "./styles/App.css";

function App() {
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--accent-custom",
      personal.accentColor,
    );
    document.title = `Daybook — ${personal.name}'s Life Hub`;
  }, []);

  return (
    <Routes>
      <Route path="/" element={<LifeHub />} />
      <Route path="/item/:id" element={<ItemDetailPage />} />
      <Route path="/tags" element={<TagsPage />} />
      <Route path="/manifesto" element={<ManifestoPage />} />
      <Route
        path="*"
        element={<div style={{ padding: 40 }}>404 — Page not found</div>}
      />
    </Routes>
  );
}

export default App;