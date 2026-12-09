/* =========================================================
   น้องออน — chat popup. Talks to /api/chat on the Render server,
   which forwards to Qwen. Replies stream in word by word.
   ========================================================= */
(() => {
  // GitHub Pages has no server, so it borrows the Render one
  const API = location.hostname.endsWith("github.io")
    ? "https://onmilk-soap.onrender.com/api/chat"
    : "/api/chat";
  const KEY = "nongon-chat";
  const GREETING = "สวัสดีค่ะ 🐮 หนูชื่อน้องออน วัวนมจากแม่ออนค่ะ อยากรู้อะไรเรื่องนม ฟาร์มโคนม หรือสบู่ On Milk ถามหนูได้เลยนะคะ";
  const SUGGEST = ["ทำไมเกษตรกรต้องเทนมทิ้ง?", "น้ำนมดีต่อผิวยังไง?", "สบู่ 1 ก้อนช่วยอะไรได้บ้าง?", "แม่ออนอยู่ที่ไหน?"];

  // น้องออน's face — a Holstein drawn in the box illustration's brown line
  const FACE = (id) => `<svg class="no-face" viewBox="0 0 100 100" aria-hidden="true">
    <defs><clipPath id="nf${id}"><path d="M50 10C66 10 74 20 73 34C72 46 66 56 64 68H36C34 56 28 46 27 34C26 20 34 10 50 10Z"/></clipPath></defs>
    <g class="nf-ear l"><path d="M28 30C18 24 6 26 2 32C8 38 20 38 29 35Z"/><path class="in" d="M24 31C17 28 10 29 7 32C12 35 19 35 24 33Z"/></g>
    <g class="nf-ear r"><path d="M72 30C82 24 94 26 98 32C92 38 80 38 71 35Z"/><path class="in" d="M76 31C83 28 90 29 93 32C88 35 81 35 76 33Z"/></g>
    <path class="nf-horn" d="M33 15C29 8 24 5 19 6C23 9 26 14 27 20ZM67 15C71 8 76 5 81 6C77 9 74 14 73 20Z"/>
    <path class="nf-head" d="M50 10C66 10 74 20 73 34C72 46 66 56 64 68H36C34 56 28 46 27 34C26 20 34 10 50 10Z"/>
    <g clip-path="url(#nf${id})" class="nf-patch"><path d="M22 12C32 6 44 10 45 20C46 32 41 45 37 58C30 52 25 41 24 30Z"/><path d="M78 12C68 6 56 10 55 20C54 32 59 45 63 58C70 52 75 41 76 30Z"/></g>
    <path class="nf-shade" d="M44 50C46 56 54 56 56 50"/>
    <path class="nf-tuft" d="M42 13c2-5 6-6 8-2 2-4 6-3 8 2"/>
    <g class="nf-eyes"><ellipse cx="34.5" cy="37" rx="3.4" ry="4"/><ellipse cx="65.5" cy="37" rx="3.4" ry="4"/><circle class="hl" cx="35.6" cy="35.6" r="1.1"/><circle class="hl" cx="66.6" cy="35.6" r="1.1"/></g>
    <path class="nf-muzzle" d="M33 70C33 62 41 60 50 60S67 62 67 70C67 80 60 88 50 88S33 80 33 70Z"/>
    <path class="nf-nose" d="M38 70c1-4 6-5 8-1 1 3-2 6-5 6s-4-2-3-5zM62 70c-1-4-6-5-8-1-1 3 2 6 5 6s4-2 3-5z"/>
    <path class="nf-mouth" d="M43 83q7 2 14 0"/>
  </svg>`;
  let faceN = 0;

  const root = document.createElement("div");
  root.className = "nongon";
  root.innerHTML = `
    <div class="no-teaser" role="status" hidden>
      <button class="no-teaser-x" type="button" aria-label="ปิดข้อความ">×</button>
      <b>มู~ สวัสดีค่ะ</b> ถามน้องออนเรื่องนมได้นะคะ
    </div>
    <button class="no-launch" type="button" aria-expanded="false" aria-controls="no-panel" aria-label="คุยกับน้องออน">
      ${FACE("l")}<span class="no-dot" aria-hidden="true"></span>
    </button>
    <section class="no-panel" id="no-panel" role="dialog" aria-label="แชตกับน้องออน" hidden>
      <header class="no-head">
        <span class="no-ava">${FACE("h")}</span>
        <div><b>น้องออน</b><small>ผู้ช่วยเรื่องนมจากแม่ออน · ตอบโดย AI</small></div>
        <button class="no-x" type="button" aria-label="ปิดแชต">×</button>
      </header>
      <div class="no-log" aria-live="polite"></div>
      <div class="no-suggest"></div>
      <form class="no-form">
        <input type="text" name="q" maxlength="400" autocomplete="off" placeholder="พิมพ์คำถามเรื่องนม…" aria-label="พิมพ์คำถาม">
        <button type="submit" aria-label="ส่ง"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg></button>
      </form>
      <p class="no-fine">น้องออนเป็น AI อาจตอบผิดได้ ข้อมูลสำคัญโปรดสอบถามทีมงาน</p>
    </section>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const launch = $(".no-launch"), panel = $(".no-panel"), log = $(".no-log"), form = $(".no-form");
  const input = form.q, sendBtn = form.querySelector("button"), teaser = $(".no-teaser"), suggest = $(".no-suggest");
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch {}
  let busy = false;

  const clean = (t) => t.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "");
  function bubble(role, text) {
    const row = document.createElement("div");
    row.className = "no-msg " + (role === "user" ? "me" : "bot");
    if (role !== "user") row.innerHTML = `<span class="no-mini">${FACE(++faceN)}</span>`;
    const b = document.createElement("p");
    b.textContent = clean(text);
    row.append(b);
    log.append(row);
    log.scrollTop = log.scrollHeight;
    return b;
  }
  function typing() {
    const row = document.createElement("div");
    row.className = "no-msg bot typing";
    row.innerHTML = `<span class="no-mini">${FACE(++faceN)}</span><p><i></i><i></i><i></i></p>`;
    log.append(row);
    log.scrollTop = log.scrollHeight;
    return row;
  }
  function renderSuggest() {
    suggest.innerHTML = "";
    if (history.length) return;
    SUGGEST.forEach((q) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.onclick = () => ask(q);
      suggest.append(b);
    });
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-20))); } catch {} }

  function open(state) {
    const show = state ?? panel.hidden;
    panel.hidden = !show;
    launch.setAttribute("aria-expanded", String(show));
    root.classList.toggle("is-open", show);
    teaser.hidden = true;
    if (show) {
      if (!log.children.length) {
        bubble("assistant", GREETING);
        history.forEach((m) => bubble(m.role, m.content));
        renderSuggest();
      }
      setTimeout(() => input.focus(), 250);
    }
  }

  async function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    busy = true;
    sendBtn.disabled = true;
    suggest.innerHTML = "";
    bubble("user", q);
    history.push({ role: "user", content: q });
    input.value = "";
    const dots = typing();
    root.classList.add("is-thinking");
    let text = "", el = null;
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!r.ok || !r.body) throw new Error((await r.text().catch(() => "")) || "error");
      const reader = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        if (!el && text.trim()) { dots.remove(); el = bubble("assistant", text); }
        else if (el) { el.textContent = clean(text); log.scrollTop = log.scrollHeight; }
      }
      if (!text.trim()) throw new Error("empty");
      history.push({ role: "assistant", content: text });
      save();
    } catch (e) {
      dots.remove();
      if (el) el.parentElement.remove();
      const msg = e.message && /[ก-๙]/.test(e.message) ? e.message : "ขอโทษค่ะ ตอนนี้น้องออนตอบไม่ได้ ลองใหม่อีกครั้งนะคะ 🙏";
      bubble("assistant", msg).parentElement.classList.add("err");
      history.pop();
    } finally {
      busy = false;
      sendBtn.disabled = false;
      root.classList.remove("is-thinking");
      input.focus();
    }
  }

  launch.addEventListener("click", () => open());
  $(".no-x").addEventListener("click", () => { open(false); launch.focus(); });
  $(".no-teaser-x").addEventListener("click", (e) => { e.stopPropagation(); teaser.hidden = true; sessionStorage.setItem(KEY + "-t", "1"); });
  teaser.addEventListener("click", () => open(true));
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { open(false); launch.focus(); } });

  // say hello once per visit, a few seconds after the page settles
  if (!sessionStorage.getItem(KEY + "-t")) setTimeout(() => { if (panel.hidden) teaser.hidden = false; }, 4000);
})();
