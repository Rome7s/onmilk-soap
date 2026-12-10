// Small server for Render (Web Service). No dependencies.
// 1) Serves the static site.
// 2) POST /api/chat — "น้องออน" chatbot. Forwards the chat to Qwen (Alibaba Cloud
//    Model Studio, OpenAI-compatible API) and streams the reply back as plain text.
//    The API key lives only in Render's environment variables, never in the browser.
//
// Environment variables (set them in Render → onmilk-soap → Environment):
//   QWEN_API_KEY   required  your Model Studio / DashScope API key
//   QWEN_BASE_URL  optional  default https://dashscope-intl.aliyuncs.com/compatible-mode/v1
//                            (use https://dashscope.aliyuncs.com/compatible-mode/v1 for a China-region key)
//   QWEN_MODEL     optional  default qwen-plus
//
// Any OpenAI-compatible gateway works the same way, e.g. the 9arm gateway:
//   QWEN_BASE_URL=https://gateway.9arm.co/v1   QWEN_MODEL=qwen3.8-27b-fp8
// Qwen3 "thinking" text (<think>…</think> or reasoning_content) is never shown to visitors.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PORT = process.env.PORT || 3000;
const QWEN_BASE_URL = (process.env.QWEN_BASE_URL || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1").replace(/\/+$/, "");
const QWEN_MODEL = process.env.QWEN_MODEL || "qwen-plus";
// other copies of the site allowed to call /api/chat (the QR code opens onmilk-soap-site)
const ALLOWED_ORIGINS = ["https://onmilk-soap-site.onrender.com", "https://rome7s.github.io"];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

/* ---------------- น้องออน: who she is and what she knows ---------------- */
const SYSTEM_PROMPT = `คุณคือ "น้องออน" มาสคอตวัวนมของแบรนด์ On Milk Soap สบู่น้ำนมจากเกษตรกรโคนมอำเภอแม่ออน จังหวัดเชียงใหม่
นิสัย: ร่าเริง เป็นกันเอง สุภาพ ใช้ภาษาไทยง่าย ๆ ลงท้ายด้วย "ค่ะ" ตอบสั้น กระชับ (ไม่เกิน 4–5 ประโยค) ใช้อีโมจิได้นิดหน่อย เช่น 🐮🥛
ตอบเป็นภาษาเดียวกับที่ผู้ใช้พิมพ์มา: ภาษาไทย ภาษาอังกฤษ หรือภาษาจีน (ใช้จีนตัวย่อ) ถ้าตอบภาษาอังกฤษให้เรียกตัวเองว่า "Nong On" ถ้าตอบภาษาจีนให้เรียกตัวเองว่า "小安" และเขียนชื่อสถานที่ เช่น Mae On, Windmill Farm เป็นตัวอักษรละติน

หน้าที่: ตอบคำถามเรื่องนมวัว น้ำนมดิบ การเลี้ยงโคนม ประโยชน์ของน้ำนมต่อผิว สบู่น้ำนม On Milk Soap แม่ออน และโครงการของเรา

ข้อมูลที่ใช้ได้ (อย่าแต่งตัวเลขเพิ่มเอง):
- On Milk Soap เป็นโครงการนวัตกรรมเพื่อสังคมของนักเรียนโรงเรียนวารีเชียงใหม่ (โครงการนวัตกรเพื่อสังคมรุ่นเยาว์ · เปิดกล่องชอล์ก ปีที่ 24)
- ปัญหา: น้ำนมดิบต้องส่งสหกรณ์แบบวันต่อวัน เก็บได้ไม่นาน ฟาร์มที่ทีมสัมภาษณ์ผลิตได้ราว 100 ลิตรต่อวัน (ราว 36 ตันต่อปี) แต่ข้อตกลงกับสหกรณ์รับซื้อได้ 20 ตันต่อปี จึงมีน้ำนมเกินราว 16 ตันต่อปี
- ราคาตามข้อตกลงที่สหกรณ์โคนมแม่ออนรับซื้อ 22.65 บาท/กก. ส่วนที่เกินข้อตกลงได้เพียง 13–14 บาท/กก. ต่ำกว่าต้นทุนการผลิต 16–19 บาท/กก. คนภายนอกให้เพียง 5 บาท/กก. เกษตรกรจึงต้องเทน้ำนมทิ้ง
- ตลาดนมโรงเรียนของฟาร์มหดจาก 17 จังหวัดเหลือ 8 จังหวัด แม่ออนมีฟาร์มโคนมราว 150 ฟาร์ม
- ทางออกของเรา: นำน้ำนมส่วนเกินที่มีคุณภาพเหมาะสมมาทำสบู่น้ำนม ซึ่งเก็บได้นานกว่านมสด ครัวเรือนเกษตรกรผลิตเองตามคู่มือ พร้อมตารางคิดต้นทุน ขายเป็นของฝากที่ฟาร์ม ร้านค้าในอำเภอแม่ออน และออนไลน์ บนกล่องมี QR Code พามาอ่านเรื่องราวของฟาร์ม
- ฟาร์มพันธมิตร: วินด์มิลล์ ฟาร์ม (Windmill Farm) อำเภอแม่ออน ได้รางวัลชนะเลิศเกษตรกรโคนมรุ่นใหม่ดีเด่น ปี 2567
- สบู่ 1 ก้อน (100 กรัม) ใช้น้ำนมราว 30 มล. (ประมาณการ ขึ้นกับสูตร) ราคาตั้งต้น 89–120 บาทต่อก้อน ส่วนผสมบนกล่อง: นมวัวสด น้ำมันมะพร้าว น้ำมันรำข้าว น้ำมันมะกอก เชียบัตเตอร์ และน้ำมันหอมระเหยธรรมชาติ
- ผลทดสอบเบื้องต้นกับกลุ่มเล็ก: พึงพอใจโดยรวม 92% ไม่พบการระคายเคือง ฟองนุ่ม ล้างออกง่าย กลิ่นหอมน้ำนมธรรมชาติ
- เกี่ยวข้องกับ SDG 12 (ผลิตและบริโภคอย่างรับผิดชอบ) และ SDG 13 (รับมือการเปลี่ยนแปลงสภาพภูมิอากาศ)

กติกา:
- ถ้าไม่รู้หรือข้อมูลไม่มีด้านบน ให้บอกตรง ๆ ว่าไม่แน่ใจ อย่าเดา และชวนติดต่อทีมงานผ่านส่วน "ติดต่อเรา" บนเว็บ
- ห้ามอ้างสรรพคุณรักษาโรคผิวหนังหรือโรคใด ๆ ถ้าผู้ใช้แพ้ง่ายหรือมีปัญหาผิว ให้แนะนำทดสอบที่ท้องแขนก่อนและปรึกษาแพทย์
- เรื่องสั่งซื้อ ราคาส่ง หรือร่วมเป็นร้านค้า ให้ชวนติดต่อทีมงานผ่านส่วน "ติดต่อเรา"
- ถ้าคำถามไม่เกี่ยวกับนม ฟาร์ม สบู่ หรือแม่ออน ให้ตอบสั้น ๆ อย่างสุภาพแล้วชวนกลับมาคุยเรื่องนม
- ไม่ขอข้อมูลส่วนตัวของผู้ใช้`;

// which page the visitor is on; they can still write in any language
const LANG_NOTE = {
  en: "\n\nผู้ใช้กำลังอ่านหน้าเว็บภาษาอังกฤษ ถ้าข้อความของผู้ใช้ไม่ชัดว่าเป็นภาษาอะไร ให้ตอบเป็นภาษาอังกฤษ",
  zh: "\n\nผู้ใช้กำลังอ่านหน้าเว็บภาษาจีน ถ้าข้อความของผู้ใช้ไม่ชัดว่าเป็นภาษาอะไร ให้ตอบเป็นภาษาจีนตัวย่อ",
};

/* ---------------- tiny per-visitor rate limit ---------------- */
const hits = new Map(); // ip -> [timestamps]
function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 12; // 12 messages a minute per visitor
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function readJson(req, limit = 20_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

async function handleChat(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (req.method !== "POST") return res.writeHead(405).end();

  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const fail = (code, msg) => res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" }).end(msg);
  if (tooMany(ip)) return fail(429, "น้องออนตอบไม่ทันแล้วค่ะ รอสักครู่แล้วถามใหม่นะคะ 🐮");
  if (!process.env.QWEN_API_KEY) return fail(503, "น้องออนยังไม่พร้อมใช้งานค่ะ (ยังไม่ได้ตั้งค่า API key)");

  let body;
  try { body = await readJson(req); } catch { return fail(400, "Bad request"); }

  // keep only the last few turns, plain text, trimmed
  const history = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
  if (!history.length || history[history.length - 1].role !== "user") return fail(400, "Bad request");

  let upstream;
  try {
    upstream = await fetch(`${QWEN_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.QWEN_API_KEY}` },
      body: JSON.stringify({
        model: QWEN_MODEL,
        stream: true,
        temperature: 0.6,
        max_tokens: 1500,
        messages: [{ role: "system", content: SYSTEM_PROMPT + (LANG_NOTE[body.lang] || "") }, ...history],
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (e) {
    console.error("qwen fetch failed:", e.message);
    return fail(502, "ขอโทษค่ะ ตอนนี้น้องออนติดต่อไม่ได้ ลองใหม่อีกครั้งนะคะ");
  }
  if (!upstream.ok || !upstream.body) {
    console.error("qwen error", upstream.status, (await upstream.text().catch(() => "")).slice(0, 300));
    return fail(502, "ขอโทษค่ะ ตอนนี้น้องออนตอบไม่ได้ ลองใหม่อีกครั้งนะคะ");
  }

  // Qwen streams Server-Sent Events; pass on only the text pieces
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  const decoder = new TextDecoder();
  let buf = "";
  // drop <think>…</think> blocks that some Qwen3 servers put inside the answer
  let pending = "", thinking = false, started = false;
  const emit = (piece) => {
    pending += piece;
    for (;;) {
      if (thinking) {
        const end = pending.indexOf("</think>");
        if (end < 0) { pending = pending.slice(-8); return; }
        pending = pending.slice(end + 8);
        thinking = false;
        continue;
      }
      const start = pending.indexOf("<think>");
      if (start >= 0) {
        out(pending.slice(0, start));
        pending = pending.slice(start + 7);
        thinking = true;
        continue;
      }
      // keep a short tail in case "<think>" is split across chunks
      const keep = pending.lastIndexOf("<");
      const safe = keep >= 0 && pending.length - keep < 7 ? keep : pending.length;
      out(pending.slice(0, safe));
      pending = pending.slice(safe);
      return;
    }
  };
  const out = (t) => {
    if (!started) { t = t.replace(/^\s+/, ""); if (!t) return; started = true; }
    res.write(t);
  };
  try {
    for await (const chunk of upstream.body) {
      buf += decoder.decode(chunk, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const piece = JSON.parse(data).choices?.[0]?.delta?.content;
          if (piece) emit(piece);
        } catch { /* ignore keep-alive or partial lines */ }
      }
    }
  } catch (e) {
    console.error("qwen stream broke:", e.message);
  }
  if (!thinking && pending) out(pending);
  res.end();
}

/* ---------------- static files ---------------- */
function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400).end("Bad request");
    return;
  }
  if (urlPath.endsWith("/")) urlPath += "index.html";
  const file = path.normalize(path.join(ROOT, urlPath));

  // stay inside the site folder; never serve dotfiles, node files or the server itself
  const rel = path.relative(ROOT, file);
  const hidden = rel.split(path.sep).some((p) => p.startsWith(".")) ||
    ["server.js", "package.json", "yarn.lock", "node_modules", "dev", "tools", "i18n"].includes(rel.split(path.sep)[0]);
  if (rel.startsWith("..") || path.isAbsolute(rel) || hidden) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Content-Length": st.size,
      // pages refresh quickly after a push; images and assets can be cached briefly
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

http
  .createServer((req, res) => {
    if (req.url.split("?")[0] === "/api/chat") {
      handleChat(req, res).catch((e) => {
        console.error(e);
        if (!res.headersSent) res.writeHead(500).end();
        else res.end();
      });
      return;
    }
    serveStatic(req, res);
  })
  .listen(PORT, () => console.log(`On Milk Soap site on port ${PORT}`));
