(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // نسخ الكود
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    const box = b.closest(".card").querySelector(".code code") || b.closest(".card").querySelector(".code");
    const text = box ? box.innerText : "";
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const old = b.textContent;
    b.textContent = "اتنسخ ✓";
    setTimeout(() => { b.textContent = old; }, 1500);
  });

  // حالة (loading / ok / error / empty)
  window.setStatus = function (el, kind, html) {
    if (!el) return;
    if (!html) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.className = "status " + kind;
    el.innerHTML = html;
  };
  window.loadingStatus = (msg) => '<span class="spinner"></span>' + (msg || "بنجيب البيانات...");
  window.pretty = (d) => JSON.stringify(d, null, 2);
  window.ms = (t0) => Math.round(performance.now() - t0) + " ms";
  window.esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  window.out = (el, text) => { if (el) el.textContent = text; };
  window.chips = (el, pairs) => {
    if (!el) return;
    el.innerHTML = pairs.map(([k, v]) => '<span class="chip">' + k + ": <b>" + esc(v) + "</b></span>").join("");
  };
})();
