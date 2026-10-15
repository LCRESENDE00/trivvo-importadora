/* =========================================================
   Trivvo Importadora — interações
   ========================================================= */

/* ---------- CONFIGURAÇÃO: troque pelos dados reais ---------- */
const CONFIG = {
  // Somente números com DDI + DDD, ex.: "5531999998888". Vazio = formulário usa e-mail.
  whatsapp: "",
  email: "contato@seudominio.com.br",
  phoneLabel: "(00) 00000-0000",
};

(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ---------- Dados de contato ---------- */
  $$('[data-config="email"]').forEach((el) => {
    el.textContent = CONFIG.email;
    if (el.tagName === "A") el.href = "mailto:" + CONFIG.email;
  });
  $$('[data-config="phone"]').forEach((el) => (el.textContent = CONFIG.phoneLabel));

  const waFloat = $("#wa-float");
  if (CONFIG.whatsapp) {
    waFloat.href = "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent("Olá! Gostaria de falar sobre uma importação.");
    waFloat.target = "_blank";
    waFloat.rel = "noopener";
  }

  const ano = $("#ano");
  if (ano) ano.textContent = new Date().getFullYear();

  /* ---------- Header ---------- */
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Menu mobile ---------- */
  const toggle = $("#menu-toggle");
  const nav = $("#main-nav");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  };
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$("a", nav).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("open") && !nav.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
  });

  /* ---------- Link ativo no menu ---------- */
  const navLinks = $$('.main-nav a[href^="#"]:not(.btn)');
  const sections = navLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- Animação de entrada ---------- */
  const revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealEls.forEach((el, i) => {
      el.style.transitionDelay = (i % 3) * 70 + "ms";
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add("in"));
  }

  /* ---------- Abas (modalidades) ---------- */
  $$("[data-tabs]").forEach((wrap) => {
    const tabs = $$('[role="tab"]', wrap);
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        $("#" + t.getAttribute("aria-controls")).hidden = !on;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (next) { e.preventDefault(); select(next); next.focus(); }
      });
    });
  });

  /* ---------- Números no padrão brasileiro ---------- */
  function parseBR(value) {
    if (typeof value !== "string") return Number(value) || 0;
    let s = value.replace(/[^\d.,-]/g, "");
    if (!s) return 0;
    if (s.includes(",")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, "");
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  }
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const num2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pctFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const fmtBRL = (n) => brl.format(n);

  /* ---------- Simulador de custos ---------- */
  const sim = $("#sim-form");
  if (sim) {
    const moneyIds = ["fob", "frete", "seguro", "desp-aduaneiras", "desp-operacionais"];
    const rateIds = ["cambio"];
    const pctIds = ["aliq-ii", "aliq-ipi", "aliq-pis", "aliq-cofins", "aliq-icms", "aliq-afrmm"];
    const v = (id) => parseBR($("#" + id).value);
    const pct = (id) => Math.min(Math.max(v(id), 0), 99.99) / 100;

    let lastSummary = "";

    function calc() {
      const cambio = v("cambio");
      const fobBRL = v("fob") * cambio;
      const freteBRL = v("frete") * cambio;
      const seguroBRL = v("seguro") * cambio;
      const modal = ($('input[name="modal"]:checked', sim) || {}).value || "maritimo";

      const va = fobBRL + freteBRL + seguroBRL;            // valor aduaneiro (CIF)
      const ii = va * pct("aliq-ii");
      const ipi = (va + ii) * pct("aliq-ipi");
      const pis = va * pct("aliq-pis");
      const cofins = va * pct("aliq-cofins");
      const afrmm = modal === "maritimo" ? freteBRL * pct("aliq-afrmm") : 0;
      const despAd = v("desp-aduaneiras");
      const despOp = v("desp-operacionais");

      const aliqIcms = pct("aliq-icms");
      const baseIcms = (va + ii + ipi + pis + cofins + afrmm + despAd) / (1 - aliqIcms); // ICMS "por dentro"
      const icms = baseIcms * aliqIcms;

      const tributos = ii + ipi + pis + cofins + afrmm + icms;
      const despesas = despAd + despOp;
      const total = va + tributos + despesas;
      const fator = fobBRL > 0 ? total / fobBRL : 0;

      const set = (id, n) => ($("#" + id).textContent = fmtBRL(n));
      set("r-total", total);
      set("r-va", va);
      set("r-ii", ii);
      set("r-ipi", ipi);
      set("r-pis", pis);
      set("r-cofins", cofins);
      set("r-afrmm", afrmm);
      set("r-icms", icms);
      set("r-desp", despesas);
      set("r-tributos", tributos);

      $("#r-factor").textContent = fobBRL > 0
        ? "≈ " + num2.format(fator) + "× o valor FOB em reais"
        : "Informe o valor da mercadoria";

      const parts = [
        ["mercadoria", fobBRL],
        ["logistica", freteBRL + seguroBRL],
        ["tributos", tributos],
        ["despesas", despesas],
      ];
      const bar = $("#stack-bar");
      parts.forEach(([key, val]) => {
        const share = total > 0 ? (val / total) * 100 : 0;
        $(".seg-" + key, bar).style.width = share + "%";
        $("#l-" + key).textContent = pctFmt.format(share) + "%";
      });
      bar.setAttribute(
        "aria-label",
        "Composição do custo: " + parts.map(([k, val]) => k + " " + pctFmt.format(total > 0 ? (val / total) * 100 : 0) + "%").join(", ")
      );

      $("#aliq-afrmm").closest(".field").style.opacity = modal === "maritimo" ? "1" : ".45";

      const modalLabel = { maritimo: "Marítimo", aereo: "Aéreo", rodoviario: "Rodoviário" }[modal];
      lastSummary =
        "Simulação: FOB US$ " + num2.format(v("fob")) +
        " | Frete US$ " + num2.format(v("frete")) +
        " | Modal " + modalLabel +
        " | Câmbio R$ " + num2.format(cambio) +
        " | Custo estimado " + fmtBRL(total);
    }

    sim.addEventListener("input", calc);
    sim.addEventListener("change", calc);
    sim.addEventListener("submit", (e) => e.preventDefault());

    // Formata ao sair do campo
    [...moneyIds, ...rateIds].forEach((id) => {
      $("#" + id).addEventListener("blur", (e) => { e.target.value = num2.format(parseBR(e.target.value)); });
    });
    pctIds.forEach((id) => {
      $("#" + id).addEventListener("blur", (e) => { e.target.value = pctFmt.format(parseBR(e.target.value)); });
    });

    // No desktop, deixa as alíquotas visíveis para equilibrar as colunas
    if (window.matchMedia("(min-width: 961px)").matches) $(".advanced", sim).open = true;

    calc();

    // Leva a simulação para o formulário
    $("#sim-cta").addEventListener("click", () => {
      const note = $("#sim-attach");
      note.textContent = "Sua simulação será anexada à mensagem — " + lastSummary.replace("Simulação: ", "");
      note.hidden = false;
      note.dataset.summary = lastSummary;
    });
  }

  /* ---------- Formulário de contato ---------- */
  const form = $("#contact-form");
  const toast = $("#toast");
  let toastTimer;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 4200);
  };

  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstInvalid = null;
      $$("[required]", form).forEach((input) => {
        const ok = input.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim()) : input.value.trim() !== "";
        input.closest(".field").classList.toggle("invalid", !ok);
        if (!ok && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        firstInvalid.focus();
        showToast("Preencha os campos obrigatórios destacados.");
        return;
      }

      const d = Object.fromEntries(new FormData(form).entries());
      const lines = [
        "Olá, Trivvo! Gostaria de uma cotação de importação.",
        "",
        "Nome: " + d.nome,
        "Empresa: " + d.empresa,
        "E-mail: " + d.email,
        d.telefone ? "WhatsApp: " + d.telefone : null,
        "Serviço: " + d.servico,
        d.origem ? "Origem: " + d.origem : null,
        "",
        "Detalhes: " + d.mensagem,
      ];
      const attach = $("#sim-attach");
      if (attach && !attach.hidden && attach.dataset.summary) lines.push("", attach.dataset.summary);
      const text = lines.filter((l) => l !== null).join("\n");

      if (CONFIG.whatsapp) {
        window.open("https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
      } else {
        window.location.href =
          "mailto:" + CONFIG.email +
          "?subject=" + encodeURIComponent("Cotação de importação — " + d.empresa) +
          "&body=" + encodeURIComponent(text);
      }
      showToast("Tudo certo! Abrimos sua mensagem pronta para envio.");
    });

    $$("input, textarea", form).forEach((el) =>
      el.addEventListener("input", () => el.closest(".field").classList.remove("invalid"))
    );
  }
})();
