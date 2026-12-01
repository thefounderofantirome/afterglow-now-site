import fx from "./fx/fx.js";
import silkFolds from "./fx/silk-folds/effect.js";
import dg from "./diagrams/diagram.js";

fx.register(silkFolds);

const cfg = window.KITFERRY_SITE_CONFIG || {};
const header = document.querySelector(".site-header");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

function setButtonLabel(el, text) {
  if (!el) return;
  const inner = el.querySelector(".btn-label");
  if (inner) {
    inner.textContent = text;
  } else {
    el.textContent = text;
  }
}

function getEffectiveTheme() {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function syncScrollHeader() {
  if (!header) return;
  header.setAttribute("data-scrolled", window.scrollY > 4 ? "true" : "false");
}
window.addEventListener("scroll", syncScrollHeader, { passive: true });
syncScrollHeader();

// Mobile navigation drawer
const menuToggleBtn = document.getElementById("mobile-menu-toggle");
const mobileNavPanel = document.getElementById("mobile-nav-panel");

function setMobileMenuOpen(open) {
  if (!menuToggleBtn || !mobileNavPanel) return;
  mobileNavPanel.hidden = !open;
  menuToggleBtn.setAttribute("aria-expanded", String(open));
}

if (menuToggleBtn && mobileNavPanel) {
  menuToggleBtn.addEventListener("click", () => {
    const isOpen = menuToggleBtn.getAttribute("aria-expanded") === "true";
    setMobileMenuOpen(!isOpen);
  });
  mobileNavPanel.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMobileMenuOpen(false));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !mobileNavPanel.hidden) {
      setMobileMenuOpen(false);
      menuToggleBtn.focus();
    }
  });
}

// Screen map for 2.5x Retina real desktop & handoff report captures (WebP)
const HERO_SCREENS = {
  selection: {
    base: "app-selection",
    title: "KitFerry · Choose what to move",
    alt: "KitFerry desktop application showing app selection, cache exclusion, and QuickBooks, Classic Outlook, Google Chrome, and OBS Studio modules."
  },
  drive: {
    base: "app-drive",
    title: "KitFerry · Receive from attached drive",
    alt: "KitFerry desktop application recovering ArthurDent user profile directly from an attached NVMe drive."
  },
  lan: {
    base: "app-lan",
    title: "KitFerry · Pair the receiving PC",
    alt: "KitFerry desktop application displaying 6-digit Gigabit LAN pairing code 482 915."
  },
  cloud: {
    base: "app-cloud",
    title: "KitFerry · Encrypted Cloud Profiles",
    alt: "KitFerry desktop application connected to Northside PC Repair Vault with encrypted client snapshots and Windows 11 shop templates."
  },
  report: {
    base: "report-handoff",
    title: "Northside PC Repair · Migration Handoff Report",
    alt: "Printable Northside PC Repair Migration Handoff Report with ISO QR support badge and verified item checklist."
  }
};

const heroShowcase = document.getElementById("hero-showcase");
const heroViewport = document.querySelector(".desktop-viewport");
const windowTitleEl = document.getElementById("window-title-label");
const captionEl = document.getElementById("showcase-caption");
const screenTabs = Array.from(document.querySelectorAll("[data-screen-tab]"));
const themedImgs = document.querySelectorAll("img.themed-screen[data-screen-key]");
let switchSeq = 0;

function getHeroLayers() {
  if (!heroViewport) return { front: document.getElementById("hero-screen-img"), back: null };
  const front = heroViewport.querySelector(".desktop-screen-img.is-front") || document.getElementById("hero-screen-img");
  const back = heroViewport.querySelector(".desktop-screen-img.is-back");
  return { front, back };
}

function syncRetinaImagesForTheme(theme) {
  const { front, back } = getHeroLayers();
  if (front) {
    const key = front.getAttribute("data-screen-current") || "selection";
    const info = HERO_SCREENS[key] || HERO_SCREENS.selection;
    front.src = `./assets/screens/${info.base}-${theme}.webp`;
    if (back) back.src = `./assets/screens/${info.base}-${theme}.webp`;
  }
  themedImgs.forEach((img) => {
    const base = img.getAttribute("data-screen-key");
    if (base) {
      img.src = `./assets/screens/${base}-${theme}.webp`;
    }
  });
}

// WebGL 2.0 OKLab Shader Stage + Feature Card Painted Panels + Closing CTA Stage (fx.js)
const heroWebglEl = document.getElementById("hero-webgl-stage");
const ctaWebglEl = document.getElementById("cta-webgl-stage");
const cardPanelEls = Array.from(document.querySelectorAll(".lit-panel-bg[data-card-fx]"));
let heroFxCtrl = null;
let ctaFxCtrl = null;
const cardFxCtrls = [];

function heroPaletteForTheme(theme) {
  if (theme === "dark") {
    return {
      bg: "#121724",
      surface: "#1a2236",
      ink: "#eceff4",
      muted: "#8c96ab",
      accent: "#5e8df2",
      accentInk: "#0e121b"
    };
  }
  return {
    bg: "#dfe7f6",
    surface: "#d0dcf2",
    ink: "#1f2329",
    muted: "#556074",
    accent: "#3563d9",
    accentInk: "#ffffff"
  };
}

function ctaPaletteForTheme(theme) {
  if (theme === "dark") {
    return heroPaletteForTheme("dark");
  }
  return {
    bg: "#e9eff9",
    surface: "#dce6f5",
    ink: "#1f2329",
    muted: "#4e5563",
    accent: "#9ab7eb",
    accentInk: "#ffffff"
  };
}

function cardPaletteForScene(scene, theme) {
  if (scene === "day") {
    return theme === "dark"
      ? { bg: "#172033", surface: "#202c46", ink: "#eceff4", muted: "#8c99b2", accent: "#5b89eb", accentInk: "#0f141e" }
      : { bg: "#d9e4f7", surface: "#c8d8f2", ink: "#1f2329", muted: "#536178", accent: "#3964cc", accentInk: "#ffffff" };
  }
  if (scene === "dusk") {
    return theme === "dark"
      ? { bg: "#1a1f30", surface: "#242a40", ink: "#f2f4f8", muted: "#9aa2b5", accent: "#d99b43", accentInk: "#151821" }
      : { bg: "#eee5d6", surface: "#e3d6c1", ink: "#1f2329", muted: "#665c4e", accent: "#b87024", accentInk: "#ffffff" };
  }
  // grain
  return theme === "dark"
    ? { bg: "#181d29", surface: "#22293a", ink: "#eceff4", muted: "#8b95a9", accent: "#4da697", accentInk: "#0e1318" }
    : { bg: "#dcebe7", surface: "#cbe0db", ink: "#1f2329", muted: "#4f635f", accent: "#1e7a6d", accentInk: "#ffffff" };
}

let diagramSpec = null;
const diagramEl = document.getElementById("kitferry-flow-diagram");

async function mountVisualEngines() {
  const theme = getEffectiveTheme();
  fx.config.base = new URL("./fx/", import.meta.url).href;

  if (heroWebglEl) {
    try {
      heroFxCtrl = await fx.mount(heroWebglEl, "fluted-glass", {
        palette: heroPaletteForTheme(theme),
        params: {
          ribWidth: 32,
          angle: -7,
          distortion: 0.44,
          highlight: 0.17,
          shadow: 0.14,
          background: 0,
          blur: 0.16,
          speed: reducedMotionQuery.matches ? 0 : 0.025,
          calm: 0.2
        },
        seed: 19
      });
    } catch {
      // Fallback handled automatically by CSS
    }
  }

  for (const panelEl of cardPanelEls) {
    const effectId = panelEl.getAttribute("data-card-fx") || "painterly-landscape";
    const scene = panelEl.getAttribute("data-card-scene") || "day";
    const seed = Number(panelEl.getAttribute("data-card-seed") || 11);
    const params =
      effectId === "painterly-landscape"
        ? { drift: 0.012, calm: 0, blur: 0.56, brush: 0.62, grain: 0.035, horizon: scene === "dusk" ? 0.38 : 0.35, hillY: 0.06, slope: 16 }
        : { speed: 0.12, grainMotion: 0, grain: 0.48, tint: 0.72, contrast: 0.62, softness: 0.5, calm: 0.15 };
    try {
      const ctrl = await fx.mount(panelEl, effectId, {
        palette: cardPaletteForScene(scene, theme),
        params,
        seed
      });
      cardFxCtrls.push({ el: panelEl, scene, ctrl });
    } catch {
      // CSS gradient fallback remains visible
    }
  }

  if (ctaWebglEl) {
    try {
      ctaFxCtrl = await fx.mount(ctaWebglEl, "silk-folds", {
        palette: ctaPaletteForTheme(theme),
        params: {
          speed: reducedMotionQuery.matches ? 0 : 0.08,
          calm: 0.25
        },
        seed: 7
      });
    } catch {
      // CSS gradient fallback remains visible
    }
  }

  if (diagramEl) {
    const inlineScript = diagramEl.querySelector('script[type="application/json"]');
    if (inlineScript) {
      try {
        diagramSpec = JSON.parse(inlineScript.textContent || "{}");
        dg.mount(diagramEl, diagramSpec, { controls: false });
      } catch {
        // ignore
      }
    }
  }
}

function refreshVisualThemes(theme) {
  syncRetinaImagesForTheme(theme);
  if (heroFxCtrl) {
    heroFxCtrl.setPalette(heroPaletteForTheme(theme));
  }
  if (ctaFxCtrl) {
    ctaFxCtrl.setPalette(ctaPaletteForTheme(theme));
  }
  cardFxCtrls.forEach(({ scene, ctrl }) => {
    ctrl.setPalette(cardPaletteForScene(scene, theme));
  });
}

// Theme switcher (Light / Dark)
const savedTheme = localStorage.getItem("kitferry-site-theme");
if (savedTheme === "light" || savedTheme === "dark") {
  document.documentElement.setAttribute("data-theme", savedTheme);
}
syncRetinaImagesForTheme(getEffectiveTheme());

const themeBtn = document.getElementById("theme-toggle");
if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("kitferry-site-theme", next);
    refreshVisualThemes(next);
  });
}

// Preload sibling Retina screens on idle so tab switching is instant
if ("requestIdleCallback" in window) {
  window.requestIdleCallback(() => {
    const theme = getEffectiveTheme();
    Object.values(HERO_SCREENS).forEach((item) => {
      const preload = new Image();
      preload.src = `./assets/screens/${item.base}-${theme}.webp`;
    });
  });
}

// Hero chapter switcher with cross-fade and animationend autoplay
async function activateHeroChapter(btn) {
  if (!btn) return;
  const target = btn.getAttribute("data-screen-tab") || "selection";
  const info = HERO_SCREENS[target] || HERO_SCREENS.selection;
  const theme = getEffectiveTheme();

  screenTabs.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
  if (captionEl) {
    captionEl.textContent = btn.getAttribute("data-caption") || "";
  }
  if (windowTitleEl) {
    windowTitleEl.textContent = info.title;
  }

  const { front, back } = getHeroLayers();
  if (!front) return;
  if (front.getAttribute("data-screen-current") === target) return;

  const seq = ++switchSeq;
  const nextSrc = `./assets/screens/${info.base}-${theme}.webp`;

  if (!back || reducedMotionQuery.matches) {
    front.setAttribute("data-screen-current", target);
    front.alt = info.alt;
    front.src = nextSrc;
    return;
  }

  back.src = nextSrc;
  try {
    await back.decode();
  } catch {
    // Proceed even if decode throws
  }
  if (seq !== switchSeq) return;

  back.classList.remove("is-back");
  back.classList.add("is-front");
  back.id = "hero-screen-img";
  back.setAttribute("data-screen-current", target);
  back.alt = info.alt;
  back.removeAttribute("aria-hidden");

  front.classList.remove("is-front");
  front.classList.add("is-back");
  front.removeAttribute("id");
  front.removeAttribute("data-screen-current");
  front.alt = "";
  front.setAttribute("aria-hidden", "true");
}

screenTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (heroShowcase) {
      heroShowcase.setAttribute("data-autoplay", "off");
      heroShowcase.setAttribute("data-paused", "false");
    }
    activateHeroChapter(btn);
  });
});

if (heroShowcase && screenTabs.length > 1) {
  let isHover = false;
  let isFocus = false;
  let isInView = true;

  const syncPausedState = () => {
    if (heroShowcase.getAttribute("data-autoplay") !== "on") return;
    heroShowcase.setAttribute("data-paused", String(isHover || isFocus || !isInView));
  };

  if (reducedMotionQuery.matches) {
    heroShowcase.setAttribute("data-autoplay", "off");
  } else {
    heroShowcase.addEventListener("mouseenter", () => {
      isHover = true;
      syncPausedState();
    });
    heroShowcase.addEventListener("mouseleave", () => {
      isHover = false;
      syncPausedState();
    });
    heroShowcase.addEventListener("focusin", () => {
      isFocus = true;
      syncPausedState();
    });
    heroShowcase.addEventListener("focusout", (e) => {
      if (!heroShowcase.contains(e.relatedTarget)) {
        isFocus = false;
        syncPausedState();
      }
    });

    if ("IntersectionObserver" in window) {
      const heroIo = new IntersectionObserver(
        (entries) => {
          isInView = Boolean(entries[0]?.isIntersecting);
          syncPausedState();
        },
        { threshold: 0.15 }
      );
      heroIo.observe(heroShowcase);
    }

    heroShowcase.addEventListener("animationend", (e) => {
      if (e.animationName !== "kitferry-tab-progress") return;
      if (heroShowcase.getAttribute("data-autoplay") !== "on") return;
      const currentIdx = screenTabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
      const nextIdx = (currentIdx + 1) % screenTabs.length;
      activateHeroChapter(screenTabs[nextIdx]);
    });
  }
}

// Audience segment tabs (#who) with roving tabindex + arrow key navigation
const segmentTabs = Array.from(document.querySelectorAll("[data-segment-tab]"));
const segmentPanels = Array.from(document.querySelectorAll("[data-segment-panel]"));

function selectSegmentTab(tab) {
  if (!tab) return;
  const key = tab.getAttribute("data-segment-tab");
  segmentTabs.forEach((t) => {
    const active = t === tab;
    t.setAttribute("aria-selected", String(active));
    t.setAttribute("tabindex", active ? "0" : "-1");
  });
  segmentPanels.forEach((panel) => {
    panel.hidden = panel.getAttribute("data-segment-panel") !== key;
  });
}

segmentTabs.forEach((tab, idx) => {
  tab.addEventListener("click", () => selectSegmentTab(tab));
  tab.addEventListener("keydown", (e) => {
    let targetIdx = -1;
    if (e.key === "ArrowRight") targetIdx = (idx + 1) % segmentTabs.length;
    else if (e.key === "ArrowLeft") targetIdx = (idx - 1 + segmentTabs.length) % segmentTabs.length;
    else if (e.key === "Home") targetIdx = 0;
    else if (e.key === "End") targetIdx = segmentTabs.length - 1;
    if (targetIdx >= 0) {
      e.preventDefault();
      selectSegmentTab(segmentTabs[targetIdx]);
      segmentTabs[targetIdx].focus();
    }
  });
});

// Scroll reveal observer
const revealNodes = Array.from(document.querySelectorAll("[data-reveal]"));
if (!reducedMotionQuery.matches && "IntersectionObserver" in window && revealNodes.length) {
  document.documentElement.classList.add("js-reveal");
  const revealIo = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
  );
  revealNodes.forEach((node) => revealIo.observe(node));
} else {
  revealNodes.forEach((node) => node.classList.add("is-in"));
}

// Mount WebGL shaders and comet-pulse diagram
mountVisualEngines();

// Expose helper so automated theme switches in tests also sync Retina screens & WebGL palettes
const themeObserver = new MutationObserver(() => {
  refreshVisualThemes(getEffectiveTheme());
});
themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

// Billing cadence toggle (Monthly vs Annual, 2 months free, 0px layout shift)
const billingTabs = document.querySelectorAll("[data-billing-cycle]");
const priceNodes = document.querySelectorAll("[data-price-monthly]");
billingTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const cycle = tab.getAttribute("data-billing-cycle");
    billingTabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    document.body.setAttribute("data-billing", cycle);
    priceNodes.forEach((node) => {
      const monthly = node.getAttribute("data-price-monthly");
      const annual = node.getAttribute("data-price-annual");
      const noteEl = node.closest(".plan-head")?.querySelector("[data-billing-note]");
      const formattedAnnual =
        noteEl?.getAttribute("data-annual-display") ||
        `$${Number(annual || 0).toLocaleString("en-US")}/yr`;
      if (cycle === "annual") {
        node.textContent = node.getAttribute("data-price-annual-monthly-equiv") || monthly;
        if (noteEl) {
          noteEl.textContent = `Billed ${formattedAnnual} USD · 2 months free`;
        }
      } else {
        node.textContent = monthly;
        if (noteEl) {
          noteEl.textContent = `Billed monthly · or ${formattedAnnual}`;
        }
      }
    });
  });
});

// Smoked-glass modal helper for checkout / download readiness
const modal = document.getElementById("action-modal");
const modalTitle = document.getElementById("modal-title");
const modalCopy = document.getElementById("modal-copy");
const modalPrimary = document.getElementById("modal-primary-link");
const modalCloseBtns = document.querySelectorAll("[data-close-modal]");

function openModal({ title, copy, href, ctaLabel }) {
  if (!modal || !modalTitle || !modalCopy || !modalPrimary) return;
  modalTitle.textContent = title;
  modalCopy.textContent = copy;
  modalPrimary.href = href;
  setButtonLabel(modalPrimary, ctaLabel);
  modal.hidden = false;
  modalPrimary.focus();
}

modalCloseBtns.forEach((b) => {
  b.addEventListener("click", () => {
    if (modal) modal.hidden = true;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal && !modal.hidden) {
    modal.hidden = true;
  }
});

// Plan checkout triggers
document.querySelectorAll("[data-checkout-plan]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const basePlan = btn.getAttribute("data-checkout-plan");
    const cycle = document.body.getAttribute("data-billing") || "monthly";
    const key = basePlan === "personal_30d" ? "personal_30d" : `${basePlan}_${cycle}`;
    const liveUrl = cfg.checkoutUrls && cfg.checkoutUrls[key];
    if (liveUrl) {
      window.location.href = liveUrl;
      return;
    }
    e.preventDefault();
    const label = btn.getAttribute("data-plan-label") || "KitFerry License";
    if (basePlan !== "personal_30d") {
      const trialSection = document.getElementById("bench-trial");
      if (trialSection) {
        trialSection.scrollIntoView({ behavior: reducedMotionQuery.matches ? "auto" : "smooth" });
        const shopInput = document.getElementById("shop-name");
        if (shopInput) window.setTimeout(() => shopInput.focus(), 320);
        return;
      }
    }
    const subject = encodeURIComponent(`Purchase ${label} (${cycle})`);
    openModal({
      title: label,
      copy: "Instant online card checkout is completing merchant activation. Request an immediate invoice link by email or start with the free 1-app trial download.",
      href: `mailto:${cfg.salesEmail || "founder@afterglow.now"}?subject=${subject}`,
      ctaLabel: "Request Instant Checkout Link"
    });
  });
});

// Download triggers
document.querySelectorAll("[data-download-kind]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const kind = btn.getAttribute("data-download-kind");
    const url = cfg.downloads && cfg.downloads[kind];
    if (url) {
      window.location.href = url;
      return;
    }
    e.preventDefault();
    const trialSection = document.getElementById("bench-trial");
    const subject = encodeURIComponent(`KitFerry ${cfg.productVersion || "1.1.0"} Signed Installer Build`);
    openModal({
      title: "Download KitFerry v" + (cfg.productVersion || "1.1.0") + " for Windows 10/11",
      copy: "Scan any Windows PC, run an isolated test-folder preview, and transfer 1 complete application live at zero cost. Repair shops can also request a 30-day Shop Pro USB Bench key below.",
      href: trialSection ? "#bench-trial" : `mailto:${cfg.supportEmail || "founder@afterglow.now"}?subject=${subject}`,
      ctaLabel: trialSection ? "Get Repair Shop Bench Build" : "Request Direct Installer Link"
    });
    if (trialSection && modalPrimary) {
      modalPrimary.onclick = () => {
        if (modal) modal.hidden = true;
      };
    }
  });
});

// Repair Shop 30-Day Free NFR Bench Trial form -> POST /v1/trial/bench-request
const trialForm = document.getElementById("bench-trial-form");
const trialNotice = document.getElementById("bench-trial-notice");
const trialNoticeText = document.getElementById("bench-trial-notice-text");
const trialSubmit = document.getElementById("bench-trial-submit");

if (trialForm && trialNotice && trialNoticeText && trialSubmit) {
  trialForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(trialForm);
    const payload = {
      shopName: String(formData.get("shopName") || "").trim(),
      contactEmail: String(formData.get("contactEmail") || "").trim(),
      websiteOrMapsUrl: String(formData.get("websiteOrMapsUrl") || "").trim(),
      monthlyMigrations: String(formData.get("monthlyMigrations") || "").trim()
    };

    const openPrefilledBenchMail = (autoLaunch) => {
      const subject = encodeURIComponent(`30-Day Repair Shop Bench Trial: ${payload.shopName}`);
      const body = encodeURIComponent(
        `Shop Name: ${payload.shopName}\nWork Email: ${payload.contactEmail}\nShop Website / Google Maps: ${payload.websiteOrMapsUrl}\nMonthly Migrations: ${payload.monthlyMigrations}`
      );
      const mailtoHref = `mailto:${cfg.salesEmail || "founder@afterglow.now"}?subject=${subject}&body=${body}`;
      trialNoticeText.innerHTML = "";
      const span = document.createElement("span");
      span.textContent = "Pre-filled Bench Trial email ready: ";
      const link = document.createElement("a");
      link.href = mailtoHref;
      link.textContent = `Send request to ${cfg.salesEmail || "founder@afterglow.now"}`;
      link.className = "inline-link";
      trialNoticeText.append(span, link);
      trialNotice.hidden = false;
      if (autoLaunch) {
        window.location.href = mailtoHref;
      }
    };

    const apiBase = String(cfg.accountApiBase || "").trim();
    if (!apiBase) {
      openPrefilledBenchMail(true);
      return;
    }

    trialSubmit.disabled = true;
    setButtonLabel(trialSubmit, "Submitting...");
    trialNotice.hidden = true;

    try {
      const res = await fetch(`${apiBase}/v1/trial/bench-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6500)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Please check your shop name, email, and website or Google Maps URL.");
      }
      trialNoticeText.textContent =
        "Application received (" +
        (data.requestId || "logged") +
        "). After quick shop verification, your 30-day Shop Pro Bench key will be sent to " +
        payload.contactEmail +
        ".";
      trialNotice.hidden = false;
      trialForm.reset();
    } catch (_err) {
      openPrefilledBenchMail(false);
    } finally {
      trialSubmit.disabled = false;
      setButtonLabel(trialSubmit, "Request 30-Day Bench Key");
    }
  });
}
