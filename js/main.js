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

/* ---------- Quiet fade-in as sections scroll into view ---------- */
const revealGroups = [
  [".sec .intro", "rv"], [".mission blockquote", "rv"], [".gal figure", "rv"], [".post > div", "rv"],
  [".heard li, .steps li", "rv", 0.1], [".stop", "rv", 0.15], [".sdg span", "rv"], [".join-card, .sec > .wrap > h2", "rv"],
  [".portrait, .pano, .mosaic figure, .voice .photo", "rv-img", 0.15],
  [".post, .road", "draw", 0],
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
    if (heroImg && scrollY < innerHeight * 1.2) heroImg.style.objectPosition = `50% ${64 - Math.min(scrollY / innerHeight, 1) * 18}%`;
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
