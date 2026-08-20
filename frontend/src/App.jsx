import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { personal } from "./lib/personal";
import { lsGet } from "./lib/utils";
import LifeHub from "./pages/LifeHub.jsx";
import AreasPage from "./pages/AreasPage.jsx";
import ItemDetailPage from "./pages/ItemDetailPage.jsx";
import TagsPage from "./pages/TagsPage.jsx";
import ManifestoPage from "./pages/ManifestoPage.jsx";
import "./styles/App.css";
import CalendarPage from "./pages/CalendarPage.jsx";
import CategoriesPage from "./pages/CategoriesPage.jsx";
import AccountsPage from "./pages/AccountsPage.jsx";
import HobbyActivityFeedPage from "./pages/HobbyActivityFeedPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";

const LS_THEME_KEY = "daybook-theme";

function applyThemeFromStorage() {
  const isDark = lsGet(LS_THEME_KEY) === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  document.body.classList.toggle("dark", isDark);
  return isDark;
}

function App() {
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--accent-custom",
      personal.accentColor,
    );
    document.title = `Daybook — ${personal.name}'s Life Hub`;

    // Apply theme on every App mount (including /item/:id routes)
    applyThemeFromStorage();
  }, []);

  return (
    <Routes>
      <Route path="/" element={<LifeHub />} />
      <Route path="/item/:id" element={<ItemDetailPage />} />
      <Route path="/tags" element={<TagsPage />} />
      <Route path="/manifesto" element={<ManifestoPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/areas" element={<AreasPage />} />
      <Route path="/plan/calendar" element={<CalendarPage />} />
      <Route path="/finance/categories" element={<CategoriesPage />} />
      <Route path="/finance/accounts" element={<AccountsPage />} />
      <Route path="/hobbies/activity" element={<HobbyActivityFeedPage />} />
      <Route
        path="*"
        element={<div style={{ padding: 40 }}>404 — Page not found</div>}
      />
    </Routes>
  );
}

export default App;