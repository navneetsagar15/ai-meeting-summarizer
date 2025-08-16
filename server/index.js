import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import multer from "multer";
import nodemailer from "nodemailer";
import Groq from "groq-sdk";
import OpenAI from "openai";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
import { getDB } from "./db.js";
import { v4 as uuidv4 } from "uuid";
import basicAuth from "basic-auth";
import { marked } from "marked";

console.log("Server script starting...");

const app = express();
dotenv.config();
console.log("Loaded GROQ_API_KEY:", process.env.GROQ_API_KEY);


const PORT = process.env.PORT || 8080;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests without origin (like curl, Postman)
    if (!origin) return callback(null, true);
    // For development, allow any localhost origin
    if (origin.startsWith("http://localhost")) return callback(null, true);
    // Only allow whitelisted origins
    const allowed = CORS_ORIGIN.split(",").map(s => s.trim());
    if (allowed.includes("*") || allowed.includes(origin)) return callback(null, true);
    return callback(new Error("Not allowed by CORS"), false);
  },
  credentials: false
}));

app.options('*', cors());

// app.use(cors({ origin: CORS_ORIGIN.split(",").map(s => s.trim()), credentials: false }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan("tiny"));

// DB instance
let db;
getDB().then(d => { db = d; }).catch(err => {
  console.error("DB init failed", err);
  process.exit(1);
});

// Multer for text/markdown uploads
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const ok = ["text/plain", "text/markdown", "text/x-markdown", "application/octet-stream"]
      .includes(file.mimetype) || /\.txt$|\.md$/i.test(file.originalname);
    cb(ok ? null : new Error("Only .txt or .md files are allowed"), ok);
  },
  limits: { fileSize: 2 * 1024 * 1024 }
});

// ---------- AI Provider Setup ----------
const groqKey = process.env.GROQ_API_KEY;
const openaiKey = process.env.OPENAI_API_KEY;
const useGroq = !!groqKey;

const groq = groqKey ? new Groq({ apiKey: groqKey }) : null;
const openai = openaiKey ? new OpenAI({ apiKey: openaiKey }) : null;

const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

async function generateSummary({ prompt, text }) {
  const system = `You are an assistant that produces concise, well-structured meeting summaries.
- Respect the user's custom instruction exactly.
- If not specified, default to: bullet points, key decisions, owners, and deadlines.
- Keep it scannable; use markdown where helpful (headings, bullets).
- Only output the summary; do not include extra commentary.`;

  const user = `Custom Instruction:
"""${prompt}"""

Raw Transcript:
"""${text}"""`;

  if (useGroq && groq) {
    const resp = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature: 0.3
    });
    return resp.choices?.[0]?.message?.content?.trim() || "";
  }

  if (openai) {
    const resp = await openai.chat.completions.create({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature: 0.3
    });
    return resp.choices?.[0]?.message?.content?.trim() || "";
  }

  throw new Error("No AI provider configured. Set GROQ_API_KEY or OPENAI_API_KEY.");
}

// ---------- Helpers ----------
function adminAuth(req, res, next) {
  const user = basicAuth(req);
  const u = process.env.ADMIN_USER || "admin";
  const p = process.env.ADMIN_PASS || "changeme";
  if (!user || user.name !== u || user.pass !== p) {
    res.set("WWW-Authenticate", 'Basic realm="admin"');
    return res.status(401).send("Unauthorized");
  }
  next();
}

// Log to DB after response
async function logUsage(req, res, next) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "";
  res.on("finish", async () => {
    try {
      await db.run(
        "INSERT INTO logs (ip, method, route, status) VALUES (?, ?, ?, ?)",
        [ip, req.method, req.path, res.statusCode]
      );
    } catch (e) {
      console.error("Log insert failed", e);
    }
  });
  next();
}

app.use(logUsage);

// Rate limiting
const summarizeLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many summarize requests. Try again soon." }
});
const emailLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many email requests. Try again soon." }
});

// ---------- Routes ----------

// Health check
app.get("/api/health", async (req, res) => {
  const provider = useGroq ? "groq" : (openai ? "openai" : "none");
  const stats = await db.get("SELECT COUNT(*) as count FROM summaries");
  res.json({ ok: true, provider, summaries: stats?.count ?? 0 });
});

// Summarize (multipart or JSON) + Save + Return share link
app.post("/api/summarize", summarizeLimiter, upload.single("file"), async (req, res) => {
  try {
    const prompt = (req.body.prompt || "").toString();
    if (!prompt) return res.status(400).json({ error: "Missing 'prompt'." });

    let text = (req.body.text || "").toString();
    if (!text && req.file) {
      text = req.file.buffer.toString("utf-8");
    }
    if (!text) return res.status(400).json({ error: "Provide 'text' or attach a .txt/.md file." });

    const summary = await generateSummary({ prompt, text });

    const id = uuidv4();
    await db.run("INSERT INTO summaries (id, prompt, summary) VALUES (?, ?, ?)", [id, prompt, summary]);
    const baseURL = `${req.protocol}://${req.get("host")}`;
    const link = `${baseURL}/s/${id}`;

    res.json({ summary, id, link });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Summarization failed" });
  }
});

// Get summary JSON
app.get("/api/summaries/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const row = await db.get("SELECT id, prompt, summary, created_at FROM summaries WHERE id = ?", [id]);
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: "Failed to load summary" });
  }
});

// Public share page (renders markdown to HTML)
app.get("/s/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const row = await db.get("SELECT summary, created_at FROM summaries WHERE id = ?", [id]);
    if (!row) return res.status(404).send("Not found");

    const html = marked.parse(row.summary || "");
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <title>Meeting Summary</title>
      </head>
      <body>
        <div>${html}</div>
        <p><em>Created at: ${row.created_at}</em></p>
      </body>
      </html>
    `);
  } catch (e) {
    res.status(500).send("Error loading summary");
  }
});


// app.get("/s/:id", async (req, res) => {
//   try {
//     const { id } = req.params;
//     const row = await db.get("SELECT summary, created_at FROM summaries WHERE id = ?", [id]);
//     if (!row) return res.status(404).send("Not found");
//     const html = marked.parse(row.summary || "");
//     res.send(`<!doctype html>
// <html>
// <head>
//   <meta charset="utf-8" />
//   <meta name="viewport" content="width=device-width, initial-scale=1" />
//   <title>Shared Summary</title>
//   <style>
//     body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; margin: 24px; }
//     .card { max-width: 860px; margin: 0 auto; }
//     .muted { color: #666; font-size: 12px; }
//   </style>
// </head>
// <body>
//   <div class="card">
//     <h1>Meeting Summary</h1>
//     <div class="muted">Created at: ${row.created_at}</div>
//     <hr/>
//     <div>${html}</div>
//   </div>
// </body>
// </html>`);
//   } catch (e) {
//     res.status(500).send("Failed to render summary");
//   }
// });

// Admin: list recent summaries (basic auth)
app.get("/api/admin/summaries", adminAuth, async (req, res) => {
  try {
    const rows = await db.all("SELECT id, prompt, created_at FROM summaries ORDER BY created_at DESC LIMIT 100");
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to list summaries" });
  }
});

// Email
app.post("/api/email", emailLimiter, async (req, res) => {
  try {
    const { to, subject, html } = req.body;
    if (!to || !html) return res.status(400).json({ error: "Missing fields: to, html" });

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject,
      html
    });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send email" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});



// app.post("/api/email", emailLimiter, async (req, res) => {
//   try {
//     const { to, subject, html, text } = req.body || {};
//     if (!to) return res.status(400).json({ error: "Missing 'to'." });

//     const transporter = nodemailer.createTransport({
//       host: process.env.SMTP_HOST,
//       port: Number(process.env.SMTP_PORT || 587),
//       secure: String(process.env.SMTP_SECURE || "false") === "true",
//       auth: {
//         user: process.env.SMTP_USER,
//         pass: process.env.SMTP_PASS
//       }
//     });

//     const info = await transporter.sendMail({
//       from: process.env.SMTP_FROM || process.env.SMTP_USER,
//       to,
//       subject: subject || "Meeting Summary",
//       text: text || undefined,
//       html: html || undefined
//     });

//     res.json({ ok: true, messageId: info.messageId });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: err.message || "Email send failed" });
//   }
// });

// app.listen(PORT, () => {
//   console.log(`Server listening on :${PORT}`);
// });
