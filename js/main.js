/* =========================================================
   On Milk Soap — ตั้งค่าที่ทีมงานแก้ได้ง่าย ๆ อยู่ตรงนี้
   ========================================================= */
const SITE = {
  // ลิงก์เพจ Facebook เช่น "https://www.facebook.com/onmilksoap"
  facebookUrl: "",
  facebookName: "On Milk Soap",

  // LINE: ใส่ LINE ID (เช่น "@onmilksoap") หรือลิงก์เต็ม "https://line.me/R/ti/p/@onmilksoap"
  lineId: "",
  lineUrl: "",
};

/* ---------- Page language (th / en / zh) ---------- */
const LANG = (document.documentElement.lang || "th").slice(0, 2);
const T = {
  th: { soon: "เร็ว ๆ นี้", addLine: "เพิ่มเพื่อนใน LINE", num: "th-TH" },
  en: { soon: "Coming soon", addLine: "Add us on LINE", num: "en-US" },
  zh: { soon: "即将推出", addLine: "添加 LINE 好友", num: "zh-CN" },
}[LANG] || { soon: "เร็ว ๆ นี้", addLine: "เพิ่มเพื่อนใน LINE", num: "th-TH" };

/* ---------- Facebook / LINE ---------- */
function setSocial(id, url, label) {
  const el = document.getElementById(id);
  if (!el) return;
  const small = el.querySelector("small");
  if (url) {
    const a = document.createElement("a");
    a.className = el.className;
    a.id = id;
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = el.innerHTML;
    a.querySelector("small").textContent = label;
    el.replaceWith(a);
  } else {
    el.setAttribute("aria-disabled", "true");
    small.textContent = T.soon;
  }
}
setSocial("fb", SITE.facebookUrl, SITE.facebookName || SITE.facebookUrl);
const lineUrl = SITE.lineUrl || (SITE.lineId ? "https://line.me/R/ti/p/" + encodeURIComponent(SITE.lineId) : "");
setSocial("line", lineUrl, SITE.lineId || T.addLine);

/* ---------- Photo slots ----------
   <div class="photo" data-photo="images/xxx.jpg" data-alt="...">  (SVG fallback inside)
   ถ้ามีไฟล์รูปใน images/ จะแสดงรูปจริงแทนภาพวาดอัตโนมัติ */
document.querySelectorAll("[data-photo]").forEach((slot) => {
  const img = new Image();
  img.alt = slot.dataset.alt || "";
  img.decoding = "async";
  img.onload = () => {
    slot.prepend(img);
    slot.classList.add("has-photo");
  };
  img.src = slot.dataset.photo;
});

/* ---------- Highlight the current section in the nav ----------
   A pill glides behind the active link; on phones the row scrolls it into view. */
const navList = document.querySelector(".nav ul");
const links = [...document.querySelectorAll(".nav ul a")];
const targets = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
const ind = document.createElement("span");
ind.className = "ind";
ind.setAttribute("aria-hidden", "true");
navList.prepend(ind);
navList.classList.add("has-ind");
const moveInd = () => {
  const a = links.find((l) => l.getAttribute("aria-current") === "true");
  if (!a || a.parentElement.classList.contains("cta")) { ind.classList.remove("on"); return; }
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.parentElement.offsetLeft}px)`;
  ind.classList.add("on");
};
const setCurrent = (id) => {
  links.forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + id));
  moveInd();
  const a = links.find((l) => l.getAttribute("href") === "#" + id);
  if (a && navList.scrollWidth > navList.clientWidth) {
    const li = a.parentElement;
    navList.scrollTo({ left: li.offsetLeft - (navList.clientWidth - li.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
};
links.forEach((a) => a.addEventListener("click", () => setCurrent(a.getAttribute("href").slice(1))));
addEventListener("resize", moveInd);
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)),
    { rootMargin: "-45% 0px -50% 0px" }
  );
  targets.forEach((t) => io.observe(t));
}

/* ---------- Quiet fade-in as sections scroll into view ---------- */
const revealGroups = [
  [".sec .intro", "rv"], [".mission blockquote", "rv"], [".gal figure", "rv"], [".post > div", "rv"],
  [".heard li, .steps li", "rv", 0.1], [".impact, .loop", "rv"], [".sdg span", "rv"], [".join-card, .sec > .wrap > h2", "rv"],
  [".portrait, .pano, .mosaic figure, .voice .photo", "rv-img", 0.15],
  [".post", "draw", 0],
];
const revealed = [];
revealGroups.forEach(([sel, cls, step = 0.08]) => {
  document.querySelectorAll(sel).forEach((el) => {
    // stagger siblings that share a parent
    const sibs = [...el.parentElement.children].filter((c) => c.matches(sel));
    el.style.setProperty("--d", Math.min(sibs.indexOf(el), 4) * step + "s");
    el.classList.add(cls);
    revealed.push(el);
  });
});

if ("IntersectionObserver" in window) {
  const ro = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        ro.unobserve(e.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
  );
  revealed.forEach((el) => ro.observe(el));
} else {
  revealed.forEach((el) => el.classList.add("in"));
}

/* ---------- Scroll-linked touches (skipped for reduced motion) ---------- */
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const nav = document.querySelector(".nav");
  const heroImg = document.querySelector(".hero .art img");
  const pano = document.querySelector(".pano img");
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    nav && nav.classList.toggle("scrolled", scrollY > 40);
    // hero photo pans slowly upward as the page moves
    if (heroImg && scrollY < innerHeight * 1.2) heroImg.style.objectPosition = `50% ${58 - Math.min(scrollY / innerHeight, 1) * 10}%`;
    // Mae On panorama drifts sideways while it crosses the screen
    if (pano) {
      const r = pano.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const k = 1 - (r.top + r.height) / (innerHeight + r.height); // 0 → 1
        pano.style.objectPosition = `${35 + k * 30}% 50%`;
      }
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
}

/* ---------- Loop nodes fade in one after another ---------- */
document.querySelectorAll(".nodes li").forEach((li, i) => li.style.setProperty("--i", i));

/* ---------- "What does one bar help" ----------
   Estimates — update when the team confirms the real recipe and price. */
const BAR = { mlPerBar: 30, price: 89, outsiderPerKg: 5, cartonMl: 200 };
const chips = document.querySelectorAll(".impact .chips button");
if (chips.length) {
  const $ = (id) => document.getElementById(id);
  const fmt = (n, d = 0) => n.toLocaleString(T.num, { minimumFractionDigits: d, maximumFractionDigits: d });
  const carton = (f) =>
    `<svg class="carton" viewBox="0 0 30 46"><path class="body" d="M4 14 9 4h12l5 10v29H4z"/>` +
    `<rect class="milk" x="5" width="20" y="${43 - 28 * f}" height="${28 * f}" rx="1"/>` +
    `<path d="M4 14h22" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>`;
  const pop = (el) => { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); };
  const render = (n) => {
    const ml = n * BAR.mlPerBar;
    $("ml").textContent = fmt(ml);
    $("baht").textContent = fmt(n * BAR.price);
    $("v-out").textContent = fmt((ml / 1000) * BAR.outsiderPerKg, 2);
    const boxes = ml / BAR.cartonMl;
    let html = "";
    for (let i = 0; i < Math.floor(boxes); i++) html += carton(1);
    if (boxes % 1 > 0.001) html += carton(boxes % 1);
    $("cartons").innerHTML = html;
    pop($("ml")); pop($("baht"));
    chips.forEach((c) => c.setAttribute("aria-pressed", String(+c.dataset.n === n)));
  };
  chips.forEach((c) => c.addEventListener("click", () => render(+c.dataset.n)));
  render(1);
}

/* ---------- Language popup ---------- */
const langBox = document.querySelector(".nav .lang");
if (langBox) {
  document.addEventListener("click", (e) => { if (langBox.open && !langBox.contains(e.target)) langBox.open = false; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && langBox.open) { langBox.open = false; langBox.querySelector("summary").focus(); }
  });
}
