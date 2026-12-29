// server/index.js
import express from "express";
import cors from "cors";
import crypto from "crypto";
import pool from "./db.js";

const app = express();

// ---------- Config ----------
const PORT = process.env.PORT || 5000;
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || "").trim();
const ADMIN_TOKEN_SECRET = (process.env.ADMIN_TOKEN_SECRET || "").trim();
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // admin login lasts 12 hours

// Cloudinary: lets the admin panel upload gallery photos. Optional; without it admins can paste image links.
// Trimmed because values pasted into hosting dashboards often pick up a trailing newline, which breaks signatures.
const CLOUDINARY = {
  cloudName: (process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
  apiKey: (process.env.CLOUDINARY_API_KEY || "").trim(),
  apiSecret: (process.env.CLOUDINARY_API_SECRET || "").trim(),
  folder: "bos-website",
};
const cloudinaryReady = Boolean(CLOUDINARY.cloudName && CLOUDINARY.apiKey && CLOUDINARY.apiSecret);

// Website sections the admin can edit. Each is stored as one JSON value in site_content.
const CONTENT_KEYS = [
  "toppers", "events", "fees", "transport", "testimonials", "staff", "stats", "videos", "branding",
  "school", "texts", "admissionSteps", "admissionDocuments", "ageCriteria", "classOptions", "sessionCalendar", "streams", "stages",
  // CBSE Mandatory Public Disclosure page
  "disclosureGeneral", "disclosureDocuments", "disclosureAcademics", "disclosureResults", "disclosureStaff", "disclosureInfrastructure",
  // Home page photo slider
  "heroSlides",
  // "Admissions open" banner with a countdown (switched on in admission season)
  "admissionBanner",
];
const ENQUIRY_STATUSES = ["new", "contacted", "admitted", "closed"];

// Photos the gallery started with, copied into the database the first time it is created.
const DEFAULT_GALLERY = [
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757605559/BOS17_rjngmh.jpg", "School building", "campus"],
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757604935/BOS9_dosdt0.jpg", "Classroom session", "academics"],
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757604936/BOS10_fqknaj.jpg", "Sports day", "events"],
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757604935/BOS5_plhby7.jpg", "Science lab", "facilities"],
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757604937/BOS16_i4dhvh.jpg", "Annual function", "events"],
  ["https://res.cloudinary.com/djfhmzjuz/image/upload/v1757606202/BOS18_eprioe_flgobs.jpg", "Library", "facilities"],
];

const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    // If CORS_ORIGIN is not set, allow all (handy for local dev). Set it in production.
    origin: allowedOrigins.length ? allowedOrigins : true,
  }),
);
// Admin content saves (fee tables, staff lists) can be larger than a contact form.
app.use(express.json({ limit: "200kb" }));

// ---------- Helpers ----------
const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isPhone = (value) => /^[0-9+\-\s]{10,15}$/.test(value);

// Simple in-memory rate limiter: max `limit` requests per `windowMs` per IP per bucket.
const hits = new Map();
const rateLimit = (bucket, limit, windowMs) => (req, res, next) => {
  const key = `${bucket}:${req.ip}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    return res.status(429).json({ success: false, message: "Too many requests. Please try again in a few minutes." });
  }
  recent.push(now);
  hits.set(key, recent);
  next();
};

const isImageUrl = (value) => /^https:\/\/\S+$/.test(value);

// Cloudinary signs requests with SHA-1 over the sorted params followed by the API secret.
const cloudinarySign = (params) =>
  crypto
    .createHash("sha1")
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&") + CLOUDINARY.apiSecret,
    )
    .digest("hex");

const deleteFromCloudinary = async (publicId) => {
  if (!cloudinaryReady || !publicId) return;
  const timestamp = Math.floor(Date.now() / 1000);
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: CLOUDINARY.apiKey,
    signature: cloudinarySign({ public_id: publicId, timestamp }),
  });
  try {
    await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/destroy`, { method: "POST", body });
  } catch (err) {
    console.error("Could not delete image from Cloudinary:", err.message);
  }
};

const sign = (payload) => crypto.createHmac("sha256", ADMIN_TOKEN_SECRET).update(payload).digest("hex");

const safeEqual = (a, b) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

// ---------- Staff logins ----------
// Each staff member has their own login in admin_users. ADMIN_PASSWORD still works as the
// principal's master login (user id 0), so the school can never lock itself out.
const ROLES = ["principal", "teacher"];
const MASTER_USER = { id: 0, name: "Principal (master password)", role: "principal", mustChangePassword: false };
const MIN_PASSWORD = 8;
// Content sections teachers may edit; everything else needs the principal role.
const TEACHER_CONTENT_KEYS = ["events"];
// Plain names for the activity log.
const CONTENT_LABELS = {
  toppers: "Board toppers", events: "Upcoming events", fees: "Fee structure", transport: "Bus routes",
  testimonials: "Reviews", staff: "Leadership & staff", stats: "Home page numbers", videos: "YouTube videos",
  branding: "School logo", school: "School details", texts: "Page text", admissionSteps: "How to apply steps",
  admissionDocuments: "Documents required", ageCriteria: "Age criteria", classOptions: "Classes in enquiry form",
  sessionCalendar: "Academic calendar", streams: "Class XI–XII streams", stages: "Stages of schooling",
  disclosureGeneral: "CBSE disclosure: general information", disclosureDocuments: "CBSE disclosure: documents",
  disclosureAcademics: "CBSE disclosure: academic documents", disclosureResults: "CBSE disclosure: board results",
  disclosureStaff: "CBSE disclosure: teaching staff", disclosureInfrastructure: "CBSE disclosure: infrastructure",
  heroSlides: "Home slider photos", admissionBanner: "Admissions banner",
};

const scrypt = (password, salt) =>
  new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))));

// Stored as "salt:hash" (hex). The plain password is never saved.
const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt)).toString("hex")}`;
};

const verifyPassword = async (password, stored) => {
  const [saltHex, hashHex] = String(stored || "").split(":");
  if (!saltHex || !hashHex) return false;
  const hash = await scrypt(password, Buffer.from(saltHex, "hex"));
  const expected = Buffer.from(hashHex, "hex");
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
};

// Used when the username doesn't exist, so a wrong username takes as long as a wrong password.
const DUMMY_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

const passwordProblem = (password) =>
  typeof password !== "string" || password.length < MIN_PASSWORD
    ? `Password must be at least ${MIN_PASSWORD} characters.`
    : password.length > 200
      ? "Password is too long."
      : "";

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  username: u.username,
  role: u.role,
  isActive: u.is_active,
  mustChangePassword: u.must_change_password,
  lastLoginAt: u.last_login_at,
  createdAt: u.created_at,
});

// Token = "userId.expires.signature". The signature stops anyone editing the user id or expiry.
const makeToken = (userId) => {
  const payload = `${userId}.${Date.now() + TOKEN_TTL_MS}`;
  return `${payload}.${sign(payload)}`;
};

// Routes a user who still has a temporary password may use.
const FIRST_LOGIN_PATHS = ["/api/admin/me", "/api/admin/password"];

const requireAdmin = async (req, res, next) => {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const [userId, expires, signature] = token.split(".");
  const expired = () => res.status(401).json({ success: false, message: "Session expired. Please log in again." });
  if (!userId || !expires || !signature || !safeEqual(signature, sign(`${userId}.${expires}`)) || Number(expires) < Date.now()) {
    return expired();
  }
  if (userId === "0") {
    req.user = MASTER_USER;
    return next();
  }
  // Read the user on every request, so switching a login off or changing a role works straight away.
  const { rows } = await pool.query(`SELECT * FROM admin_users WHERE id = $1 AND is_active = TRUE`, [Number(userId)]);
  if (!rows[0]) return expired();
  req.user = publicUser(rows[0]);
  if (req.user.mustChangePassword && !FIRST_LOGIN_PATHS.includes(req.path)) {
    return res.status(403).json({ success: false, message: "Please set your own password first." });
  }
  next();
};

// Use after requireAdmin on routes teachers must not reach (enquiries, fees, staff logins…).
const requirePrincipal = (req, res, next) => {
  if (req.user?.role !== "principal") {
    return res.status(403).json({ success: false, message: "Only the principal or office can do this." });
  }
  next();
};

// Records who changed what. A failed log write never blocks the change itself.
const logActivity = async (req, action, details = "") => {
  try {
    await pool.query(`INSERT INTO activity_log (user_id, user_name, action, details) VALUES ($1, $2, $3, $4)`, [
      req.user.id,
      req.user.name,
      clean(action, 200),
      clean(String(details), 500),
    ]);
  } catch (err) {
    console.error("Could not write activity log:", err.message);
  }
};

// ---------- Database setup ----------
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS phone TEXT;

    CREATE TABLE IF NOT EXISTS admission_enquiries (
      id SERIAL PRIMARY KEY,
      student_name TEXT NOT NULL,
      class_applying TEXT NOT NULL,
      parent_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      previous_school TEXT,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notices (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT,
      link TEXT,
      is_important BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE admission_enquiries ADD COLUMN IF NOT EXISTS admin_note TEXT;

    CREATE TABLE IF NOT EXISTS gallery_photos (
      id SERIAL PRIMARY KEY,
      url TEXT NOT NULL,
      public_id TEXT,
      caption TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'campus',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'teacher',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- user_name is copied in, so the history still reads correctly after a login is deleted.
    CREATE TABLE IF NOT EXISTS activity_log (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS activity_log_created_at ON activity_log (created_at DESC);

    -- Pages staff create themselves (Admin > Pages), shown at /p/<slug>. blocks is a JSON list
    -- of content blocks (heading, paragraph, image…), checked by cleanBlocks() before saving.
    CREATE TABLE IF NOT EXISTS custom_pages (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title_en TEXT NOT NULL,
      title_hi TEXT NOT NULL DEFAULT '',
      placement TEXT NOT NULL DEFAULT 'footer',
      status TEXT NOT NULL DEFAULT 'draft',
      blocks JSONB NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Copy the original gallery photos in once, so admins can manage (and delete) them too.
  const seeded = await pool.query(`SELECT 1 FROM site_content WHERE key = 'gallery_seeded'`);
  if (!seeded.rowCount) {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS n FROM gallery_photos`);
    if (rows[0].n === 0) {
      for (const [url, caption, category] of [...DEFAULT_GALLERY].reverse()) {
        await pool.query(`INSERT INTO gallery_photos (url, caption, category) VALUES ($1, $2, $3)`, [url, caption, category]);
      }
    }
    await pool.query(`INSERT INTO site_content (key, value) VALUES ('gallery_seeded', 'true')`);
  }
}

// ---------- Public routes ----------
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, db: "up" });
  } catch {
    res.status(503).json({ ok: false, db: "down" });
  }
});

app.post("/api/contact", rateLimit("contact", 5, 10 * 60 * 1000), async (req, res) => {
  const name = clean(req.body.name, 120);
  const email = clean(req.body.email, 160);
  const phone = clean(req.body.phone, 20);
  const subject = clean(req.body.subject, 60);
  const message = clean(req.body.message, 3000);

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ success: false, message: "Please fill in your name, email, subject and message." });
  }
  if (!isEmail(email)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }
  if (phone && !isPhone(phone)) {
    return res.status(400).json({ success: false, message: "Please enter a valid phone number." });
  }

  try {
    await pool.query(
      `INSERT INTO contact_messages (name, email, phone, subject, message) VALUES ($1, $2, $3, $4, $5)`,
      [name, email, phone || null, subject, message],
    );
    res.json({ success: true, message: "Message sent. We will get back to you within one working day." });
  } catch (err) {
    console.error("Error saving contact message:", err);
    res.status(500).json({ success: false, message: "Your message could not be saved. Please call or WhatsApp us instead." });
  }
});

app.post("/api/enquiry", rateLimit("enquiry", 5, 10 * 60 * 1000), async (req, res) => {
  const studentName = clean(req.body.studentName, 120);
  const classApplying = clean(req.body.classApplying, 40);
  const parentName = clean(req.body.parentName, 120);
  const phone = clean(req.body.phone, 20);
  const email = clean(req.body.email, 160);
  const previousSchool = clean(req.body.previousSchool, 200);
  const message = clean(req.body.message, 2000);

  if (!studentName || !classApplying || !parentName || !phone) {
    return res.status(400).json({ success: false, message: "Please fill in student name, class, parent name and phone number." });
  }
  if (!isPhone(phone)) {
    return res.status(400).json({ success: false, message: "Please enter a valid 10-digit phone number." });
  }
  if (email && !isEmail(email)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }

  try {
    await pool.query(
      `INSERT INTO admission_enquiries (student_name, class_applying, parent_name, phone, email, previous_school, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [studentName, classApplying, parentName, phone, email || null, previousSchool || null, message || null],
    );
    res.json({ success: true, message: "Enquiry received. Our admissions office will call you soon." });
  } catch (err) {
    console.error("Error saving enquiry:", err);
    res.status(500).json({ success: false, message: "Your enquiry could not be saved. Please call or WhatsApp us instead." });
  }
});

app.get("/api/notices", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, body, link, is_important, created_at FROM notices
       WHERE is_active = TRUE ORDER BY is_important DESC, created_at DESC LIMIT 20`,
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error("Error loading notices:", err);
    res.status(500).json({ success: false, data: [] });
  }
});

app.get("/api/gallery", async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT id, url, caption, category FROM gallery_photos ORDER BY created_at DESC, id DESC`);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error("Error loading gallery:", err);
    res.status(500).json({ success: false, data: [] });
  }
});

// All admin-edited website sections as { key: value }. Missing keys mean "use the built-in default".
app.get("/api/content", async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT key, value FROM site_content WHERE key = ANY($1)`, [CONTENT_KEYS]);
    res.json({ success: true, data: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  } catch (err) {
    console.error("Error loading content:", err);
    res.status(500).json({ success: false, data: {} });
  }
});

// ---------- Custom pages (staff-made pages at /p/<slug>) ----------
const PAGE_PLACEMENTS = ["footer", "menu", "none"];
const PAGE_STATUSES = ["draft", "published"];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BLOCKS = 80;
const BLOCK_NAMES = {
  heading: "Heading", paragraph: "Paragraph", image: "Photo", document: "Document",
  button: "Button", video: "YouTube video", table: "Table", notice: "Notice box",
  list: "Bullet list", gallery: "Photo grid",
};
const isPageLink = (v) => /^https:\/\/\S+$/.test(v) || /^\/[\w\-./#?=&%]*$/.test(v);

/** Cleans the blocks sent by the admin editor. Returns { blocks } or { error } in plain language. */
const cleanBlocks = (raw) => {
  if (!Array.isArray(raw)) return { error: "The page content is missing." };
  if (raw.length > MAX_BLOCKS) return { error: `A page can have at most ${MAX_BLOCKS} blocks.` };
  const blocks = [];
  for (const [i, b] of raw.entries()) {
    const name = `Block ${i + 1} (${BLOCK_NAMES[b?.type] ?? "unknown"})`;
    const s = (key, max) => clean(b?.[key], max);
    switch (b?.type) {
      case "heading":
        if (!s("text", 200)) return { error: `${name}: write the heading text.` };
        blocks.push({ type: "heading", text: s("text", 200), textHi: s("textHi", 200) });
        break;
      case "paragraph":
      case "notice":
        if (!s("text", 5000)) return { error: `${name}: write some text.` };
        blocks.push({ type: b.type, text: s("text", 5000), textHi: s("textHi", 5000) });
        break;
      case "image":
        if (!isImageUrl(s("url", 500))) return { error: `${name}: upload a photo or paste a link starting with https://` };
        blocks.push({ type: "image", url: s("url", 500), caption: s("caption", 200), captionHi: s("captionHi", 200) });
        break;
      case "document":
        if (!isImageUrl(s("url", 500))) return { error: `${name}: upload the file or paste a link starting with https://` };
        blocks.push({ type: "document", url: s("url", 500), label: s("label", 200), labelHi: s("labelHi", 200) });
        break;
      case "button":
        if (!s("label", 80)) return { error: `${name}: write the button text.` };
        if (!isPageLink(s("url", 500))) return { error: `${name}: the link must start with https:// or /` };
        blocks.push({ type: "button", url: s("url", 500), label: s("label", 80), labelHi: s("labelHi", 80) });
        break;
      case "video":
        if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/\S+$/.test(s("url", 300))) {
          return { error: `${name}: paste a YouTube link (https://youtu.be/… or https://www.youtube.com/…)` };
        }
        blocks.push({ type: "video", url: s("url", 300) });
        break;
      case "list": {
        // One point per item; the Hindi list is optional and shown when visitors choose Hindi.
        const items = (key) => (Array.isArray(b[key]) ? b[key] : []).slice(0, 50).map((x) => clean(x, 300)).filter(Boolean);
        if (!items("items").length) return { error: `${name}: add at least one point.` };
        blocks.push({ type: "list", items: items("items"), itemsHi: items("itemsHi") });
        break;
      }
      case "gallery": {
        const images = (Array.isArray(b.images) ? b.images : []).slice(0, 30).map((x) => clean(x, 500)).filter(Boolean);
        if (!images.length) return { error: `${name}: add at least one photo.` };
        if (images.some((u) => !isImageUrl(u))) return { error: `${name}: every photo must be uploaded or be a link starting with https://` };
        blocks.push({ type: "gallery", images });
        break;
      }
      case "table": {
        const rows = (Array.isArray(b.rows) ? b.rows : [])
          .slice(0, 60)
          .map((r) => (Array.isArray(r) ? r.slice(0, 8).map((c) => clean(c, 300)) : []))
          .filter((r) => r.some(Boolean));
        if (!rows.length) return { error: `${name}: add at least one row.` };
        blocks.push({ type: "table", rows });
        break;
      }
      default:
        return { error: `${name}: this kind of block is not supported.` };
    }
  }
  return { blocks };
};

/** Reads and checks the page fields sent by the admin editor. Returns { page } or { error }. */
const readPage = (body) => {
  const page = {
    slug: clean(body.slug, 60).toLowerCase(),
    titleEn: clean(body.titleEn, 120),
    titleHi: clean(body.titleHi, 120),
    placement: PAGE_PLACEMENTS.includes(body.placement) ? body.placement : "footer",
    status: PAGE_STATUSES.includes(body.status) ? body.status : "draft",
  };
  if (!page.titleEn) return { error: "Page title (English) is required." };
  if (!SLUG_RE.test(page.slug)) {
    return { error: "Page address can use only small letters, numbers and dashes, e.g. holiday-homework" };
  }
  const { blocks, error } = cleanBlocks(body.blocks);
  if (error) return { error };
  return { page: { ...page, blocks } };
};

const pageOut = (r) => ({
  id: r.id, slug: r.slug, titleEn: r.title_en, titleHi: r.title_hi, placement: r.placement,
  status: r.status, blocks: r.blocks, updatedAt: r.updated_at,
});

// Published pages for the menu and footer (no content, so it stays small).
app.get("/api/pages", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, title_en, title_hi, placement, status, '[]'::jsonb AS blocks, updated_at FROM custom_pages
       WHERE status = 'published' ORDER BY sort_order, id`,
    );
    res.json({ success: true, data: rows.map(pageOut) });
  } catch (err) {
    console.error("Error loading pages:", err);
    res.status(500).json({ success: false, data: [] });
  }
});

app.get("/api/pages/:slug", async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM custom_pages WHERE slug = $1 AND status = 'published'`, [
    clean(req.params.slug, 60).toLowerCase(),
  ]);
  if (!rows[0]) return res.status(404).json({ success: false, message: "Page not found." });
  res.json({ success: true, data: pageOut(rows[0]) });
});

app.get("/api/admin/pages", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM custom_pages ORDER BY sort_order, id`);
  res.json({ success: true, data: rows.map(pageOut) });
});

const SLUG_TAKEN = "Another page already uses this address. Choose a different one.";

app.post("/api/admin/pages", requireAdmin, requirePrincipal, async (req, res) => {
  const { page, error } = readPage(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const { rows } = await pool.query(
      `INSERT INTO custom_pages (slug, title_en, title_hi, placement, status, blocks, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM custom_pages)) RETURNING *`,
      [page.slug, page.titleEn, page.titleHi, page.placement, page.status, JSON.stringify(page.blocks)],
    );
    await logActivity(req, "Created page", `${page.titleEn} (/p/${page.slug})`);
    res.json({ success: true, data: pageOut(rows[0]) });
  } catch (err) {
    if (err.code === "23505") return res.status(400).json({ success: false, message: SLUG_TAKEN });
    throw err;
  }
});

app.put("/api/admin/pages/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const { page, error } = readPage(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const { rows } = await pool.query(
      `UPDATE custom_pages SET slug = $1, title_en = $2, title_hi = $3, placement = $4, status = $5, blocks = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [page.slug, page.titleEn, page.titleHi, page.placement, page.status, JSON.stringify(page.blocks), Number(req.params.id)],
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: "This page no longer exists." });
    await logActivity(req, "Edited page", `${page.titleEn} (/p/${page.slug})`);
    res.json({ success: true, data: pageOut(rows[0]) });
  } catch (err) {
    if (err.code === "23505") return res.status(400).json({ success: false, message: SLUG_TAKEN });
    throw err;
  }
});

// Saves the order of pages in the menu and footer: { ids: [3, 1, 2] }.
app.post("/api/admin/pages/order", requireAdmin, requirePrincipal, async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Number.isInteger).slice(0, 500) : [];
  for (const [i, id] of ids.entries()) {
    await pool.query(`UPDATE custom_pages SET sort_order = $1 WHERE id = $2`, [i + 1, id]);
  }
  await logActivity(req, "Reordered pages");
  res.json({ success: true });
});

app.delete("/api/admin/pages/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`DELETE FROM custom_pages WHERE id = $1 RETURNING title_en, slug`, [Number(req.params.id)]);
  if (rows[0]) await logActivity(req, "Deleted page", `${rows[0].title_en} (/p/${rows[0].slug})`);
  res.json({ success: true });
});

// ---------- Admin routes ----------
// Username + password logs in a staff member. An empty username with ADMIN_PASSWORD is the master login.
app.post("/api/admin/login", rateLimit("login", 10, 15 * 60 * 1000), async (req, res) => {
  if (!ADMIN_TOKEN_SECRET) {
    return res.status(503).json({ success: false, message: "Admin login is not configured on the server." });
  }
  const username = clean(req.body.username, 60).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password.slice(0, 200) : "";
  const wrong = () => res.status(401).json({ success: false, message: "Wrong username or password." });

  if (!username) {
    if (!ADMIN_PASSWORD || !safeEqual(sign(password), sign(ADMIN_PASSWORD))) return wrong();
    req.user = MASTER_USER;
    await logActivity(req, "Logged in");
    return res.json({ success: true, token: makeToken(0), data: MASTER_USER });
  }

  const { rows } = await pool.query(`SELECT * FROM admin_users WHERE username = $1`, [username]);
  const user = rows[0];
  // Check a dummy hash when the user is missing, so response time doesn't reveal which usernames exist.
  const ok = await verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return wrong();
  if (!user.is_active) {
    return res.status(403).json({ success: false, message: "This login has been switched off. Please ask the principal." });
  }
  await pool.query(`UPDATE admin_users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
  req.user = publicUser(user);
  await logActivity(req, "Logged in");
  res.json({ success: true, token: makeToken(user.id), data: req.user });
});

// Who is logged in (role, temporary password…). The panel calls this on load.
app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ success: true, data: req.user });
});

app.post("/api/admin/password", requireAdmin, async (req, res) => {
  if (req.user.id === 0) {
    return res.status(400).json({ success: false, message: "The master password is changed in the hosting dashboard (ADMIN_PASSWORD)." });
  }
  const { currentPassword, newPassword } = req.body;
  const problem = passwordProblem(newPassword);
  if (problem) return res.status(400).json({ success: false, message: problem });
  const { rows } = await pool.query(`SELECT password_hash FROM admin_users WHERE id = $1`, [req.user.id]);
  if (!(await verifyPassword(typeof currentPassword === "string" ? currentPassword : "", rows[0]?.password_hash))) {
    return res.status(400).json({ success: false, message: "Your current password is wrong." });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ success: false, message: "Choose a new password that is different from the old one." });
  }
  await pool.query(`UPDATE admin_users SET password_hash = $1, must_change_password = FALSE WHERE id = $2`, [
    await hashPassword(newPassword),
    req.user.id,
  ]);
  await logActivity(req, "Changed own password");
  res.json({ success: true, message: "Password changed." });
});

// ---------- Admin: staff logins (principal only) ----------
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

app.get("/api/admin/users", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM admin_users ORDER BY is_active DESC, role, name`);
  res.json({ success: true, data: rows.map(publicUser) });
});

app.post("/api/admin/users", requireAdmin, requirePrincipal, async (req, res) => {
  const name = clean(req.body.name, 120);
  const username = clean(req.body.username, 30).toLowerCase();
  const role = ROLES.includes(req.body.role) ? req.body.role : "teacher";
  const { password } = req.body;
  if (!name) return res.status(400).json({ success: false, message: "Please enter the staff member's name." });
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ success: false, message: "Username must be 3–30 letters or numbers (dots, dashes and underscores allowed), no spaces." });
  }
  const problem = passwordProblem(password);
  if (problem) return res.status(400).json({ success: false, message: problem });
  try {
    const { rows } = await pool.query(
      `INSERT INTO admin_users (name, username, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, username, await hashPassword(password), role],
    );
    await logActivity(req, "Added staff login", `${name} (${username}, ${role})`);
    res.json({ success: true, data: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === "23505") return res.status(400).json({ success: false, message: `The username “${username}” is already taken.` });
    throw err;
  }
});

// Change name or role, switch a login on/off, or reset a forgotten password.
app.patch("/api/admin/users/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const id = Number(req.params.id);
  const self = id === req.user.id;
  const name = typeof req.body.name === "string" ? clean(req.body.name, 120) || null : null;
  const role = ROLES.includes(req.body.role) ? req.body.role : null;
  const isActive = typeof req.body.isActive === "boolean" ? req.body.isActive : null;
  const password = req.body.password;
  // Stops a principal accidentally locking themselves out.
  if (self && ((role && role !== "principal") || isActive === false)) {
    return res.status(400).json({ success: false, message: "You can't switch off or demote your own login." });
  }
  if (password !== undefined) {
    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ success: false, message: problem });
  }
  const { rows } = await pool.query(
    `UPDATE admin_users SET
       name = COALESCE($1, name),
       role = COALESCE($2, role),
       is_active = COALESCE($3, is_active),
       password_hash = COALESCE($4, password_hash),
       must_change_password = CASE WHEN $4::text IS NULL THEN must_change_password ELSE TRUE END
     WHERE id = $5 RETURNING *`,
    [name, role, isActive, password === undefined ? null : await hashPassword(password), id],
  );
  const user = rows[0];
  if (!user) return res.status(404).json({ success: false, message: "Staff login not found." });
  const changes = [
    name && `name → ${name}`,
    role && `role → ${role}`,
    isActive !== null && (isActive ? "switched on" : "switched off"),
    password !== undefined && "password reset",
  ].filter(Boolean);
  await logActivity(req, "Changed staff login", `${user.name} (${user.username}): ${changes.join(", ")}`);
  res.json({ success: true, data: publicUser(user) });
});

// The activity log keeps the person's name, so their past changes still show after this.
app.delete("/api/admin/users/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ success: false, message: "You can't delete your own login." });
  const { rows } = await pool.query(`DELETE FROM admin_users WHERE id = $1 RETURNING name, username`, [id]);
  if (rows[0]) await logActivity(req, "Deleted staff login", `${rows[0].name} (${rows[0].username})`);
  res.json({ success: true });
});

app.get("/api/admin/activity", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM activity_log ORDER BY created_at DESC, id DESC LIMIT 500`);
  res.json({ success: true, data: rows });
});

// ---------- Admin: messages and enquiries (principal only: they hold parents' phone numbers) ----------
app.get("/api/admin/messages", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 500`);
  res.json({ success: true, data: rows });
});

app.delete("/api/admin/messages/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`DELETE FROM contact_messages WHERE id = $1 RETURNING name, subject`, [Number(req.params.id)]);
  if (rows[0]) await logActivity(req, "Deleted message", `From ${rows[0].name}: ${rows[0].subject}`);
  res.json({ success: true });
});

app.get("/api/admin/enquiries", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM admission_enquiries ORDER BY created_at DESC LIMIT 500`);
  res.json({ success: true, data: rows });
});

app.patch("/api/admin/enquiries/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const status = req.body.status === undefined ? null : clean(req.body.status, 20);
  if (status !== null && !ENQUIRY_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid status." });
  }
  const note = typeof req.body.note === "string" ? clean(req.body.note, 1000) : null;
  const { rows } = await pool.query(
    `UPDATE admission_enquiries SET status = COALESCE($1, status), admin_note = COALESCE($2, admin_note) WHERE id = $3
     RETURNING student_name, class_applying`,
    [status, note, Number(req.params.id)],
  );
  if (rows[0]) {
    const who = `${rows[0].student_name} (${rows[0].class_applying})`;
    await logActivity(req, status ? `Marked enquiry ${status}` : "Updated enquiry note", who);
  }
  res.json({ success: true });
});

app.delete("/api/admin/enquiries/:id", requireAdmin, requirePrincipal, async (req, res) => {
  const { rows } = await pool.query(`DELETE FROM admission_enquiries WHERE id = $1 RETURNING student_name, class_applying`, [
    Number(req.params.id),
  ]);
  if (rows[0]) await logActivity(req, "Deleted enquiry", `${rows[0].student_name} (${rows[0].class_applying})`);
  res.json({ success: true });
});

// ---------- Admin: gallery (teachers too) ----------
// Gives the browser a short-lived signature so it can upload straight to Cloudinary
// without the API secret ever leaving the server.
app.get("/api/admin/upload-signature", requireAdmin, (req, res) => {
  if (!cloudinaryReady) {
    return res.json({ success: true, data: { enabled: false } });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: CLOUDINARY.folder, timestamp };
  res.json({
    success: true,
    data: {
      enabled: true,
      cloudName: CLOUDINARY.cloudName,
      apiKey: CLOUDINARY.apiKey,
      folder: CLOUDINARY.folder,
      timestamp,
      signature: cloudinarySign(params),
    },
  });
});

app.get("/api/admin/gallery", requireAdmin, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM gallery_photos ORDER BY created_at DESC, id DESC`);
  res.json({ success: true, data: rows });
});

app.post("/api/admin/gallery", requireAdmin, async (req, res) => {
  const url = clean(req.body.url, 500);
  const publicId = clean(req.body.publicId, 300);
  const caption = clean(req.body.caption, 200);
  const category = clean(req.body.category, 40).toLowerCase() || "campus";
  if (!isImageUrl(url)) return res.status(400).json({ success: false, message: "Photo link must start with https://" });
  const { rows } = await pool.query(
    `INSERT INTO gallery_photos (url, public_id, caption, category) VALUES ($1, $2, $3, $4) RETURNING *`,
    [url, publicId || null, caption, category],
  );
  await logActivity(req, "Added gallery photo", caption || category);
  res.json({ success: true, data: rows[0] });
});

app.patch("/api/admin/gallery/:id", requireAdmin, async (req, res) => {
  const caption = typeof req.body.caption === "string" ? clean(req.body.caption, 200) : null;
  const category = typeof req.body.category === "string" ? clean(req.body.category, 40).toLowerCase() || null : null;
  const { rows } = await pool.query(
    `UPDATE gallery_photos SET caption = COALESCE($1, caption), category = COALESCE($2, category) WHERE id = $3 RETURNING caption, category`,
    [caption, category, Number(req.params.id)],
  );
  if (rows[0]) await logActivity(req, "Edited gallery photo", rows[0].caption || rows[0].category);
  res.json({ success: true });
});

app.delete("/api/admin/gallery/:id", requireAdmin, async (req, res) => {
  const { rows } = await pool.query(`DELETE FROM gallery_photos WHERE id = $1 RETURNING public_id, caption, category`, [
    Number(req.params.id),
  ]);
  // Only photos uploaded through the admin panel have a public_id; those are removed from Cloudinary too.
  if (rows[0]?.public_id) await deleteFromCloudinary(rows[0].public_id);
  if (rows[0]) await logActivity(req, "Deleted gallery photo", rows[0].caption || rows[0].category);
  res.json({ success: true });
});

// ---------- Admin: website content ----------
// Teachers may edit only TEACHER_CONTENT_KEYS; the principal may edit every section.
const canEditContent = (req, res, next) => {
  if (!CONTENT_KEYS.includes(req.params.key)) return res.status(400).json({ success: false, message: "Unknown section." });
  if (req.user.role !== "principal" && !TEACHER_CONTENT_KEYS.includes(req.params.key)) {
    return res.status(403).json({ success: false, message: "Only the principal or office can change this section." });
  }
  next();
};

app.put("/api/admin/content/:key", requireAdmin, canEditContent, async (req, res) => {
  const { key } = req.params;
  let { value } = req.body;
  if (value === null || typeof value !== "object") {
    return res.status(400).json({ success: false, message: "Nothing to save." });
  }
  if (key === "branding" && !isImageUrl(clean(value.logo, 500))) {
    return res.status(400).json({ success: false, message: "Logo must be an image link starting with https://" });
  }
  if (key === "school") {
    // Links that end up in href/src attributes must be real web links (blocks javascript: and similar).
    const links = ["facebook", "youtube", "instagram", "chairmanPhoto", "heroImage", "visionImage", "prospectusUrl"];
    const bad = links.find((k) => value[k] && !/^(https:\/\/\S+|\/[\w./-]*)$/.test(String(value[k]).trim()));
    if (bad) return res.status(400).json({ success: false, message: `“${bad}” must be a link starting with https://` });
  }
  if (key === "heroSlides") {
    // Photos end up in src attributes: allow only https links.
    if (!Array.isArray(value)) return res.status(400).json({ success: false, message: "Nothing to save." });
    if (value.some((s) => !isImageUrl(clean(s?.image, 500)))) {
      return res.status(400).json({ success: false, message: "Every slider photo must be uploaded or be a link starting with https://" });
    }
  }
  if (key === "admissionBanner") {
    // Keep only the known fields, cleaned. lastDate is optional but must be a real YYYY-MM-DD date.
    const lastDate = clean(value.lastDate, 10);
    // (round trip catches dates like 2027-02-30, which JavaScript would quietly turn into 2 March)
    const parsed = Date.parse(`${lastDate}T00:00:00Z`);
    const realDate = /^\d{4}-\d{2}-\d{2}$/.test(lastDate) && !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === lastDate;
    if (lastDate && !realDate) {
      return res.status(400).json({ success: false, message: "Please pick a valid last date." });
    }
    value = { enabled: value.enabled === true, session: clean(value.session, 20), lastDate };
  }
  if (key === "disclosureDocuments" || key === "disclosureAcademics") {
    // Document links end up in href attributes: allow only real web links.
    if (!Array.isArray(value)) return res.status(400).json({ success: false, message: "Nothing to save." });
    const bad = value.find((d) => d?.url && !/^https:\/\/\S+$/.test(String(d.url).trim()));
    if (bad) return res.status(400).json({ success: false, message: `The link for “${clean(bad.title, 80)}” must start with https://` });
  }
  await pool.query(
    `INSERT INTO site_content (key, value, updated_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)],
  );
  await logActivity(req, "Saved website section", CONTENT_LABELS[key] ?? key);
  res.json({ success: true, message: "Saved. The website now shows the new content." });
});

// Removing a section's saved value makes the website fall back to the built-in content again.
app.delete("/api/admin/content/:key", requireAdmin, canEditContent, async (req, res) => {
  const { rowCount } = await pool.query(`DELETE FROM site_content WHERE key = $1`, [req.params.key]);
  if (rowCount) await logActivity(req, "Reset website section to original", CONTENT_LABELS[req.params.key] ?? req.params.key);
  res.json({ success: true });
});

// ---------- Admin: notices (teachers too) ----------
app.get("/api/admin/notices", requireAdmin, async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM notices ORDER BY created_at DESC`);
  res.json({ success: true, data: rows });
});

app.post("/api/admin/notices", requireAdmin, async (req, res) => {
  const title = clean(req.body.title, 200);
  const body = clean(req.body.body, 2000);
  const link = clean(req.body.link, 500);
  if (!title) return res.status(400).json({ success: false, message: "Notice title is required." });
  if (link && !/^(https?:\/\/|\/)/.test(link)) {
    return res.status(400).json({ success: false, message: "Link must start with https:// or /" });
  }
  const { rows } = await pool.query(
    `INSERT INTO notices (title, body, link, is_important) VALUES ($1, $2, $3, $4) RETURNING *`,
    [title, body || null, link || null, Boolean(req.body.isImportant)],
  );
  await logActivity(req, "Posted notice", title);
  res.json({ success: true, data: rows[0] });
});

app.patch("/api/admin/notices/:id", requireAdmin, async (req, res) => {
  const { isActive, isImportant } = req.body;
  const text = (key, max) => (typeof req.body[key] === "string" ? clean(req.body[key], max) : null);
  const title = text("title", 200);
  const body = text("body", 2000);
  const link = text("link", 500);
  if (title === "") return res.status(400).json({ success: false, message: "Notice title is required." });
  if (link && !/^(https?:\/\/|\/)/.test(link)) {
    return res.status(400).json({ success: false, message: "Link must start with https:// or /" });
  }
  // Empty strings clear body/link; null (not sent) leaves the column unchanged.
  const { rows } = await pool.query(
    `UPDATE notices SET
       is_active = COALESCE($1, is_active),
       is_important = COALESCE($2, is_important),
       title = COALESCE($3, title),
       body = CASE WHEN $4::text IS NULL THEN body ELSE NULLIF($4, '') END,
       link = CASE WHEN $5::text IS NULL THEN link ELSE NULLIF($5, '') END
     WHERE id = $6 RETURNING title`,
    [
      typeof isActive === "boolean" ? isActive : null,
      typeof isImportant === "boolean" ? isImportant : null,
      title,
      body,
      link,
      Number(req.params.id),
    ],
  );
  if (rows[0]) {
    const action =
      typeof isActive === "boolean" ? (isActive ? "Showed notice" : "Hid notice")
      : typeof isImportant === "boolean" ? (isImportant ? "Marked notice important" : "Unmarked notice important")
      : "Edited notice";
    await logActivity(req, action, rows[0].title);
  }
  res.json({ success: true });
});

app.delete("/api/admin/notices/:id", requireAdmin, async (req, res) => {
  const { rows } = await pool.query(`DELETE FROM notices WHERE id = $1 RETURNING title`, [Number(req.params.id)]);
  if (rows[0]) await logActivity(req, "Deleted notice", rows[0].title);
  res.json({ success: true });
});

// Catch errors from async admin handlers (Express 5 forwards rejected promises here)
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Something went wrong on the server." });
});

// ---------- Start ----------
// A promise error nobody caught: log it instead of letting Node stop the whole server.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise error (server keeps running):", reason);
});

// The database may be asleep (Neon) or briefly unreachable while the server starts: try a few times
// before giving up, instead of exiting on the first failure.
const startDb = async (attempts = 5) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await initDb();
    } catch (err) {
      if (attempt >= attempts) throw err;
      const wait = attempt * 3;
      console.warn(`Database not ready (attempt ${attempt} of ${attempts}: ${err.code || err.message}). Trying again in ${wait} s…`);
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
};

let server;
startDb()
  .then(() => {
    console.log("Database ready (contact_messages, admission_enquiries, notices, gallery_photos, site_content, admin_users, activity_log, custom_pages).");
    if (!cloudinaryReady) console.log("Cloudinary keys not set: admins can add gallery photos by link only.");
    server = app.listen(PORT, () => console.log(`Backend server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("CRITICAL: Could not connect to the database or create tables.", err.message);
    process.exit(1);
  });

// Render sends SIGTERM before a redeploy or restart: finish requests in progress, close the database
// connections, then exit (forced after 10 s so a stuck request can't hold up the deploy).
const shutdown = (signal) => {
  console.log(`${signal} received: shutting down.`);
  setTimeout(() => process.exit(0), 10 * 1000).unref();
  (server ? new Promise((r) => server.close(r)) : Promise.resolve())
    .then(() => pool.end())
    .catch((err) => console.error("Error while shutting down:", err.message))
    .finally(() => process.exit(0));
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
