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
