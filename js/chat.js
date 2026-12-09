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

  const root = document.createElement("div");
  root.className = "nongon";
  root.innerHTML = `
    <div class="no-teaser" role="status" hidden>
      <button class="no-teaser-x" type="button" aria-label="ปิดข้อความ">×</button>
      <b>มู~ สวัสดีค่ะ</b> ถามน้องออนเรื่องนมได้นะคะ
    </div>
    <button class="no-launch" type="button" aria-expanded="false" aria-controls="no-panel" aria-label="คุยกับน้องออน">
      <img src="images/logo.jpg" alt=""><span class="no-dot" aria-hidden="true"></span>
    </button>
    <section class="no-panel" id="no-panel" role="dialog" aria-label="แชตกับน้องออน" hidden>
      <header class="no-head">
        <img class="no-ava" src="images/logo.jpg" alt="">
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
    if (role !== "user") row.innerHTML = '<img src="images/logo.jpg" alt="">';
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
    row.innerHTML = '<img src="images/logo.jpg" alt=""><p><i></i><i></i><i></i></p>';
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
