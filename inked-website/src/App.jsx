import React, { Suspense, lazy, useEffect, useState } from "react";
import { Routes, Route, useSearchParams } from "react-router-dom";
import Home from "./pages/Home";
import ArticleDetail from "./pages/ArticleDetail";
import Category from "./pages/Category";
import ScrollToTop from "./components/ScrollToTop";
import PageMetadata from "./components/PageMetadata";
import { FeedSkeleton } from "./components/NewsLayout";
import { Agentation } from "agentation";
import { ReaderProvider } from "./editorial/ReaderContext";

const Writers = lazy(() => import("./pages/Writers"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const Blog = lazy(() => import("./pages/Blog"));
const LegalTerms = lazy(() => import("./pages/legal/Terms"));
const LegalPrivacy = lazy(() => import("./pages/legal/Privacy"));
const LegalContentPolicy = lazy(() => import("./pages/legal/ContentPolicy"));
const LegalTakedown = lazy(() => import("./pages/legal/Takedown"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AuthPage = lazy(() => import("./pages/ReaderPages").then(m => ({ default: m.AuthPage })));
const ProfilePage = lazy(() => import("./pages/ReaderPages").then(m => ({ default: m.ProfilePage })));
const BookmarksPage = lazy(() => import("./pages/ReaderPages").then(m => ({ default: m.BookmarksPage })));
const ContactPage = lazy(() => import("./pages/ReaderPages").then(m => ({ default: m.ContactPage })));

function RouteFallback() {
  return (
    <div className="edition-width" style={{ paddingBlock: 40 }}>
      <FeedSkeleton count={3} />
    </div>
  );
}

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
      <Suspense fallback={<RouteFallback />}>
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
      </Suspense>
      {import.meta.env.DEV && <Agentation />}
    </ReaderProvider>
  );
}
