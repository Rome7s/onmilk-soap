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
    small.textContent = "เร็ว ๆ นี้";
  }
}
setSocial("fb", SITE.facebookUrl, SITE.facebookName || SITE.facebookUrl);
const lineUrl = SITE.lineUrl || (SITE.lineId ? "https://line.me/R/ti/p/" + encodeURIComponent(SITE.lineId) : "");
setSocial("line", lineUrl, SITE.lineId || "เพิ่มเพื่อนใน LINE");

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

/* ---------- Highlight the current section in the nav ---------- */
const links = [...document.querySelectorAll(".nav ul a")];
const targets = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + e.target.id));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  targets.forEach((t) => io.observe(t));
}

/* ---------- Animations ---------- */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Scroll reveal: tag elements, then mark them .in when they enter the viewport
const revealGroups = [
  [".sec .intro", "rv"],
  [".mission .wrap > *", "rv"],
  [".gal figure", "rv"],
  [".post > *", "rv"],
  [".heard li", "rv"],
  [".stop", "rv"],
  [".sdg span", "rv"],
  [".join-card, .sec > .wrap > h2", "rv"],
  ["footer .wrap > *", "rv"],
  [".pano, .mosaic figure, .collage", "rv-img"],
];
const revealed = [];
revealGroups.forEach(([sel, cls]) => {
  document.querySelectorAll(sel).forEach((el) => {
    // stagger siblings that share a parent
    const sibs = [...el.parentElement.children].filter((c) => c.matches(sel));
    el.style.setProperty("--d", Math.min(sibs.indexOf(el), 5) * 0.12 + "s");
    el.classList.add(cls);
    revealed.push(el);
  });
});
const road = document.querySelector(".road");
if (road) revealed.push(road);

if ("IntersectionObserver" in window) {
  const ro = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        if (e.target.matches(".stat")) countUp(e.target.querySelector("b"));
        ro.unobserve(e.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
  );
  revealed.forEach((el) => ro.observe(el));
  document.querySelectorAll(".stat").forEach((el) => ro.observe(el));
} else {
  revealed.forEach((el) => el.classList.add("in"));
}

// Count numbers up (keeps the original text format, e.g. "12–14 ฿", "21.25 ฿")
function countUp(el) {
  if (!el || reduceMotion || el.dataset.done) return;
  el.dataset.done = "1";
  const final = el.textContent;
  const nums = [...final.matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]);
  const dur = 1400;
  const t0 = performance.now();
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const ease = 1 - Math.pow(1 - k, 3);
    let i = 0;
    el.textContent = final.replace(/\d+(?:\.\d+)?/g, () => {
      const s = nums[i++];
      const dec = (s.split(".")[1] || "").length;
      return (parseFloat(s) * ease).toFixed(dec);
    });
    if (k < 1) requestAnimationFrame(tick);
    else el.textContent = final;
  };
  requestAnimationFrame(tick);
}

// Reading progress bar under the menu
const bar = document.querySelector(".progress");
if (bar) {
  let ticking = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? (scrollY / max).toFixed(4) : 0);
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

// Gentle parallax on the hero scene
const art = document.querySelector(".hero .art > svg");
if (art && !reduceMotion) {
  addEventListener("scroll", () => {
    const y = Math.min(scrollY, 700);
    art.style.transform = `translateY(${y * 0.18}px) scale(${1 + y * 0.0002})`;
  }, { passive: true });
}
