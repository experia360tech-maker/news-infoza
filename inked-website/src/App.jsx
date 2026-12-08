import React, { useEffect, useState } from "react";
import { Routes, Route, useSearchParams } from "react-router-dom";
import Home from "./pages/Home";
import Writers from "./pages/Writers";
import HowItWorks from "./pages/HowItWorks";
import Blog from "./pages/Blog";
import LegalTerms from "./pages/legal/Terms";
import LegalPrivacy from "./pages/legal/Privacy";
import LegalContentPolicy from "./pages/legal/ContentPolicy";
import LegalTakedown from "./pages/legal/Takedown";
import ArticleDetail from "./pages/ArticleDetail";
import Category from "./pages/Category";
import ScrollToTop from "./components/ScrollToTop";
import PageMetadata from "./components/PageMetadata";
import AdminDashboard from "./pages/AdminDashboard";
import { Agentation } from "agentation";
import { ReaderProvider } from "./editorial/ReaderContext";
import { AuthPage, ProfilePage, BookmarksPage, ContactPage } from "./pages/ReaderPages";

function FrontPage() {
  const [params] = useSearchParams();
  return params.has('q') ? <Category mode="search" /> : <Home />;
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("newsontip-theme");
    return saved === "light" || saved === "dark"
      ? saved
      : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("newsontip-theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme(current => current === "dark" ? "light" : "dark");

  return (
    <ReaderProvider theme={theme} toggleTheme={toggleTheme}>
      <ScrollToTop />
      <PageMetadata />
      <Routes>
        <Route
          path="/"
          element={<FrontPage />}
        />
        <Route
          path="/category/:id"
          element={<Category />}
        />
        <Route
          path="/article"
          element={<ArticleDetail />}
        />
        <Route
          path="/article/:title"
          element={<ArticleDetail />}
        />
        <Route
          path="/writers"
          element={<Writers theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route
          path="/how-it-works"
          element={<HowItWorks theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog"
          element={<Blog theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route
          path="/legal/terms"
          element={<LegalTerms theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route
          path="/legal/privacy"
          element={<LegalPrivacy theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route
          path="/legal/content-policy"
          element={
            <LegalContentPolicy theme={theme} toggleTheme={toggleTheme} />
          }
        />
        <Route
          path="/legal/takedown"
          element={<LegalTakedown theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route path="/latest" element={<Category mode="latest" />} />
        <Route path="/trending" element={<Category mode="trending" />} />
        <Route path="/search" element={<Category mode="search" />} />
        <Route path="/about" element={<HowItWorks theme={theme} toggleTheme={toggleTheme} />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />
        <Route path="/admin" element={<AdminDashboard theme={theme} />} />
      </Routes>
      {import.meta.env.DEV && <Agentation />}
    </ReaderProvider>
  );
}
