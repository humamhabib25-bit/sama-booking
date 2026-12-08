/* أقسام موقع المجمع: الخدمات، الأسعار، عن المجمع، النصائح، الصور، التواصل.
   المحتوى كله من content.js. الحجز نفسه يبقى بـ app.js بدون تغيير. */
(() => {
  const X = window.SAMA_SITE, A = window.SAMA_APP;
  if (!X) return;
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const iqd = n => Number(n).toLocaleString("en-US");
  const wa = (t = "مرحبا، عندي استفسار") => `https://wa.me/${X.whatsapp}?text=${encodeURIComponent(t)}`;
  const ig = `https://instagram.com/${X.instagram}`;

  // روابط التواصل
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

  // الأسعار
  $("#fees").innerHTML = X.prices.fees.map(f => `
    <div class="fee"><span>${esc(f.name)}</span><b>${iqd(f.price)} <small>دينار</small></b>${f.note ? `<em>${esc(f.note)}</em>` : ""}</div>`).join("");
  $("#pkgNote").textContent = X.prices.packagesNote || "";
  $("#pkgs").innerHTML = X.prices.packages.map(p => `
    <div class="pkg"><span>${esc(p.name)}</span><span class="pr">${p.old ? `<s>${iqd(p.old)}</s>` : ""}<b>${iqd(p.price)}</b></span></div>`).join("");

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

  // أزرار الحجز الإضافية
  $("#openBook3").addEventListener("click", () => A?.ready() && A.openBook());

  // التنقل بين الأقسام بدون تغيير الرابط (حتى ما يتأثر رابط الموظفين)
  const nav = $("#snav");
  nav.addEventListener("click", e => {
    const a = e.target.closest("[data-go]"); if (!a) return;
    e.preventDefault();
    if (location.hash === "#staff" || location.hash === "#setup") { history.pushState(null, "", location.pathname); window.dispatchEvent(new HashChangeEvent("hashchange")); }
    document.getElementById(a.dataset.go)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // تمييز القسم الحالي
  const links = [...nav.querySelectorAll("[data-go]")];
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(l => l.classList.toggle("on", l.dataset.go === en.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(l => { const s = document.getElementById(l.dataset.go); if (s) io.observe(s); });
  }
  // صفحة الموظفين ما تحتاج شريط الأقسام
  const syncStaff = () => nav.classList.toggle("hidden", location.hash === "#staff" || location.hash === "#setup");
  window.addEventListener("hashchange", syncStaff); syncStaff();
})();
