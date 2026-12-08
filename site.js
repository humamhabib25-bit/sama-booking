/* أقسام موقع المجمع: الخدمات، الأسعار، عن المجمع، النصائح، الصور، التواصل.
   المحتوى من content.js وlab-prices.js، والإظهار والإخفاء من إعدادات لوحة الإدارة. */
(() => {
  const X = window.SAMA_SITE, A = window.SAMA_APP, LAB = window.SAMA_LAB || [];
  if (!X) return;
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const iqd = n => Number(n).toLocaleString("en-US");
  const wa = (t = "مرحبا، عندي استفسار") => `https://wa.me/${X.whatsapp}?text=${encodeURIComponent(t)}`;
  const ig = `https://instagram.com/${X.instagram}`;

  [["#heroWa", wa()], ["#cWa", wa()], ["#mWa", wa()], ["#cMap", X.map], ["#cIg", ig], ["#igLink", ig]].forEach(([s, h]) => { const e = $(s); if (e) e.href = h; });
  $("#cCall").href = "tel:" + X.phone;

  // الخدمات
  $("#svcs").innerHTML = X.services.map((s, i) => `
    <article class="svc${s.soon ? " soon" : ""}">
      <span class="num">${String(i + 1).padStart(2, "0")}</span>
      <h3>${esc(s.title)}${s.soon ? ' <em>قريباً</em>' : ""}</h3>
      <p>${esc(s.text)}</p>
      ${s.soon ? "" : s.action === "book"
        ? `<button class="lnk" data-svc="${i}">احجز موعد ←</button>`
        : `<a class="lnk" href="${wa(s.msg)}" target="_blank" rel="noopener">اسأل على واتساب ←</a>`}
    </article>`).join("");
  $("#svcs").addEventListener("click", e => {
    const b = e.target.closest("[data-svc]"); if (!b || !A?.ready()) return;
    const key = X.services[+b.dataset.svc].book;
    const d = key && A.docs().find(d => d.active && ((d.specialty || "") + " " + d.name).includes(key));
    A.openBook(d ? d.id : null);
  });

  // الكشفية
  $("#fees").innerHTML = X.prices.fees.map(f => `
    <div class="fee"><span>${esc(f.name)}</span><b>${iqd(f.price)} <small>دينار</small></b>${f.note ? `<em>${esc(f.note)}</em>` : ""}</div>`).join("");

  // أسعار التحاليل حسب التصنيف، مع بحث
  let cat = 0;
  const total = LAB.reduce((n, c) => n + c.tests.length, 0);
  $("#labCats").innerHTML = `<button data-c="-1">الكل<span>${total}</span></button>` + LAB.map((c, i) => `<button data-c="${i}">${esc(c.name)}<span>${c.tests.length}</span></button>`).join("");
  const norm = s => s.toLowerCase().replace(/[\s\-()/]/g, "");
  const AR = { "سكر": "sugar glucose hba1c fbs rbs", "دم": "cbc hb blood", "كلى": "renal rft urea creat", "كبد": "liver lft alt ast", "دهون": "lipid cholesterol tg", "غدة": "thyroid tsh t3 t4", "درقية": "thyroid tsh", "فيتامين": "vitamin d b12", "حديد": "iron ferritin tibc", "حمل": "hcg pregnancy", "ادرار": "urine gue", "إدرار": "urine gue", "خروج": "stool gse", "هرمون": "hormone", "زرع": "culture", "اورام": "tumor psa cea ca", "أورام": "tumor psa cea ca" };
  function drawLab() {
    const q = $("#labQ").value.trim();
    const words = q ? Object.entries(AR).filter(([k]) => q.includes(k)).flatMap(([, v]) => v.split(" ")) : [];
    const hit = t => !q || norm(t).includes(norm(q)) || words.some(w => norm(t).includes(w));
    const cats = LAB.map((c, i) => ({ ...c, i, tests: c.tests.filter(([n]) => hit(n)) })).filter(c => c.tests.length && (q || cat < 0 || c.i === cat));
    document.querySelectorAll("#labCats button").forEach(b => b.classList.toggle("on", !q && +b.dataset.c === cat));
    $("#labList").innerHTML = cats.length ? cats.map(c => `
      <div class="labgroup"><h4>${esc(c.name)}${c.hint ? ` <small>${esc(c.hint)}</small>` : ""}</h4>
        <div class="labrows">${c.tests.map(([n, p]) => `<div class="labrow"><span class="tn">${esc(n)}</span><b>${iqd(p)}</b></div>`).join("")}</div></div>`).join("")
      : `<div class="labempty">ما لگينا تحليل بهالاسم. اسأل على <a href="${wa("مرحبا، أريد أسأل عن سعر تحليل: " + q)}" target="_blank" rel="noopener">الواتساب</a>.</div>`;
  }
  $("#labCats").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; cat = +b.dataset.c; $("#labQ").value = ""; drawLab(); });
  $("#labQ").addEventListener("input", drawLab);
  if (LAB.length) drawLab(); else $("#labBox").classList.add("hidden");

  // عن المجمع
  $("#aboutTitle").textContent = X.about.title;
  $("#aboutText").textContent = X.about.text;
  $("#aboutPts").innerHTML = X.about.points.map(p => `<li>${esc(p)}</li>`).join("");
  $("#hours").innerHTML = X.hours.map(h => `
    <div class="hr"><b>${esc(h.who)}</b><span>${esc(h.days)}: ${esc(h.time)}</span><span>الجمعة: ${esc(h.fri)}</span></div>`).join("");

  // النصائح والصور
  $("#tipsList").innerHTML = X.tips.map(t => `
    <article class="tip"><span class="tag">${esc(t.tag)}</span><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></article>`).join("");
  $("#gal").innerHTML = X.gallery.map(g => `
    <figure><img src="${esc(g.src)}" alt="${esc(g.alt)}" loading="lazy"><figcaption>${esc(g.alt)}</figcaption></figure>`).join("");

  $("#openBook3").addEventListener("click", () => A?.ready() && A.openBook());

  // إظهار وإخفاء الأقسام من الإعدادات
  const nav = $("#snav");
  function applySettings(st) {
    if (!st) return;
    const site = st.site || {};
    document.querySelectorAll("[data-sec]").forEach(sec => {
      const on = site[sec.dataset.sec] !== false;
      sec.classList.toggle("hidden", !on);
      nav.querySelector(`[data-go="${sec.id}"]`)?.classList.toggle("hidden", !on);
    });
    $("#labBox").classList.toggle("hidden", st.show_lab_prices === false || !LAB.length);
  }
  window.addEventListener("sama:ready", e => applySettings(e.detail));
  if (A?.ready()) applySettings(A.settings());

  // التنقل بين الأقسام بدون تغيير الرابط
  nav.addEventListener("click", e => {
    const a = e.target.closest("[data-go]"); if (!a) return;
    e.preventDefault();
    if (location.hash === "#staff" || location.hash === "#setup") { history.pushState(null, "", location.pathname); window.dispatchEvent(new HashChangeEvent("hashchange")); }
    document.getElementById(a.dataset.go)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const links = [...nav.querySelectorAll("[data-go]")];
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) links.forEach(l => l.classList.toggle("on", l.dataset.go === en.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(l => { const s = document.getElementById(l.dataset.go); if (s) io.observe(s); });
  }
  // عداد زيارات الموقع (مرة وحدة لكل جلسة، بدون أي معلومات شخصية)
  try {
    if (!/^#(staff|setup)/.test(location.hash) && !sessionStorage.getItem("sama_v")) {
      sessionStorage.setItem("sama_v", "1");
      let id = localStorage.getItem("sama_vid"); if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem("sama_vid", id); }
      const r = (new URLSearchParams(location.search).get("r") || "").toLowerCase().slice(0, 20);
      const ref = document.referrer || "";
      const src = r || (/instagram/.test(ref) ? "ig" : /facebook|fb\./.test(ref) ? "fb" : /google\./.test(ref) ? "google" : /tiktok/.test(ref) ? "tt" : /whatsapp|wa\.me/.test(ref) ? "wa" : ref && !ref.includes(location.host) ? "other" : "direct");
      const dev = matchMedia("(max-width: 860px)").matches ? "mobile" : "desktop";
      const C = window.SAMA_CONFIG;
      fetch(C.url + "/rest/v1/rpc/log_visit", { method: "POST", headers: { "Content-Type": "application/json", apikey: C.key, Authorization: "Bearer " + C.key }, body: JSON.stringify({ p_visitor: id, p_source: src, p_device: dev }), keepalive: true }).catch(() => {});
    }
  } catch {}
  const syncStaff = () => {
    const staff = location.hash === "#staff" || location.hash === "#setup";
    nav.classList.toggle("hidden", staff);
    document.querySelector(".callbtn")?.classList.toggle("hidden", staff);
  };
  window.addEventListener("hashchange", syncStaff); syncStaff();
})();
