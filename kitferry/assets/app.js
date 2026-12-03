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

function refreshVisualThemes(theme) {
  syncRetinaImagesForTheme(theme);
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

// Keep the product screens in step with any theme change, including ones made by tests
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
      href: `mailto:${cfg.salesEmail || "support@afterglow.now"}?subject=${subject}`,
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
      href: trialSection ? "#bench-trial" : `mailto:${cfg.supportEmail || "support@afterglow.now"}?subject=${subject}`,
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
      const mailtoHref = `mailto:${cfg.salesEmail || "support@afterglow.now"}?subject=${subject}&body=${body}`;
      trialNoticeText.innerHTML = "";
      const span = document.createElement("span");
      span.textContent = "Pre-filled Bench Trial email ready: ";
      const link = document.createElement("a");
      link.href = mailtoHref;
      link.textContent = `Send request to ${cfg.salesEmail || "support@afterglow.now"}`;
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

// Transfer orbit: every few seconds one app leaves its ring and docks in the ferry, and the card names what moved.
const orbitStage = document.getElementById("orbit-stage");
if (orbitStage) {
  const apps = Array.from(orbitStage.querySelectorAll(".orbit-app"));
  const core = orbitStage.querySelector(".orbit-core");
  const card = {
    icon: orbitStage.querySelector("[data-transfer-icon]"),
    name: orbitStage.querySelector("[data-transfer-name]"),
    size: orbitStage.querySelector("[data-transfer-size]"),
    fill: orbitStage.querySelector("[data-transfer-fill]"),
    count: orbitStage.querySelector("[data-transfer-count]")
  };
  let step = 0;
  let timer = 0;
  let visible = true;

  const showOnCard = (app, moved) => {
    const img = app.querySelector("img");
    if (card.icon && img) {
      card.icon.src = img.getAttribute("src");
      card.icon.classList.toggle("app-ink", img.classList.contains("app-ink"));
    }
    if (card.name) card.name.textContent = app.dataset.name || "";
    if (card.size) card.size.textContent = app.dataset.size || "";
    if (card.count) card.count.textContent = String(moved);
    if (card.fill) card.fill.style.width = `${(moved / apps.length) * 100}%`;
  };

  const dock = () => {
    const app = apps[step % apps.length];
    const tile = app.querySelector(".orbit-tile");
    const moved = (step % apps.length) + 1;
    step += 1;
    if (!tile || !core) return;
    const stageBox = orbitStage.getBoundingClientRect();
    const scale = stageBox.width / orbitStage.offsetWidth || 1;
    const from = tile.getBoundingClientRect();
    const to = core.getBoundingClientRect();
    const x0 = (from.left - stageBox.left) / scale;
    const y0 = (from.top - stageBox.top) / scale;
    const x1 = (to.left + to.width / 2 - stageBox.left) / scale - from.width / scale / 2;
    const y1 = (to.top + to.height / 2 - stageBox.top) / scale - from.height / scale / 2;
    // Bend the path to one side so the app arcs in instead of sliding along a straight line.
    const mx = (x0 + x1) / 2 + (y1 - y0) * 0.22;
    const my = (y0 + y1) / 2 - (x1 - x0) * 0.22;

    const flyer = document.createElement("span");
    flyer.className = "orbit-flyer";
    flyer.style.width = `${from.width / scale}px`;
    flyer.style.height = `${from.height / scale}px`;
    flyer.append(tile.querySelector("img").cloneNode(true));
    orbitStage.append(flyer);
    tile.dataset.docking = "true";

    const anim = flyer.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 },
        { transform: `translate(${mx}px, ${my}px) scale(0.92)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.45)`, opacity: 0 }
      ],
      { duration: 900, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" }
    );
    anim.onfinish = () => {
      flyer.remove();
      core.dataset.pulse = "true";
      showOnCard(app, moved);
      window.setTimeout(() => { core.dataset.pulse = "false"; }, 260);
      window.setTimeout(() => { delete tile.dataset.docking; }, 1400);
    };
  };

  const schedule = () => {
    window.clearTimeout(timer);
    if (!visible || document.hidden || reducedMotionQuery.matches) return;
    timer = window.setTimeout(() => { dock(); schedule(); }, 2600);
  };

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      schedule();
    }, { threshold: 0.2 }).observe(orbitStage);
  }
  document.addEventListener("visibilitychange", schedule);
  schedule();
}
