const express = require("express");
const router = express.Router();
const Article = require("../models/Article");

// Map categories to known sources
const CATEGORY_MAP = {
  technology: [
    "Hacker News",
    "TechCrunch",
    "Arstechnica",
    "digitaltrends",
    "Polygon",
  ],
  space: [
    "SpaceNews",
    "NASA",
    "ESA",
    "NASASpaceflight",
    "Spaceflight Now",
    "European Spaceflight",
    "SpacePolicyOnline.com",
    "Space Scout",
  ],
  business: [
    "americanbankingnews",
    "Business Line",
    "CNBC",
    "Seeking Alpha",
    "actionforex",
    "mainstreet",
  ],
  entertainment: ["dailymail", "Metro", "Mail", "Entertainment"],
  world: [
    "The Guardian",
    "ke",
    "The New York Times",
    "WorldNews",
    "BBC",
    "BBC News - Middle East",
    "latimes",
  ],
  sports: [
    "Sporting News",
    "Dk Pittsburgh Sports News",
    "The Independent - Sports",
    "Yahoo Sports",
    "Complete Sports Nigeria",
    "Essentially Sports",
  ],
  health: ["News-Medical", "Medical Xpress", "health matters"],
  lifestyle: ["lifestyle", "LIFESTYLE"],
};

// ── GET /api/feed ──────────────────────────────────────────────────────────
router.get("/feed", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 30;
    const category = req.query.category?.toLowerCase();
    const skip = (page - 1) * limit;

    let query = {};
    if (category && CATEGORY_MAP[category]) {
      query.source = { $in: CATEGORY_MAP[category] };
    } else if (category && category !== "all") {
      query.source = { $regex: new RegExp(category, "i") };
    }

    if (req.query.withImages === "true") {
      const imageUrl = /^https?:\/\/[^/\s]+/i;
      query.$and = [{
        $or: [
          { image_link: imageUrl },
          { image_links: imageUrl },
          { description: /<img\b/i },
        ],
      }];
    }

    const publisher = typeof req.query.source === "string" ? req.query.source.trim() : "";
    if (publisher) {
      const escaped = publisher.slice(0, 120).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      (query.$and ??= []).push({ source: new RegExp(escaped, "i") });
    }
    if (typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) {
      query.date = req.query.date;
    }

    const articles = await Article.find(query)
      .select("-detailed_description -comments")
      .sort({ _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ success: true, data: articles });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── GET /api/trending ──────────────────────────────────────────────────────
router.get("/trending", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 3;
    const q = req.query.q;

    const INDIAN_SOURCES = [
      "Times of India",
      "The Hindu",
      "Indian Express",
      "Hindustan Times",
      "NDTV",
      "India Today",
      "Financial Express",
      "Economic Times",
      "Google News India",
    ];

    let query = {
      image_link: { $regex: /^http/ },
    };

    if (q) {
      if (q.toLowerCase() === "india") {
        query.$or = [
          { headline: { $regex: new RegExp(q, "i") } },
          { description: { $regex: new RegExp(q, "i") } },
          { detailed_description: { $regex: new RegExp(q, "i") } },
          { source: { $in: INDIAN_SOURCES } },
        ];
      } else {
        query.$or = [
          { headline: { $regex: new RegExp(q, "i") } },
          { description: { $regex: new RegExp(q, "i") } },
          { detailed_description: { $regex: new RegExp(q, "i") } },
        ];
      }
    }

    let articles = await Article.find(query)
      .select("-detailed_description -comments")
      .sort({ _id: -1 })
      .limit(limit)
      .lean();

    if (articles.length === 0) {
      articles = await Article.find({ image_link: { $regex: /^http/ } })
        .select("-detailed_description -comments")
        .sort({ _id: -1 })
        .limit(limit)
        .lean();
    }

    res.json({ success: true, data: articles });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── GET /api/article/:id ──────────────────────────────────────────────────────────
const storyWords = value => (typeof value === "string" ? value
  .replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|#[0-9]+|[a-z]+);/gi, " ")
  .toLowerCase().match(/[\p{L}\p{N}]+/gu) || [] : []).join(" ");

function hasMoreStoryText(text, previews) {
  const words = storyWords(text);
  return words.split(" ").filter(Boolean).length >= 15 &&
    !previews.some(preview => preview && (preview.includes(words) ||
      (words.startsWith(preview + " ") && words.split(" ").length - preview.split(" ").length < 8)));
}

function visibleArticleBody(html) {
  const marker = /<(div|section|article)\b[^>]*(?:\bdata-articlebody(?=[\s=>])|\bitemprop\s*=\s*["']articleBody["'])[^>]*>/i.exec(html);
  if (!marker) return "";
  const tail = html.slice(marker.index + marker[0].length);
  const tags = new RegExp(`<(/?)${marker[1]}\\b[^>]*>`, "gi");
  let depth = 1;
  for (const tag of tail.matchAll(tags)) {
    depth += tag[1] ? -1 : 1;
    if (!depth) {
      return tail.slice(0, tag.index)
        .replace(/<(script|style|aside|figure|button)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
        .replace(/<\/(?:p|div|li|h[2-6])>|<br\s*\/?>/gi, "\n\n")
        .replace(/<[^>]*>/g, " ").trim();
    }
  }
  return "";
}

function structuredArticleBody(html) {
  for (const [, json] of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(json);
    } catch {
      continue;
    }
    const nodes = Array.isArray(data) ? data : Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
    for (const node of nodes) {
      if (!node || typeof node.articleBody !== "string") continue;
      const parts = Array.isArray(node.hasPart) ? node.hasPart : [node.hasPart];
      const restricted = item => item?.isAccessibleForFree === false || item?.isAccessibleForFree === "false";
      if (restricted(node) || parts.some(restricted)) return "";
      if (node.articleBody.trim().length > 40) return node.articleBody.trim();
    }
  }
  return "";
}

function isPublicHttpUrl(raw) {
  if (!URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host === "::1" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(?:1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^0\./.test(host)
  ) {
    return null;
  }
  return url;
}

function decodeBasicEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function articleTagParagraphs(html) {
  const scopeMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(html) || /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
  const scope = (scopeMatch ? scopeMatch[1] : html)
    .replace(/<(script|style|aside|nav|header|footer|figure|figcaption|form|button|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

  const skipPattern = /^(?:subscribe|sign up|read more|related|copyright|all rights reserved|follow us|advertisement|cookie)/i;
  const paragraphs = [];
  const seen = new Set();

  for (const [, inner] of scope.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const clean = decodeBasicEntities(inner.replace(/<[^>]*>/g, " "));
    if (clean.length < 45 || skipPattern.test(clean)) continue;
    const key = clean.toLowerCase().slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    paragraphs.push(clean);
  }
  return paragraphs.join("\n\n");
}

async function fetchPublisherContent(article) {
  const url = isPublicHttpUrl(article.link);
  if (!url) return {};

  try {
    const response = await fetch(url.href, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; InfrozaReader/1.0)",
        "Accept": "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!response.ok || !response.body) return {};
    const finalUrl = isPublicHttpUrl(response.url || url.href);
    if (!finalUrl) return {};
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) return {};

    const stream = response.body.getReader();
    const decoder = new TextDecoder();
    let html = "";
    try {
      while (html.length < 524288) {
        const { value, done } = await stream.read();
        if (done) break;
        html += decoder.decode(value, { stream: true });
      }
    } finally {
      await stream.cancel().catch(() => {});
    }
    html = html.slice(0, 524288);
    const result = {};
    for (const [tag] of html.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
      if (!/\b(?:name|property)\s*=\s*["'](?:description|og:description)["']/i.test(tag)) continue;
      const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const preview = decodeBasicEntities(content?.[1] || content?.[2] || "");
      if (preview.length >= 40 && preview !== article.headline) {
        result.summary = preview.slice(0, 1000);
        break;
      }
    }
    if (!/["']isAccessibleForFree["']\s*:\s*(?:false\b|["']false["'])/i.test(html)) {
      const previews = [article.headline, article.summary, article.description, result.summary].map(storyWords);
      const body = [structuredArticleBody(html), visibleArticleBody(html), articleTagParagraphs(html)]
        .filter(value => hasMoreStoryText(value, previews))
        .sort((a, b) => b.length - a.length)[0];
      if (body) result.detailed_description = body;
    }
    return result;
  } catch {
    // The stored headline/summary is still available when the publisher cannot be reached.
  }
  return {};
}

router.get("/article/:id", async (req, res) => {
  try {
    const article = await Article.findById(req.params.id).populate('comments.user', 'name avatar');
    if (!article) return res.status(404).json({ success: false, error: "Article not found" });
    const data = article.toObject();
    const clean = text => text?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || "";
    const descriptions = [data.headline, data.summary, data.description].map(storyWords);
    const hasBody = hasMoreStoryText(data.detailed_description, descriptions);
    const hasPreview = hasBody || [data.summary, data.description].some(text => clean(text) && clean(text) !== clean(data.headline));
    if (!hasBody) {
      const published = await fetchPublisherContent(data);
      const updates = {};
      if (!hasPreview && published.summary) updates.summary = published.summary;
      if (hasMoreStoryText(published.detailed_description, descriptions)) {
        updates.detailed_description = published.detailed_description;
      }
      if (Object.keys(updates).length) {
        const expected = Object.fromEntries(Object.keys(updates).map(key => [key, data[key] ?? null]));
        Object.assign(data, updates);
        await Article.updateOne({ _id: article._id, ...expected }, { $set: updates }).catch(() => {});
      }
    }
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── GET /api/interests ─────────────────────────────────────────────────────
router.get("/interests", async (req, res) => {
  try {
    const topics = req.query.topics ? req.query.topics.split(",") : [];
    if (topics.length === 0) {
      return res.json({ success: true, data: [] });
    }

    let articles = [];
    for (const topic of topics) {
      let article = await Article.findOne({
        $or: [
          { headline: { $regex: new RegExp(topic, "i") } },
          { description: { $regex: new RegExp(topic, "i") } },
          { detailed_description: { $regex: new RegExp(topic, "i") } },
        ],
        image_link: { $regex: /^http/ },
        _id: { $nin: articles.map((a) => a._id) },
      }).sort({ _id: -1 });

      if (article) {
        article = article.toObject();
        article.matched_category = topic;
        articles.push(article);
      }
    }

    if (articles.length < 3) {
      const limitNeeded = 3 - articles.length;
      const fallbackArticles = await Article.find({
        image_link: { $regex: /^http/ },
        _id: { $nin: articles.map((a) => a._id) },
      })
        .sort({ _id: -1 })
        .limit(limitNeeded)
        .populate('comments.user', 'name avatar');

      for (let f of fallbackArticles) {
        let fObj = f.toObject();
        fObj.matched_category = "Latest";
        articles.push(fObj);
      }
    }

    res.json({ success: true, data: articles.slice(0, 3) });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
