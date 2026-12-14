if (
  typeof window !== "undefined" &&
  (window.location.hostname === "afterglow.now" ||
    window.location.hostname === "www.afterglow.now" ||
    window.location.hostname === "www.kitferry.app" ||
    window.location.hostname === "kitferry.founder-958.workers.dev")
) {
  const nextPath = window.location.pathname.replace(/^\/kitferry(?=\/|$)/, "") || "/";
  window.location.replace(`https://kitferry.app${nextPath}${window.location.search}${window.location.hash}`);
}

const cfg = window.KITFERRY_SITE_CONFIG || {};
const header = document.querySelector(".site-header");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");
// Re-enabling motion should not hide and replay a hero that is already on screen.
if (reducedMotionQuery.matches) document.documentElement.dataset.heroSeen = "";
reducedMotionQuery.addEventListener?.("change", () => { document.documentElement.dataset.heroSeen = ""; });

// Localized pages sit one folder down (data-site-root="../") and name their language in <html lang>.
const SITE_ROOT = document.documentElement.dataset.siteRoot || "./";
const PAGE_LANG = document.documentElement.lang || "en";
const LOCALE = (() => {
  try {
    return Intl.getCanonicalLocales(PAGE_LANG)[0] || "en";
  } catch {
    return "en";
  }
})();

// Run-time copy comes from assets/i18n/<lang>.js, loaded before
// this module. {name} takes vars.name; a key holding one/other forms picks its form by vars.count.
const STRINGS = window.KITFERRY_I18N && typeof window.KITFERRY_I18N === "object" ? window.KITFERRY_I18N : null;
if (!STRINGS) console.warn("KitFerry site: window.KITFERRY_I18N is missing; load assets/i18n/<lang>.js before app.js.");
const pluralRules = new Intl.PluralRules(LOCALE);
const missingStrings = new Set();

function copyAt(key) {
  return key.split(".").reduce((node, part) => (node && typeof node === "object" ? node[part] : undefined), STRINGS);
}

function t(key, vars = {}) {
  let value = copyAt(key);
  if (value && typeof value === "object" && "count" in vars) {
    value = value[pluralRules.select(Number(vars.count))] ?? value.other;
  }
  if (typeof value !== "string") {
    if (STRINGS && !missingStrings.has(key)) {
      missingStrings.add(key);
      console.warn(`KitFerry site: no "${key}" in window.KITFERRY_I18N.`);
    }
    return "";
  }
  return value.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined || vars[name] === null ? match : String(vars[name])));
}

// The Spanish edition is written for every Spanish-speaking market and prints dollars the Latin American way ($30.75).
const NUMBER_LOCALE = PAGE_LANG === "es" ? "es-419" : LOCALE;
const formatNumber = (value, digits = 0) =>
  new Intl.NumberFormat(NUMBER_LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
const formatPercent = (share, digits = 0) =>
  new Intl.NumberFormat(NUMBER_LOCALE, { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(share);

// English screens sit in assets/screens/; every other language keeps the same file names in assets/screens/<lang>/.
function screenSrc(base, theme) {
  const folder = PAGE_LANG === "en" ? "" : `${PAGE_LANG}/`;
  return `${SITE_ROOT}assets/screens/${folder}${base}-${theme}.webp`;
}

async function copyToClipboard(text) {
  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Cookieless, zero-PII first-party funnel telemetry (honors GPC/DNT, keeps UTM strictly in tab-scoped sessionStorage).
const SITE_LANGS = ["en", "zh-CN", "zh-TW", "ja", "ko", "de", "es"];
const SITE_UTM_KEY = "kitferry-site-utm";
const telemetryOptedOut = () =>
  Boolean(navigator.globalPrivacyControl) || navigator.doNotTrack === "1" || window.doNotTrack === "1";

function cleanTelemetryToken(raw, maxLen) {
  const s = String(raw || "").trim().slice(0, maxLen);
  return s && /^[A-Za-z0-9._:/ -]+$/.test(s) ? s : "";
}

function externalReferrerHost() {
  try {
    if (!document.referrer) return "";
    const host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (!host || !host.includes(".") || host === "kitferry.app" || host === "afterglow.now") return "";
    return host.slice(0, 120);
  } catch {
    return "";
  }
}

const SITE_ATTRIBUTION = (() => {
  const empty = { utmSource: "", utmMedium: "", utmCampaign: "", refHost: "" };
  let stored = empty;
  try {
    const raw = window.sessionStorage?.getItem(SITE_UTM_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        stored = {
          utmSource: cleanTelemetryToken(parsed.utmSource, 64).toLowerCase(),
          utmMedium: cleanTelemetryToken(parsed.utmMedium, 64).toLowerCase(),
          utmCampaign: cleanTelemetryToken(parsed.utmCampaign, 64),
          refHost: cleanTelemetryToken(parsed.refHost, 120).toLowerCase()
        };
      }
    }
  } catch {}

  let params;
  try {
    params = new URLSearchParams(window.location.search || "");
  } catch {
    params = null;
  }
  const urlSource = cleanTelemetryToken(params?.get("utm_source") || params?.get("ref"), 64).toLowerCase();
  const urlMedium = cleanTelemetryToken(params?.get("utm_medium"), 64).toLowerCase();
  const urlCampaign = cleanTelemetryToken(params?.get("utm_campaign"), 64);
  const currentRef = externalReferrerHost();

  const merged = {
    utmSource: urlSource || stored.utmSource,
    utmMedium: urlMedium || (urlSource ? "" : stored.utmMedium),
    utmCampaign: urlCampaign || (urlSource ? "" : stored.utmCampaign),
    refHost: currentRef || stored.refHost
  };
  if (merged.utmSource || merged.utmMedium || merged.utmCampaign || merged.refHost) {
    try {
      window.sessionStorage?.setItem(SITE_UTM_KEY, JSON.stringify(merged));
    } catch {}
  }
  return merged;
})();

function normalizedTelemetryPage() {
  const raw = String(window.location.pathname || "/")
    .toLowerCase()
    .replace(/^\/(?:zh-cn|zh-tw|ja|ko|de|es)(?=\/|$)/, "")
    .replace(/\/index\.html$/, "/")
    .replace(/\.html$/, "")
    .replace(/\/+$/, "");
  return raw ? (raw.startsWith("/") ? raw : `/${raw}`) : "/";
}

function trackSiteEvent(event, extra = {}) {
  if (telemetryOptedOut()) return;
  const analyticsCfg = cfg.analytics;
  if (analyticsCfg && analyticsCfg.enabled === false) return;
  const apiBase = String(cfg.accountApiBase || "").trim().replace(/\/+$/, "");
  if (!apiBase) return;

  const payload = {
    event,
    page: normalizedTelemetryPage(),
    locale: SITE_LANGS.includes(PAGE_LANG) ? PAGE_LANG : "en"
  };
  if (extra.plan) payload.plan = cleanTelemetryToken(extra.plan, 40).toLowerCase();
  if (extra.downloadKind) payload.downloadKind = extra.downloadKind;
  if (extra.target) payload.target = cleanTelemetryToken(extra.target, 48);
  if (SITE_ATTRIBUTION.utmSource) payload.utmSource = SITE_ATTRIBUTION.utmSource;
  if (SITE_ATTRIBUTION.utmMedium) payload.utmMedium = SITE_ATTRIBUTION.utmMedium;
  if (SITE_ATTRIBUTION.utmCampaign) payload.utmCampaign = SITE_ATTRIBUTION.utmCampaign;
  if (SITE_ATTRIBUTION.refHost) payload.refHost = SITE_ATTRIBUTION.refHost;

  const body = JSON.stringify(payload);
  const endpoint = `${apiBase}/v1/telemetry/event`;
  try {
    // Use text/plain simple request so sendBeacon/keepalive survives immediate outbound checkout/download navigations without CORS preflight.
    if (typeof navigator.sendBeacon === "function" && typeof Blob === "function") {
      const ok = navigator.sendBeacon(endpoint, new Blob([body], { type: "text/plain;charset=UTF-8" }));
      if (ok) return;
    }
    if (typeof fetch === "function") {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body,
        keepalive: true,
        mode: "cors",
        credentials: "omit"
      }).catch(() => {});
    }
  } catch {}
}

// Optional future cookieless PostHog hook (no-op unless posthogKey is configured in site-config.js).
let pageViewSent = false;
function sendPageViewOnce() {
  if (pageViewSent) return;
  pageViewSent = true;
  trackSiteEvent("page_view");
}
if (typeof window !== "undefined") {
  if (document.readyState === "complete" || document.readyState === "interactive") {
    sendPageViewOnce();
  } else {
    window.addEventListener("pageshow", (e) => {
      if (!e.persisted) sendPageViewOnce();
    }, { once: true });
  }
}

// Detect macOS once across the entire site, and only route generic download CTAs to macOS when a Mac build URL is published.
const onMac = (() => {
  const uad = navigator.userAgentData?.platform || "";
  if (uad) return /mac/i.test(uad);
  const platform = navigator.platform || navigator.userAgent || "";
  return /mac/i.test(platform) && !(navigator.maxTouchPoints > 1);
})();
const hasMacDownload = Boolean(
  cfg.downloads && typeof cfg.downloads.macUniversalUrl === "string" && cfg.downloads.macUniversalUrl.trim()
);
const useMacDownload = onMac && hasMacDownload;

function setButtonLabel(el, text) {
  if (!el) return;
  const inner = el.querySelector(".btn-label");
  if (inner) {
    inner.textContent = text;
  } else {
    el.textContent = text;
  }
}

if (useMacDownload) {
  document.querySelectorAll('[data-download-kind="windowsInstallerUrl"]').forEach((link) => {
    link.setAttribute("data-download-kind", "macUniversalUrl");
    if (link.hasAttribute("data-demo-download") && link.querySelector(".btn-label")) {
      setButtonLabel(link, t("downloadForMac"));
    }
  });
}

function getEffectiveTheme() {
  const explicit = document.documentElement.getAttribute("data-theme");
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// While the dark chapter runs under the bar, the bar wears that chapter's tokens.
const darkChapters = Array.from(document.querySelectorAll("main .section-dark"));

function syncScrollHeader() {
  if (!header) return;
  const barHeight = header.offsetHeight;
  const barMid = barHeight / 2;
  const overDark = darkChapters.some((section) => {
    const box = section.getBoundingClientRect();
    return box.top <= barMid && box.bottom > barHeight + 2;
  });
  header.setAttribute("data-scrolled", window.scrollY > 4 ? "true" : "false");
  header.toggleAttribute("data-over-dark", overDark);
}
window.addEventListener("scroll", syncScrollHeader, { passive: true });
window.addEventListener("resize", syncScrollHeader, { passive: true });
syncScrollHeader();

// Mobile navigation drawer
const menuToggleBtn = document.getElementById("mobile-menu-toggle");
const mobileNavPanel = document.getElementById("mobile-nav-panel");
const menuLabel = menuToggleBtn?.getAttribute("aria-label");

function setMobileMenuOpen(open) {
  if (!menuToggleBtn || !mobileNavPanel) return;
  mobileNavPanel.hidden = !open;
  if (open) mobileNavPanel.scrollTop = 0;
  menuToggleBtn.querySelector("path")?.setAttribute("d", open ? "M6 6L18 18M12 12L12 12M6 18L18 6" : "M4 7L20 7M4 12L20 12M4 17L20 17");
  menuToggleBtn.setAttribute("aria-label", open ? t("tour.close") : menuLabel);
  menuToggleBtn.setAttribute("aria-expanded", String(open));
}

if (menuToggleBtn && mobileNavPanel) {
  menuToggleBtn.addEventListener("click", () => {
    const isOpen = menuToggleBtn.getAttribute("aria-expanded") === "true";
    setMobileMenuOpen(!isOpen);
  });
  mobileNavPanel.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      if (link.hasAttribute("data-download-kind")) menuToggleBtn.focus({ preventScroll: true });
      setMobileMenuOpen(false);
    });
  });
  const dismissOutside = (event) => {
    if (mobileNavPanel.hidden || menuToggleBtn.contains(event.target) || mobileNavPanel.contains(event.target)) return;
    setMobileMenuOpen(false);
  };
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  window.matchMedia("(min-width: 1061px)").addEventListener?.("change", (event) => {
    if (event.matches) setMobileMenuOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !mobileNavPanel.hidden) {
      setMobileMenuOpen(false);
      menuToggleBtn.focus();
    }
  });
}

const legalNav = document.querySelector(".legal-nav-links");
const currentLegalPage = legalNav?.querySelector('[aria-current="page"]');
if (currentLegalPage) {
  const showCurrent = () => {
    const bar = legalNav.getBoundingClientRect();
    const item = currentLegalPage.getBoundingClientRect();
    legalNav.scrollLeft += item.left - bar.left - (bar.width - item.width) / 2;
  };
  showCurrent();
  document.fonts?.ready.then(showCurrent);
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(showCurrent);
    observer.observe(legalNav);
    legalNav.querySelectorAll("a").forEach(link => observer.observe(link));
  }
}

// Header Guides Dropdown Popover (works across index.html and all subpages)
document.querySelectorAll(".nav-dropdown").forEach((dropdown) => {
  const trigger = dropdown.querySelector(".nav-trigger");
  const popover = dropdown.querySelector(".nav-popover");
  if (!trigger || !popover) return;
  const items = Array.from(popover.querySelectorAll("a"));
  let closeTimer = 0;
  let hoverOpenedAt = 0;

  const setOpen = (open) => {
    window.clearTimeout(closeTimer);
    popover.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (!open) hoverOpenedAt = 0;
  };

  const scheduleClose = () => {
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => setOpen(false), 110);
  };

  trigger.addEventListener("click", () => {
    const isOpen = trigger.getAttribute("aria-expanded") === "true";
    if (isOpen && performance.now() - hoverOpenedAt < 500) {
      hoverOpenedAt = 0;
      return;
    }
    setOpen(!isOpen);
  });

  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      items[0]?.focus();
    } else if (e.key === "Escape" && !popover.hidden) {
      e.preventDefault();
      setOpen(false);
    }
  });

  // A hover-opened popover still closes on Escape when focus is elsewhere on the page.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || popover.hidden || dropdown.contains(document.activeElement)) return;
    setOpen(false);
  });

  popover.addEventListener("keydown", (e) => {
    const idx = items.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      trigger.focus();
    } else if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    }
  });

  dropdown.addEventListener("mouseenter", () => {
    if (finePointerQuery.matches) {
      if (popover.hidden) hoverOpenedAt = performance.now();
      setOpen(true);
    }
  });
  dropdown.addEventListener("mouseleave", () => {
    if (finePointerQuery.matches) scheduleClose();
  });

  dropdown.addEventListener("focusout", (e) => {
    if (!dropdown.contains(e.relatedTarget)) {
      setOpen(false);
    }
  });

  document.addEventListener("pointerdown", (e) => {
    if (!popover.hidden && !dropdown.contains(e.target)) {
      setOpen(false);
    }
  });

  items.forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });
});

// Languages. A choice made in the language menu or footer is remembered; a visitor whose browser (or earlier choice)
// asks for another edition is offered it once, in that edition's own language, and a dismissal is remembered too.
const LANG_CHOICE_KEY = "kitferry-site-lang";
const LANG_OFFER_KEY = "kitferry-site-lang-offer";

function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be off in private modes; the offer simply returns next visit.
  }
}

function siteLangFor(tag) {
  const lower = String(tag || "").toLowerCase();
  if (/^zh-(?:tw|hk|mo|hant)/.test(lower)) return "zh-TW";
  if (lower.startsWith("zh")) return "zh-CN";
  return SITE_LANGS.find((code) => code === lower.split("-")[0]) || null;
}

document.querySelectorAll("a[data-lang-link]").forEach((link) => {
  link.addEventListener("click", () => {
    const targetLang = link.getAttribute("data-lang-link") || "";
    writeStored(LANG_CHOICE_KEY, targetLang);
    if (targetLang && targetLang !== PAGE_LANG) {
      trackSiteEvent("language_switch", { target: targetLang });
    }
  });
});

(() => {
  const offers = window.KITFERRY_LANGUAGE_OFFERS;
  if (!offers || typeof offers !== "object") return;
  const chosen = readStored(LANG_CHOICE_KEY);
  const asked = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).map(siteLangFor);
  const wanted = SITE_LANGS.includes(chosen) ? chosen : asked.find(Boolean);
  const offer = wanted && offers[wanted];
  const target = wanted ? document.querySelector(`a[data-lang-link="${wanted}"]`) : null;
  if (!offer || !target || wanted === PAGE_LANG || readStored(LANG_OFFER_KEY) === `${PAGE_LANG}>${wanted}`) return;

  const bar = document.createElement("aside");
  bar.className = "lang-offer";
  bar.lang = wanted;
  bar.setAttribute("aria-label", offer.text);
  const icon = document.querySelector(".footer-langs-icon")?.cloneNode(true);
  if (icon) {
    icon.setAttribute("class", "lang-offer-icon");
    bar.append(icon);
  }
  const text = document.createElement("p");
  text.className = "lang-offer-text";
  text.textContent = offer.text;
  const action = document.createElement("a");
  action.className = "lang-offer-action";
  action.href = target.getAttribute("href") || "#";
  action.hreflang = wanted;
  action.textContent = offer.action;
  action.addEventListener("click", () => writeStored(LANG_CHOICE_KEY, wanted));
  const close = document.createElement("button");
  close.className = "lang-offer-close";
  close.type = "button";
  close.setAttribute("aria-label", offer.close);
  close.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", () => {
    writeStored(LANG_OFFER_KEY, `${PAGE_LANG}>${wanted}`);
    bar.dataset.shown = "false";
    window.setTimeout(() => bar.remove(), 260);
  });
  bar.append(text, action, close);
  if (header) header.after(bar);
  else document.body.prepend(bar);
  // Keep the offer on the opening screen, away from the player's controls and the forms.
  function syncOffer() {
    if (!bar.isConnected) {
      window.removeEventListener("scroll", syncOffer);
      return;
    }
    bar.dataset.shown = String(window.scrollY < window.innerHeight * 0.5 || bar.matches(":focus-within"));
    bar.inert = bar.dataset.shown !== "true";
  }
  if (window.matchMedia("(max-width: 899px)").matches) syncOffer();
  else bar.inert = true;
  window.setTimeout(syncOffer, 1400);
  window.addEventListener("scroll", syncOffer, { passive: true });
})();

// Reusable ARIA tablist keyboard navigation helper
function bindTablistKeyboard(tabs, onActivate) {
  tabs.forEach((tab, idx) => {
    tab.addEventListener("keydown", (e) => {
      let nextIdx = -1;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        const target = tabs[nextIdx];
        target.focus();
        onActivate(target);
      }
    });
  });
}

// Screen map for 2.5x Retina real desktop & handoff report captures (WebP)
const heroCopy = (key) => ({ title: t(`heroScreens.${key}.title`), alt: t(`heroScreens.${key}.alt`) });
const HERO_SCREENS = {
  selection: { base: "app-selection", ...heroCopy("selection") },
  drive: { base: "app-drive", ...heroCopy("drive") },
  lan: { base: "app-lan", ...heroCopy("lan") },
  cloud: { base: "app-cloud", ...heroCopy("cloud") },
  "report-handoff": { base: "report-handoff", ...heroCopy("report-handoff") }
};

function resolveHeroScreen(key) {
  if (key === "report") return HERO_SCREENS["report-handoff"];
  return HERO_SCREENS[key] || HERO_SCREENS.selection;
}

const heroShowcase = document.getElementById("hero-showcase");
const heroViewport = document.querySelector(".desktop-viewport");
const windowTitleEl =
  document.getElementById("hero-window-title") ||
  document.getElementById("window-title-label");
const captionEl =
  document.getElementById("hero-showcase-caption") ||
  document.getElementById("showcase-caption");
const screenTabs = Array.from(document.querySelectorAll("[data-screen-tab]"));
let switchSeq = 0;

function getHeroLayers() {
  if (!heroViewport) return { front: document.getElementById("hero-screen-img"), back: null };
  const front =
    heroViewport.querySelector(".desktop-screen-img.is-front") ||
    document.getElementById("hero-screen-img");
  const back = heroViewport.querySelector(".desktop-screen-img.is-back");
  return { front, back };
}

function syncRetinaImagesForTheme(theme) {
  const { front, back } = getHeroLayers();
  if (front) {
    const key = front.getAttribute("data-screen-current") || "selection";
    const info = resolveHeroScreen(key);
    const src = screenSrc(info.base, theme);
    front.src = src;
    if (back) back.src = src;
  }
  document.querySelectorAll("img[data-screen-base], img[data-screen-key]").forEach((img) => {
    const base = img.getAttribute("data-screen-base") || img.getAttribute("data-screen-key");
    if (base) {
      img.src = screenSrc(base, theme);
    }
  });
}

// Theme switcher (Light / Dark)
const savedTheme = readStored("kitferry-site-theme");
document.documentElement.dataset.theme = savedTheme === "light" || savedTheme === "dark" ? savedTheme : getEffectiveTheme();
syncRetinaImagesForTheme(getEffectiveTheme());

function toggleSiteTheme() {
  const next = getEffectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  writeStored("kitferry-site-theme", next);
  syncRetinaImagesForTheme(next);
}

const themeBtn = document.getElementById("theme-toggle");
if (themeBtn) {
  themeBtn.addEventListener("click", toggleSiteTheme);
}

const themeObserver = new MutationObserver(() => {
  syncRetinaImagesForTheme(getEffectiveTheme());
});
themeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"]
});

// Section 2: the two same-origin apps share one story clock at every viewport width.
const demoRoot = document.querySelector("[data-demo]");
let openDemoDownloadGate = null;
if (demoRoot) {
  const demoBox = demoRoot.querySelector(".demo-box");
  const demoStage = demoRoot.querySelector(".demo-stage");
  const timelapseBadge = demoRoot.querySelector("[data-demo-timelapse]");
  const tryPickingBtn = demoRoot.querySelector("[data-demo-try-picking]");
  const gate = document.getElementById("kf-conversion-overlay");
  const gateTitle = document.getElementById("demo-gate-title");
  const gateBody = document.getElementById("demo-gate-body");
  const railButtons = Array.from(demoRoot.querySelectorAll("[data-demo-step]"));
  const resumeAllBtn = demoRoot.querySelector("[data-demo-resume-all]");
  const origin = window.location.origin;
  const compactQuery = window.matchMedia("(max-width: 899px), (max-height: 520px)");
  const portraitQuery = window.matchMedia("(max-width: 519px), (max-width: 589px) and (min-height: 521px)");
  const playBtn = demoRoot.querySelector("[data-demo-play]");
  const replayBtn = demoRoot.querySelector("[data-demo-replay]");
  const devices = demoRoot.querySelector(".demo-devices");
  const deviceButtons = Array.from(devices.querySelectorAll("[data-device]"));

  // Five rail steps over the app's six: Choose spans selection through Send choice, Pair lands right on the 6-digit code.
  const RAIL = [
    { seek: "scan", still: "scan", alt: t("railStillsAlt.scan") },
    { seek: "choose", still: "choose", alt: t("railStillsAlt.choose") },
    { seek: "pair", still: "pair", alt: t("railStillsAlt.pair") },
    { seek: "transfer", still: "transfer", alt: t("railStillsAlt.transfer") },
    { seek: "done", still: "done", alt: t("railStillsAlt.done") }
  ];
  const RAIL_OF = { scan: 0, choose: 1, send: 1, pair: 2, transfer: 3, done: 4 };
  const stepTimes = { scan: 0, choose: 1200, send: 6800, pair: 9000, transfer: 13500, done: 28000 };
  let storyLength = 28000;

  const wins = Array.from(demoRoot.querySelectorAll("[data-demo-win]")).map((el) => ({
    role: el.getAttribute("data-demo-win"),
    el,
    view: el.querySelector("[data-demo-src]"),
    poster: el.querySelector(".demo-poster"),
    frame: null,
    ready: false,
    mode: "idle",
    step: "choose",
    timelapse: 1,
    seeking: false,
    seekTimer: 0
  }));
  const sender = wins.find((w) => w.role === "sender");
  const receiver = wins.find((w) => w.role === "receiver");
  const player = element("dialog", "demo-player");
  let expanded = false;
  // Install the player before creating either iframe. Entering the top layer then keeps both documents alive.
  player.setAttribute("aria-labelledby", "product-title");
  player.open = true;
  demoBox.before(player);
  player.append(demoBox, demoRoot.querySelector(".demo-foot"));
  // Both app documents stay in the stage. On wide displays the inactive PC doubles as the switch.
  const tourFoot = player.querySelector(".demo-foot");
  const focusBrand = element("div", "focus-brand");
  focusBrand.setAttribute("aria-hidden", "true");
  focusBrand.append(player.querySelector(".demo-bar-label img").cloneNode(), "KitFerry");
  const focusCopy = element("section", "focus-copy");
  const focusStep = element("span", "focus-step");
  const focusTitle = element("h3", "focus-title");
  const focusText = element("p", "focus-text");
  focusCopy.append(focusStep, focusTitle, focusText);
  tourFoot.prepend(focusBrand, focusCopy);
  deviceButtons.forEach(button => {
    if (button.dataset.device === "both") return;
    const label = button.dataset.device === "sender" ? t("focus.sender") : t("focus.receiver");
    button.append(element("span", "focus-switch", label));
  });
  function syncFocusCopy() {
    const active = railButtons[railIndex];
    if (!expanded || !active || focusCopy.dataset.step === active.dataset.demoStep) return;
    focusCopy.dataset.step = active.dataset.demoStep;
    const message = active.querySelector("span")?.cloneNode(true) ?? active.cloneNode(true);
    const title = message.querySelector("strong");
    focusStep.textContent = t("focus.step", { step: railIndex + 1, total: railButtons.length });
    focusTitle.textContent = (title?.textContent ?? active.title).trim();
    title?.remove();
    focusText.textContent = message.textContent.trim();
  }

  const DEFAULT_STORY_SELECTION = { count: 10, bytes: 5656022016, mode: "personal", size: "5.3 GB" };

  let mode = origin === "null" ? "stills" : "live";
  let started = false;
  let inView = false;
  let userPaused = reducedMotionQuery.matches;
  let readyTimer = 0;
  let pendingSeek = null;
  let gateWin = null;
  let gateTrigger = null;
  let focusPickerWhenReady = false;
  let railIndex = 1;
  let manualFocus = null;
  let lastPaintedP = "";
  let latestSelection = { ...DEFAULT_STORY_SELECTION };

  // The page keeps one story clock for both windows: it runs while the stage is on screen and a window plays.
  const clock = { base: 0, since: 0, running: false };
  let rafId = 0;
  const clockNow = () => Math.min(storyLength, clock.base + (clock.running ? performance.now() - clock.since : 0));
  const setClock = (t) => {
    clock.base = t;
    clock.since = performance.now();
  };
  const active = () => inView && !document.hidden;
  const anyVisitor = () => wins.some((w) => w.mode === "visitor");
  const anySeeking = () => wins.some((w) => w.seeking);
  // Sending finishes first. Both apps must have rendered their results before Replay is offered.
  const finishedStory = () => railIndex === RAIL_OF.done && wins.every(w => w.step === "done" && !w.seeking);
  const canPlay = () => mode === "live" && active() && !userPaused && !gateWin && !anyVisitor() && !anySeeking();

  function syncPeerSelection(selection) {
    if (!selection || typeof selection !== "object") return;
    latestSelection = selection;
    if (receiver?.ready) {
      post(receiver, { type: "peer-selection", selection: latestSelection });
    }
  }

  function resetSelectionToDefault() {
    latestSelection = { ...DEFAULT_STORY_SELECTION };
    if (receiver?.ready) {
      post(receiver, { type: "peer-selection", selection: null });
    }
  }

  function resetFrontForStep(index) {
    const preferred = index >= 2 ? receiver : sender;
    if (preferred) {
      wins.forEach((w) => w.el.toggleAttribute("data-front", w === preferred));
    }
  }

  function syncTimelapse() {
    if (!timelapseBadge) return;
    const factor = Math.max(1, ...wins.map((w) => w.timelapse || 1));
    const show = factor > 1 && clock.running;
    if (show) {
      timelapseBadge.textContent = t("timelapseBadge", { factor });
      timelapseBadge.hidden = false;
    } else {
      timelapseBadge.hidden = true;
    }
  }

  function syncLayout() {
    const compact = compactQuery.matches;
    const both = !compact && !expanded && (manualFocus === "both" || (!manualFocus && railIndex >= 2));
    const front = receiver.el.hasAttribute("data-front") ? receiver : sender;
    const moveFocus = wins.some((w) => w !== front && w.expand === document.activeElement);
    const nextLayout = both ? "handoff" : `focus-${front.role}`;
    if (demoStage.dataset.layout !== nextLayout) {
      demoStage.dataset.layout = nextLayout;
      if (gateWin) window.requestAnimationFrame(placeGate);
    }
    const selected = both ? "both" : front.role;
    devices.dataset.selected = selected;
    deviceButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.device === selected)));
    const interactive = !compact || anyVisitor();
    demoRoot.toggleAttribute("data-interactive", interactive);
    wins.forEach((w) => {
      const background = !both && w !== front;
      w.el.querySelector("[data-demo-raise]").disabled = !background || compact || expanded;
      if (w.frame) w.frame.inert = !interactive || background || !w.el.hasAttribute("data-live");
      if (w.expand) {
        w.expand.ariaLabel = t(expanded ? "tour.collapse" : "tour.enlarge");
        w.expand.title = w.expand.ariaLabel;
        w.expand.setAttribute("aria-expanded", String(expanded));
      }
    });
    if (moveFocus) front.expand?.focus({ preventScroll: true });
    syncFocusCopy();
    if (expanded && !compact && deviceButtons.includes(document.activeElement)) {
      deviceButtons.find(button => button.dataset.device !== "both" && button.dataset.device !== selected)
        ?.focus({ preventScroll: true });
    }
  }

  function paintRail() {
    const btn = railButtons[railIndex];
    if (!btn || mode !== "live" || !started) return;
    if (anyVisitor()) {
      if (lastPaintedP !== "1") {
        btn.style.setProperty("--p", "1");
        lastPaintedP = "1";
      }
      return;
    }
    const now = clockNow();
    const from = stepTimes[RAIL[railIndex].seek];
    const to = railIndex + 1 < RAIL.length ? stepTimes[RAIL[railIndex + 1].seek] : storyLength;
    const share = railIndex === RAIL_OF.done ? 1 : Math.max(0, Math.min(1, (now - from) / Math.max(1, to - from)));
    const formatted = share.toFixed(3);
    if (formatted !== lastPaintedP) {
      btn.style.setProperty("--p", formatted);
      lastPaintedP = formatted;
    }
    if (now >= storyLength) {
      setClock(storyLength);
      clock.running = false;
      syncTools();
      syncTimelapse();
    }
  }

  function tick() {
    rafId = 0;
    paintRail();
    if (clock.running) rafId = window.requestAnimationFrame(tick);
  }

  function syncPlayback() {
    const playing = canPlay() && !finishedStory();
    if (started && mode === "live" && !anySeeking() && !anyVisitor()) {
      wins.forEach((w) => post(w, { type: playing ? "start" : "pause" }));
    }
    syncClock();
    syncTimelapse();
    syncTools();
  }

  function syncClock() {
    const run = started && canPlay() && clockNow() < storyLength;
    if (run !== clock.running) {
      setClock(clockNow());
      clock.running = run;
    }
    if (run && !rafId) rafId = window.requestAnimationFrame(tick);
    if (!run && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function setRail(index) {
    const changeSide = (railIndex >= 2) !== (index >= 2);
    if (changeSide && !manualFocus && !anyVisitor()) resetFrontForStep(index);
    railIndex = index;
    lastPaintedP = "";
    railButtons.forEach((btn, i) => {
      if (i === index) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
      btn.toggleAttribute("data-past", i < index);
      if (i !== index) btn.style.removeProperty("--p");
    });
    if (mode === "live" && started) paintRail();
    syncLayout();
    syncTools();
  }

  function syncTools() {
    const finished = finishedStory();
    const watching = mode === "live" && !anyVisitor();
    const playing = watching && !userPaused && !gateWin && !finished;
    playBtn.toggleAttribute("data-playing", playing);
    playBtn.ariaLabel = mode === "stills" ? t("orbitPlay") : !watching ? resumeAllBtn.textContent
      : finished ? replayBtn.ariaLabel : t(playing ? "orbitPause" : "orbitPlay");
    playBtn.title = playBtn.ariaLabel;
    resumeAllBtn.hidden = !anyVisitor();
    tryPickingBtn.hidden = !watching || (!compactQuery.matches && !finished);
    player.toggleAttribute("data-focus-action", !resumeAllBtn.hidden || (!tryPickingBtn.hidden && RAIL[railIndex].seek === "choose"));
  }

  function post(win, message) {
    if (!win.ready || !win.frame?.contentWindow) return;
    win.frame.contentWindow.postMessage({ kf: "demo", ...message }, origin);
  }

  function setPosterForStep(win, stepName) {
    const base = `demo-${win.role}-${stepName}${portraitQuery.matches ? "-mobile" : ""}`;
    if (win.poster.dataset.screenBase !== base) {
      win.poster.dataset.screenBase = base;
      win.poster.src = screenSrc(base, getEffectiveTheme());
    }
    win.poster.alt = win.role === "sender" ? RAIL[railIndex].alt
      : `${t("demoFrameTitles.receiver")} · ${railButtons[railIndex].textContent.trim()}`;
  }

  function detachFrames() {
    wins.forEach((win) => {
      win.frame?.closest(".demo-canvas")?.remove();
      win.frame = null;
      win.ready = false;
    });
  }

  function usePosters(keepLoading = false) {
    window.clearTimeout(readyTimer);
    closeGate(false, false, false);
    playBtn.removeAttribute("aria-busy");
    demoRoot.dataset.mode = mode = "stills";
    demoRoot.toggleAttribute("data-retry", origin !== "null");
    started = false;
    if (!keepLoading) {
      pendingSeek = null;
      detachFrames();
    }
    wins.forEach((win) => {
      window.clearTimeout(win.seekTimer);
      win.mode = "idle";
      win.timelapse = 1;
      win.seeking = false;
      win.el.removeAttribute("data-live");
      setPosterForStep(win, RAIL[railIndex].still);
    });
    setRail(railIndex);
    syncPlayback();
  }

  function returnToLive() {
    demoRoot.removeAttribute("data-retry");
    demoRoot.dataset.mode = mode = "live";
    pendingSeek ??= { index: railIndex, opts: {} };
    syncTools();
  }

  // A seek remounts the app. Keep both old frames covered until the slower PC has reached its target.
  function setWindowSeeking(win, on) {
    window.clearTimeout(win.seekTimer);
    win.seeking = on;
    if (on) {
      win.el.removeAttribute("data-live");
      win.frame.inert = true;
      win.seekTimer = window.setTimeout(usePosters, 15000);
    }
    syncClock();
  }

  function revealWindows() {
    if (anySeeking() || !wins.every((w) => w.ready)) return;
    if (pendingSeek) {
      const { index, opts } = pendingSeek;
      pendingSeek = null;
      performSeek(index, opts);
      return;
    }
    wins.forEach((w) => {
      w.poster.alt = "";
      w.el.setAttribute("data-live", "");
    });
    syncLayout();
    syncPlayback();
    if (focusPickerWhenReady) {
      if (document.activeElement === document.body || document.activeElement === tryPickingBtn) {
        sender.frame.focus({ preventScroll: true });
      }
      focusPickerWhenReady = false;
    }
  }

  function loadFrames() {
    if (mode !== "live" || sender.frame) return;
    // On a slow connection the two modules may still be downloading when the controls fall back to stills.
    playBtn.setAttribute("aria-busy", "true");
    readyTimer = window.setTimeout(() => usePosters(true), 15000);
    wins.forEach((win) => {
      const frame = document.createElement("iframe");
      frame.className = "demo-frame";
      frame.title = t(win.role === "sender" ? "demoFrameTitles.sender" : "demoFrameTitles.receiver");
      frame.width = "960";
      frame.height = "624";
      frame.inert = true;
      frame.src = `${win.view.getAttribute("data-demo-src")}&theme=${getEffectiveTheme()}`;
      frame.addEventListener("load", () => {
        // Let an input or an app dialog consume Escape first, before the app's window-level Back command.
        const doc = frame.contentDocument;
        doc?.addEventListener("keydown", (event) => {
          if (!expanded || event.key !== "Escape" || event.defaultPrevented || doc.querySelector("dialog[open], [aria-modal=true]")) return;
          event.preventDefault();
          event.stopPropagation();
          if (gateWin) closeGate(false, true);
          else toggleExpansion();
        });
      });
      frame.addEventListener("focus", () => {
        if (demoStage.dataset.layout === "handoff") {
          wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
        } else if (!win.el.hasAttribute("data-front")) {
          raise(win, true);
        }
      });
      win.frame = frame;
      const canvas = element("div", "demo-canvas");
      canvas.append(frame);
      win.view.append(canvas);
    });
  }

  function raise(win, byUser = false) {
    if (byUser && compactQuery.matches) revealStage();
    if (byUser) manualFocus = win.role;
    if (!win.el.hasAttribute("data-front")) {
      wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
      if (gateWin && gateWin !== win) closeGate(false, false);
    }
    syncLayout();
    if (anyVisitor() && !win.seeking) post(win, { type: "sync-step" });
  }

  function leader() {
    return anyVisitor() ? wins.find((w) => w.el.hasAttribute("data-front")) || sender : sender;
  }

  function onViewChange() {
    if (mode !== "live" || !wins.every((w) => w.ready)) return;
    if (!started && active()) {
      started = true;
      wins.forEach((w) => { w.mode = "autoplay"; });
      setClock(stepTimes.choose);
      setRail(1);
    }
    syncPlayback();
  }

  function keepWatching() {
    if (!anyVisitor()) return;
    userPaused = false;
    manualFocus = null;
    resetSelectionToDefault();
    const time = Math.round(clockNow());
    const target = RAIL.findLastIndex(({ seek }) => stepTimes[seek] <= time);
    wins.forEach((w) => {
      w.mode = "autoplay";
      setWindowSeeking(w, true);
      post(w, { type: "resume", t: time, play: false });
    });
    resetFrontForStep(target);
    setRail(target);
    syncTools();
    syncTimelapse();
  }

  function seekTo(index, opts = {}) {
    closeGate(false, false, false);
    manualFocus = null;
    resetFrontForStep(index);
    setClock(stepTimes[RAIL[index].seek]);
    setRail(index);
    wins.forEach((w) => setPosterForStep(w, RAIL[index].still));
    if (mode !== "live" || !wins.every((w) => w.ready) || anySeeking()) {
      pendingSeek = { index, opts };
      loadFrames();
      return;
    }
    performSeek(index, opts);
  }

  // Device selection can change while the other PC loads. Only the seek belongs in the queue.
  function performSeek(index, opts) {
    focusPickerWhenReady = Boolean(opts.focusPicker);
    started = true;
    if (!opts.visitor) resetSelectionToDefault();
    wins.forEach((w) => {
      w.mode = opts.visitor ? "visitor" : "autoplay";
      w.timelapse = 1;
      setWindowSeeking(w, true);
    });
    // Even when in view, start together only after both seeking:false replies.
    const shouldPlay = canPlay();
    const step = RAIL[index].seek;
    wins.forEach((w) => post(w, { type: "seek", step, play: shouldPlay }));
    syncLayout();
    syncTools();
    syncTimelapse();
  }

  function replay() {
    userPaused = false;
    seekTo(0);
  }

  function revealStage() {
    if (expanded) return;
    const { top, bottom } = demoBox.getBoundingClientRect();
    const limit = (header?.getBoundingClientRect().bottom || 0) + 12;
    if (top < limit - 10 || (compactQuery.matches && bottom > innerHeight && top > limit + 1)) {
      window.scrollBy({ top: top - limit, behavior: reducedMotionQuery.matches ? "instant" : "smooth" });
    }
  }

  // The gate speaks for the app, with the visitor's own selection on this example PC.
  const unbreak = (text) => String(text || "").replace(/ /g, "\u00a0");
  function readyLine(selection) {
    const count = Number(selection?.count) || 0;
    if (!count) return "";
    const isShareable = selection?.mode === "studio_template";
    const details = [selection?.size ? unbreak(selection.size) : "", isShareable ? t("demoReadyLine.shareableTag") : ""]
      .filter(Boolean)
      .join(" \u00b7 ");
    const meta = details ? t("demoReadyLine.meta", { details }) : "";
    return t("demoReadyLine", { count, meta });
  }

  // Intents the app sends, to their copy under demoGate in the strings file; anything else gets demoGate.default.
  const GATE_COPY = {
    startPairing: "startPairing",
    exportBackup: "exportBackup",
    receiveFromPC: "receiveFromPC",
    chooseDrive: "chooseDrive",
    unlockBitLockerDrive: "chooseDrive",
    chooseBackup: "chooseBackup",
    addCustomFolder: "addCustomFolder",
    rescan: "rescan",
    viewReport: "viewReport",
    saveReportPdf: "viewReport",
    closeSourceApps: "closeSourceApps",
    rollbackItem: "rollbackItem"
  };

  function gateCopy(intent, selection) {
    const key = Object.hasOwn(GATE_COPY, intent) ? GATE_COPY[intent] : "default";
    const ready = readyLine(key === "receiveFromPC" ? latestSelection : selection || latestSelection);
    return {
      title: t(`demoGate.${key}.title`),
      body: t(`demoGate.${key}.body`, { ready }).trim()
    };
  }

  function resetGateDownloadButton() {
    const dl = gate?.querySelector("[data-demo-download]");
    if (!dl) return;
    dl.setAttribute("href", "#download");
    dl.setAttribute("data-download-kind", useMacDownload ? "macUniversalUrl" : "windowsInstallerUrl");
    dl.removeAttribute("data-demo-mailto-ready");
    setButtonLabel(dl, t(useMacDownload ? "downloadForMac" : "downloadForWindows"));
  }

  let gateTrackRaf = 0;
  function followGateDuringTransition(durationMs = 460) {
    window.cancelAnimationFrame(gateTrackRaf);
    const start = performance.now();
    const step = () => {
      gateTrackRaf = 0;
      if (!gateWin || gate.hidden) return;
      placeGate();
      if (performance.now() - start < durationMs) {
        gateTrackRaf = window.requestAnimationFrame(step);
      }
    };
    gateTrackRaf = window.requestAnimationFrame(step);
  }

  function placeGate() {
    if (!gateWin || !demoBox) return;
    const box = demoBox.getBoundingClientRect();
    const view = gateWin.view.getBoundingClientRect();
    const width = Math.min(500, view.width - 16, box.width - 16);
    const nextWidth = `${Math.round(width)}px`;
    if (gate.style.width !== nextWidth) gate.style.width = nextWidth;
    const alignRight = gateWin === receiver && gate.getAttribute("data-intent") === "receiveFromPC";
    const viewLeft = view.left - box.left;
    const viewRight = view.right - box.left;
    const maxRightInset = Math.max(8, view.width - width - 8);
    const rightInset = Math.min(maxRightInset, Math.max(10, Math.round(view.width * 0.06)));
    const rawLeft = alignRight
      ? viewRight - width - rightInset
      : viewLeft + (view.width - width) / 2;
    const minLeft = Math.max(8, viewLeft + 8);
    const maxLeft = Math.min(box.width - width - 8, viewRight - width - 8);
    const clampedLeft = maxLeft >= minLeft
      ? Math.max(minLeft, Math.min(maxLeft, rawLeft))
      : Math.max(8, Math.min(box.width - width - 8, rawLeft));
    // Anchor at fixed left: 0; bottom: 0 and move on the compositor only so partial scroll never shifts layout.
    const bottomPad = window.innerHeight <= 760 || window.innerWidth <= 1120 ? 0 : 6;
    const x = Math.round(clampedLeft);
    const y = -Math.max(0, Math.round(box.bottom - (view.bottom - bottomPad)));
    gate.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function broadcastGateState(open) {
    wins.forEach((w) => post(w, { type: "gate-state", open }));
  }

  function openGate(win, intent, selection, directDownload = null) {
    if (!gate || mode !== "live") return;
    if (directDownload) {
      if (gateTitle) gateTitle.textContent = directDownload.title;
      if (gateBody) gateBody.textContent = directDownload.body;
      const dl = gate.querySelector("[data-demo-download]");
      if (dl) {
        dl.setAttribute("href", directDownload.href);
        dl.setAttribute("data-demo-mailto-ready", "true");
        setButtonLabel(dl, directDownload.ctaLabel);
      }
    } else {
      const copy = gateCopy(intent, selection);
      if (gateTitle) gateTitle.textContent = copy.title;
      if (gateBody) gateBody.textContent = copy.body;
      resetGateDownloadButton();
    }
    const prevLayout = demoStage?.dataset.layout;
    // In handoff, the sender sits behind the receiver: raise it to 1:1 focus-sender so its gate stays inside its own frame.
    if (prevLayout !== "handoff" || win === sender) {
      raise(win, true);
    }
    gateTrigger = directDownload ? win.el.querySelector(".demo-get") : win.frame;
    gateWin = win;
    syncPlayback();
    gate.setAttribute("data-intent", String(intent || "other"));
    gate.hidden = false;
    broadcastGateState(true);
    placeGate();
    if (demoStage?.dataset.layout !== prevLayout) {
      followGateDuringTransition();
    }
    gate.focus({ preventScroll: true });
    const g = gate.getBoundingClientRect();
    if (g.bottom > window.innerHeight - 12 || g.top < 72) {
      gate.scrollIntoView({ block: "nearest", behavior: reducedMotionQuery.matches ? "auto" : "smooth" });
    }
    window.requestAnimationFrame(() => {
      if (gateWin && !gate.hidden) gate.focus({ preventScroll: true });
    });
  }

  openDemoDownloadGate = (winEl, directDownload) => {
    const targetWin = wins.find((w) => w.el === winEl) || leader() || sender;
    if (!targetWin || mode !== "live") return false;
    openGate(targetWin, "download", latestSelection, directDownload);
    return true;
  };

  // Esc closes the gate while keeping visitor ticks/filter/mode intact; "Keep watching" resumes both windows.
  function closeGate(resume = false, returnFocus = true, resumeGateAutoplay = true) {
    if (!gateWin) return;
    window.cancelAnimationFrame(gateTrackRaf);
    gateTrackRaf = 0;
    const trigger = gateTrigger;
    gateTrigger = null;
    gateWin = null;
    gate.hidden = true;
    broadcastGateState(false);
    if (resume && anyVisitor()) {
      keepWatching();
    } else if (resumeGateAutoplay) {
      if (resume) userPaused = false;
      syncPlayback();
    }
    if (returnFocus) {
      const target = !resume && trigger && !trigger.inert && trigger.getClientRects().length ? trigger : playBtn;
      target.focus({ preventScroll: true });
    }
  }

  window.addEventListener("message", (event) => {
    if (event.origin !== origin) return;
    const win = wins.find((w) => w.frame && event.source === w.frame.contentWindow);
    const data = event.data;
    if (!win || !data || typeof data !== "object" || data.kf !== "demo" || data.role !== win.role) return;
    if (data.type === "unavailable") {
      usePosters();
    } else if (data.type === "ready") {
      win.ready = true;
      if (data.steps && typeof data.steps === "object") {
        Object.keys(stepTimes).forEach((key) => {
          if (Number.isFinite(data.steps[key])) stepTimes[key] = data.steps[key];
        });
      }
      if (Number.isFinite(data.duration)) storyLength = data.duration;
      post(win, { type: "theme", theme: getEffectiveTheme() });
      if (gateWin) post(win, { type: "gate-state", open: true });
      if (wins.every((w) => w.ready)) {
        window.clearTimeout(readyTimer);
        playBtn.removeAttribute("aria-busy");
        if (mode === "stills") returnToLive();
        if (started && !anyVisitor()) {
          post(win, { type: "resume", t: Math.round(clockNow()), play: false });
        } else {
          revealWindows();
          onViewChange();
        }
      }
    } else if (data.type === "seeking" && win.ready) {
      setWindowSeeking(win, Boolean(data.on));
      if (!data.on) revealWindows();
    } else if (data.type === "selection" && data.selection && typeof data.selection === "object") {
      syncPeerSelection(data.selection);
    } else if (data.type === "stream-sync" && typeof data.action === "string") {
      wins.forEach((w) => {
        if (w !== win) {
          post(w, {
            type: "stream-sync",
            action: data.action,
            ...(typeof data.maxBytesPerSec === "number" ? { maxBytesPerSec: data.maxBytesPerSec } : {})
          });
        }
      });
    } else if (data.type === "close-gate") {
      closeGate(false, true);
    } else if (data.type === "step" && data.step in RAIL_OF) {
      win.step = data.step;
      if (typeof data.timelapse === "number") {
        win.timelapse = data.timelapse;
        syncTimelapse();
      }
      if (!win.ready || anySeeking()) return;
      const nextRail = RAIL_OF[data.step];
      if (data.step === "done" && !anyVisitor()) {
        if (!wins.every(w => w.step === "done")) return;
        setClock(storyLength);
        setRail(nextRail);
      } else if (win === leader()) setRail(nextRail);
    } else if (data.type === "active") {
      if (demoStage?.dataset.layout === "handoff") {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
        if (win === sender && win.step && RAIL_OF[win.step] < 2) {
          setRail(RAIL_OF[win.step]);
        } else {
          post(win, { type: "sync-step" });
        }
      } else if (!win.el.hasAttribute("data-front")) {
        raise(win, true);
      }
    } else if (data.type === "timelapse") {
      win.timelapse = Number(data.timelapse) || 1;
      syncTimelapse();
    } else if (data.type === "user") {
      // Pause only the OTHER non-visitor window so the active window never gets frozen mid-transition.
      win.mode = "visitor";
      win.timelapse = 1;
      wins.forEach((w) => {
        if (w !== win && w.mode !== "visitor") {
          w.mode = "visitor";
          w.timelapse = 1;
          post(w, { type: "pause" });
        }
      });
      if (demoStage?.dataset.layout !== "handoff") {
        raise(win, true);
      } else {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
        post(win, { type: "sync-step" });
      }
      syncClock();
      syncTools();
      syncTimelapse();
    } else if (data.type === "gate") {
      if (data.role === "sender" && data.selection) syncPeerSelection(data.selection);
      openGate(win, data.intent, data.selection);
    }
  });

  let inlineTop = 0;
  function restorePlayerPosition() {
    if (expanded) return;
    const box = demoBox.getBoundingClientRect();
    const minTop = (header?.offsetHeight || 0) + 10;
    const top = Math.max(minTop, Math.min(inlineTop, window.innerHeight - box.height - 8));
    if (Math.abs(box.top - top) > 1) window.scrollBy({ top: box.top - top, behavior: "instant" });
  }

  function toggleExpansion() {
    const previous = demoBox.getBoundingClientRect();
    if (!expanded) {
      inlineTop = demoBox.getBoundingClientRect().top;
      demoRoot.style.minHeight = `${demoRoot.offsetHeight}px`;
    }
    player.close();
    expanded = !expanded;
    if (expanded) {
      player.showModal();
    } else {
      player.open = true;
      demoRoot.style.removeProperty("min-height");
    }
    syncLayout();
    placeGate();
    wins.find(w => w.el.hasAttribute("data-front")).expand.focus({ preventScroll: true });
    if (!expanded) {
      restorePlayerPosition();
      window.requestAnimationFrame(restorePlayerPosition);
    }
    if (demoBox.animate && !reducedMotionQuery.matches) {
      const bounds = demoBox.getBoundingClientRect();
      const from = Math.max(.84, Math.min(1.08, previous.width / bounds.width));
      const offset = (previous.top + previous.height / 2 - bounds.top - bounds.height / 2) * .23;
      demoBox.animate([
        { transform: `translateY(${offset}px) scale(${from})`, opacity: .65 },
        { transform: "none", opacity: 1 }
      ], { duration: expanded ? 300 : 220, easing: "cubic-bezier(.22,1,.36,1)" });
    }
  }
  player.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (gateWin) closeGate(false, true);
    else if (expanded) toggleExpansion();
  });

  wins.forEach((win) => {
    if (typeof player.showModal === "function") {
      win.expand = element("button", "screen-open demo-expand");
      win.expand.type = "button";
      win.expand.dataset.demoExpand = "";
      win.expand.addEventListener("click", toggleExpansion);
      win.el.querySelector(".demo-bar").append(win.expand);
    }
    win.el.addEventListener("transitionend", (e) => {
      if (e.target === win.el && e.propertyName === "transform" && gateWin) placeGate();
    });
    win.el.querySelector("[data-demo-raise]")?.addEventListener("click", () => {
      raise(win, true);
      if (win.frame && !win.frame.inert) win.frame.focus({ preventScroll: true });
    });
    win.el.querySelector(".demo-bar")?.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      raise(win, true);
    });
  });

  gate?.querySelector("[data-demo-keep-watching]")?.addEventListener("click", () => closeGate(true, true));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !gateWin) return;
    if (modal?.open) return;
    e.preventDefault();
    closeGate(false, true);
  });

  resumeAllBtn?.addEventListener("click", (event) => {
    if (event.detail === 0) playBtn.focus({ preventScroll: true });
    if (gateWin) closeGate(true, false);
    else keepWatching();
  });
  tryPickingBtn?.addEventListener("click", (event) => {
    seekTo(1, { visitor: true, focusPicker: event.detail === 0 });
    revealStage();
  });
  replayBtn.title = replayBtn.ariaLabel;
  replayBtn.addEventListener("click", () => {
    replay();
    revealStage();
  });

  // The same localized step text names the compact icons and forms the visible caption.
  const symbols = [
    "M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4M4 12h16",
    "M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M8 11l4 4L21 5",
    "M10 13.5a4.5 4.5 0 0 1 0-6.5l3-3a4.6 4.6 0 0 1 6.5 6.5l-1.6 1.6M14 10.5a4.5 4.5 0 0 1 0 6.5l-3 3a4.6 4.6 0 0 1-6.5-6.5l1.6-1.6",
    "M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4",
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-13 0 3 3 5-6"
  ];
  railButtons.forEach((btn, i) => {
    const text = document.createElement("span");
    text.append(...btn.childNodes);
    const detail = text.cloneNode(true);
    detail.className = "demo-detail";
    detail.setAttribute("aria-hidden", "true");
    btn.after(detail);
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(icon.namespaceURI, "path");
    path.setAttribute("d", symbols[i]);
    icon.append(path);
    btn.append(icon, text);
    btn.title = text.querySelector("strong").textContent.trim();
    let demoTracked = false;
    btn.addEventListener("click", () => {
      seekTo(i);
      revealStage();
      if (!demoTracked) {
        demoTracked = true;
        trackSiteEvent("demo_interact", { target: RAIL[i]?.seek || `step_${i}` });
      }
    });
    btn.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const j = (i + d + railButtons.length) % railButtons.length;
      railButtons[j].focus({ preventScroll: true });
      seekTo(j);
      revealStage();
    });
  });

  new MutationObserver(() => {
    const theme = getEffectiveTheme();
    wins.forEach((w) => post(w, { type: "theme", theme }));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // The frame owns input only after an explicit takeover on touch screens. Until then the
  // browser can scroll vertically or pinch to zoom anywhere over either device.
  let drag = null;
  function endSwipe(e) {
    if (!drag || drag.id !== e.pointerId) return;
    // Moving implicit touch capture from the view to the stage releases the child first.
    if (e.type === "lostpointercapture" && e.target !== demoStage) return;
    const { start, time, dx, front } = drag;
    drag = null;
    delete demoStage.dataset.dragging;
    wins.forEach((w) => w.el.style.removeProperty("transform"));
    if (e.type !== "pointerup" || !dx) return;
    const distance = Math.abs(e.clientX - start);
    const fast = distance / Math.max(1, e.timeStamp - time) > 0.45;
    if (distance < (fast ? 22 : 48)) return;
    if (front === sender && dx < 0) raise(receiver, true);
    else if (front === receiver && dx > 0) raise(sender, true);
  }

  demoStage.addEventListener("pointerdown", (e) => {
    if (drag || !compactQuery.matches || !e.isPrimary || e.button !== 0 || e.target.closest("a")) return;
    drag = { id: e.pointerId, start: e.clientX, top: e.clientY, time: e.timeStamp, dx: 0,
      front: sender.el.hasAttribute("data-front") ? sender : receiver };
  });
  demoStage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.pointerType === "mouse" && !e.buttons) return endSwipe(e);
    const dx = e.clientX - drag.start;
    if (!drag.dx) {
      if (Math.abs(dx) < 7) return;
      if (Math.abs(e.clientY - drag.top) > Math.abs(dx)) {
        drag = null;
        return;
      }
      demoStage.setPointerCapture(e.pointerId);
      demoStage.dataset.dragging = "";
    }
    drag.dx = dx;
    if (reducedMotionQuery.matches) return;
    const forward = drag.front === sender ? dx < 0 : dx > 0;
    const pull = Math.tanh(dx / 175);
    if (expanded) {
      drag.front.el.style.transform = 'translate3d(' + pull * (forward ? 16 : 5) + '%, 0, 0)';
      return;
    }
    const depth = forward ? Math.abs(pull) : 0;
    const back = drag.front === sender ? receiver : sender;
    drag.front.el.style.transform = `translate3d(${pull * (forward ? 32 : 9)}%, 36px, 0) scale(${1 - depth * 0.04})`;
    back.el.style.transform = `translate3d(0, ${depth * 16}px, 0) scale(${0.94 + depth * 0.05})`;
  });
  demoStage.addEventListener("lostpointercapture", endSwipe);
  window.addEventListener("pointerup", endSwipe);
  window.addEventListener("pointercancel", endSwipe);
  window.addEventListener("blur", () => {
    if (drag) endSwipe({ pointerId: drag.id, type: "blur" });
  });

  deviceButtons.forEach((button) => {
    const select = () => {
      const device = button.dataset.device;
      if (!compactQuery.matches) revealStage();
      if (device === "both") {
        if (gateWin) closeGate(false, false);
        manualFocus = "both";
        syncLayout();
      } else {
        raise(device === "sender" ? sender : receiver, true);
      }
    };
    button.addEventListener("click", select);
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      const options = deviceButtons.filter((btn) => (!compactQuery.matches && !expanded) || btn.dataset.device !== "both");
      const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
      const target = options[(options.indexOf(button) + delta + options.length) % options.length];
      event.preventDefault();
      target.focus({ preventScroll: true });
      target.click();
    });
  });

  playBtn.addEventListener("click", () => {
    if (gateWin) return closeGate(true, false);
    if (mode === "stills" && origin !== "null") {
      detachFrames();
      userPaused = false;
      returnToLive();
      loadFrames();
      return;
    }
    if (anyVisitor()) return keepWatching();
    if (finishedStory()) return replay();
    userPaused = !userPaused;
    syncPlayback();
  });

  // Phones can't install it, so the callout hands over a link to open on the PC.
  const copyBtn = demoRoot.querySelector("[data-demo-copy]");
  const copyStatus = demoRoot.querySelector("[data-demo-copy-status]");
  if (copyBtn) {
    let copyTimer = 0;
    copyBtn.addEventListener("click", async () => {
      const page = document.querySelector('link[rel="canonical"]')?.href || window.location.href.split("#")[0];
      const url = `${page}#download`;
      const copied = await copyToClipboard(url);
      setButtonLabel(copyBtn, copied ? t("demoCopyLink.copiedBtn") : url);
      if (copyStatus) copyStatus.textContent = copied ? t("demoCopyLink.copiedStatus") : "";
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        setButtonLabel(copyBtn, t("demoCopyLink.copy"));
        if (copyStatus) copyStatus.textContent = "";
      }, copied ? 2400 : 8000);
    });
  }

  demoRoot.dataset.mode = mode;
  function updatePosters() {
    wins.forEach((w) => {
      setPosterForStep(w, RAIL[railIndex].still);
      if (w.el.hasAttribute("data-live")) w.poster.alt = "";
    });
  }
  updatePosters();
  portraitQuery.addEventListener?.("change", updatePosters);
  syncLayout();
  syncTools();
  if (mode === "stills") usePosters();

  if ("IntersectionObserver" in window && demoBox) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadFrames();
      },
      { rootMargin: "420px 0px" }
    ).observe(demoBox);
    new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        const enoughVisible = entry.intersectionRatio >= 0.25 || entry.intersectionRect.height >= 240;
        if (enoughVisible && !inView) {
          inView = true;
          onViewChange();
        } else if (!entry.isIntersecting && inView) {
          inView = false;
          onViewChange();
        }
      },
      { threshold: [0, 0.25, 0.5] }
    ).observe(demoBox);
  } else {
    inView = true;
    loadFrames();
  }
  document.addEventListener("visibilitychange", onViewChange);
  if (typeof ResizeObserver === "function" && demoBox) new ResizeObserver(placeGate).observe(demoBox);
  compactQuery.addEventListener?.("change", () => {
    if (drag) endSwipe({ pointerId: drag.id, type: "pointercancel" });
    syncLayout();
    syncTools();
    placeGate();
  });
  reducedMotionQuery.addEventListener?.("change", () => {
    if (reducedMotionQuery.matches) {
      userPaused = true;
      syncPlayback();
    }
  });
}

// The transfer and the receipt both use the app's binary units.
function formatBytes(bytes) {
  for (const [size, unit] of [[2 ** 30, "GB"], [2 ** 20, "MB"], [1024, "KB"]]) {
    if (bytes >= size) return `${Number((bytes / size).toFixed(1))}\u00a0${unit}`;
  }
  return `${bytes}\u00a0B`;
}

// Section 4: #features. Each row carries its own bytes from site/assets/example-pc.json (the one dataset every part of the
// site shows). Unticking a row takes both of its numbers out of both totals; the times come from the same bytes.
const sieveLedger = document.getElementById("sieve-ledger");
if (sieveLedger) {
  const rows = Array.from(sieveLedger.querySelectorAll(".ledger-row"));
  const each = (selector) => Array.from(sieveLedger.querySelectorAll(selector));
  const moveTotals = each("[data-ledger-move-total]");
  const stayTotals = each("[data-ledger-stay-total]");
  const allTotal = sieveLedger.querySelector("[data-ledger-all-total]");
  const stayShare = sieveLedger.querySelector("[data-ledger-stay-share]");
  const countEl = sieveLedger.querySelector("[data-ledger-count]");
  const fullTime = sieveLedger.querySelector("[data-ledger-full-time]");
  const kfTime = sieveLedger.querySelector("[data-ledger-kf-time]");
  const kfBar = sieveLedger.querySelector("[data-ledger-kf-bar]");
  const balance = element("div", "route-balance");
  const measure = element("div", "route-measure");
  measure.setAttribute("aria-hidden", "true");
  measure.append(element("span", "route-share"));
  balance.append(measure, sieveLedger.querySelector(".ledger-time"));
  sieveLedger.querySelector(".sieve-stat").append(balance);
  const resetBtn = document.getElementById("ledger-reset");
  const totalRow = sieveLedger.querySelector(".ledger-total-row");
  let bytesPerSecond = 115343360;

  // Whatever the language's template, a number never wraps away from the unit after it.
  const formatSeconds = (seconds) => {
    const s = Math.round(seconds);
    const rest = s % 60;
    const text = s < 60
      ? t("ledger.seconds", { s })
      : rest
        ? t("ledger.minSec", { m: Math.floor(s / 60), s: rest })
        : t("ledger.minOnly", { m: s / 60 });
    return text.replace(/(\d) /g, "$1\u00a0");
  };
  const setText = (el, text) => {
    if (el && el.textContent !== text) el.textContent = text;
  };

  // Each split bar is drawn against the largest row, so a small app reads small.
  function paintBars() {
    const largest = Math.max(1, ...rows.map((row) => Number(row.dataset.moveBytes) + Number(row.dataset.stayBytes)));
    const share = (bytes) => (bytes > 0 ? `${Math.max(0.4, (bytes / largest) * 100).toFixed(2)}%` : "0%");
    rows.forEach((row) => {
      const move = row.querySelector(".ledger-split-move");
      const stay = row.querySelector(".ledger-split-stay");
      if (move) move.style.width = share(Number(row.dataset.moveBytes));
      if (stay) stay.style.width = share(Number(row.dataset.stayBytes));
    });
  }

  function syncLedger() {
    let move = 0;
    let stay = 0;
    let ticked = 0;
    rows.forEach((row) => {
      const on = Boolean(row.querySelector(".ledger-checkbox")?.checked);
      row.toggleAttribute("data-off", !on);
      if (!on) return;
      ticked += 1;
      move += Number(row.dataset.moveBytes) || 0;
      stay += Number(row.dataset.stayBytes) || 0;
    });
    const total = move + stay;
    moveTotals.forEach((el) => setText(el, formatBytes(move)));
    stayTotals.forEach((el) => setText(el, formatBytes(stay)));
    setText(allTotal, formatBytes(total));
    setText(stayShare, formatPercent(total ? stay / total : 0));
    measure.style.setProperty("--part", total ? move / total : 0);
    measure.toggleAttribute("data-empty", !total);
    setText(countEl, String(ticked));
    setText(fullTime, formatSeconds(total / bytesPerSecond));
    setText(kfTime, formatSeconds(move / bytesPerSecond));
    if (kfBar) kfBar.style.width = `${total ? ((move / total) * 100).toFixed(2) : 0}%`;
    if (resetBtn) resetBtn.hidden = ticked === rows.length;
  }

  rows.forEach((row) => {
    row.querySelector(".ledger-checkbox")?.addEventListener("change", syncLedger);
    const more = row.querySelector(".ledger-more");
    const detail = row.querySelector(".ledger-detail");
    let detailAnim = null;
    let detailTextAnims = [];
    let detailToken = 0;
    function revealDetail() {
      if (detail.hidden || more.getAttribute("aria-expanded") !== "true") return;
      const top = (header?.getBoundingClientRect().bottom || 0) + 8;
      const button = more.getBoundingClientRect();
      if (button.bottom < top || button.top >= innerHeight) return;
      const bottom = Math.min(innerHeight, totalRow?.getBoundingClientRect().top ?? innerHeight);
      const obscured = detail.getBoundingClientRect().bottom - bottom;
      const distance = Math.min(obscured + 8, button.top - top);
      if (obscured > 0 && distance > 0) {
        window.scrollBy({ top: distance, behavior: reducedMotionQuery.matches ? "instant" : "smooth" });
      }
    }

    more?.addEventListener("click", () => {
      const open = more.getAttribute("aria-expanded") !== "true";
      more.setAttribute("aria-expanded", String(open));
      row.toggleAttribute("data-open", open);
      if (!detail) return;

      const animateDetail =
        document.documentElement.classList.contains("kf-motion") &&
        !reducedMotionQuery.matches &&
        typeof detail.animate === "function";

      if (!animateDetail) {
        detailAnim?.cancel();
        detailTextAnims.forEach((a) => a.cancel());
        detailAnim = null;
        detailTextAnims = [];
        detail.style.overflow = "";
        detail.hidden = !open;
        if (open) revealDetail();
        return;
      }

      const token = ++detailToken;
      const children = Array.from(detail.children);
      const startHeight = detail.hidden ? 0 : detail.getBoundingClientRect().height;
      const startPad = detail.hidden ? "0px" : getComputedStyle(detail).paddingBottom;
      const startOpacity = detail.hidden
        ? 0
        : Number.parseFloat(getComputedStyle(children[0] || detail).opacity) || 0;

      detailAnim?.cancel();
      detailTextAnims.forEach((a) => a.cancel());
      detailTextAnims = [];

      if (open) {
        detail.hidden = false;
        detail.style.overflow = "hidden";
        const endPad = getComputedStyle(detail).paddingBottom;
        const endHeight = detail.scrollHeight;
        detailAnim = detail.animate(
          [
            { height: `${startHeight}px`, paddingBottom: startPad },
            { height: `${endHeight}px`, paddingBottom: endPad }
          ],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
        detailTextAnims = children.map((child) =>
          child.animate(
            [
              { opacity: startOpacity, transform: "translateY(-4px)" },
              { opacity: 1, transform: "none" }
            ],
            { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" }
          )
        );
        detailAnim.onfinish = () => {
          if (detailToken !== token) return;
          detail.style.overflow = "";
          detailTextAnims.forEach((a) => a.cancel());
          detailTextAnims = [];
          detailAnim = null;
          revealDetail();
        };
      } else {
        detail.style.overflow = "hidden";
        detailTextAnims = children.map((child) =>
          child.animate(
            [
              { opacity: startOpacity, transform: "none" },
              { opacity: 0, transform: "translateY(-3px)" }
            ],
            { duration: 110, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" }
          )
        );
        detailAnim = detail.animate(
          [
            { height: `${startHeight}px`, paddingBottom: startPad },
            { height: "0px", paddingBottom: "0px" }
          ],
          { duration: 170, easing: "cubic-bezier(0.2, 0, 0, 1)" }
        );
        detailAnim.onfinish = () => {
          if (detailToken !== token) return;
          detail.hidden = true;
          detail.style.overflow = "";
          detailTextAnims.forEach((a) => a.cancel());
          detailTextAnims = [];
          detailAnim = null;
        };
      }
    });
  });
  resetBtn?.addEventListener("click", () => {
    rows.forEach((row) => {
      const box = row.querySelector(".ledger-checkbox");
      if (box) box.checked = true;
    });
    syncLedger();
  });

  // The HTML already carries the dataset's numbers for no-JS readers; the JSON keeps them in step if it is rebuilt.
  async function readExample() {
    const figure = document.getElementById("after-figure");
    const section = figure?.closest(".after-layout");
    const choices = section?.querySelector(".after-list");
    if (figure) {
      choices.inert = true;
      const loading = element("p", "example-loading", t("finish.loading"));
      loading.setAttribute("role", "status");
      figure.replaceChildren(loading);
    }
    try {
      const res = await fetch(`${SITE_ROOT}assets/example-pc.json`);
      if (!sieveLedger.isConnected) return;
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!sieveLedger.isConnected) return;
      if (!Array.isArray(data?.items) || !data.items.length) throw new Error("Missing example data");
      if (Number(data.network?.bytesPerSecond) > 0) bytesPerSecond = Number(data.network.bytesPerSecond);
      rows.forEach((row) => {
        const item = data.items.find((it) => it.id === row.dataset.item);
        if (!item) return;
        row.dataset.moveBytes = String(item.moveBytes);
        row.dataset.stayBytes = String(item.leftOutBytes);
        setText(row.querySelector("[data-ledger-row-move]"), String(item.moveSize).replace(/ /g, "\u00a0"));
        setText(row.querySelector("[data-ledger-row-stay]"), item.leftOutBytes > 0 ? String(item.leftOutSize).replace(/ /g, "\u00a0") : t("ledger.nothing"));
      });
      paintBars();
      syncLedger();
      if (figure) {
        // Keep a deep link below the example aligned while the live scene replaces its illustration.
        const anchor = document.getElementById(location.hash.slice(1));
        const before = anchor?.getBoundingClientRect().top;
        mountReceipt(data, rows);
        if (!figure.hasAttribute("data-receipt")) throw new Error("Missing example items");
        choices.inert = false;
        if (anchor && Math.abs(before - header.getBoundingClientRect().bottom) < 3) {
          window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: "instant" });
        }
      }
    } catch {
      if (!figure?.isConnected) return;
      const retry = element("button", "finish-action", t("finish.retry"));
      retry.type = "button";
      retry.addEventListener("click", readExample, { once: true });
      const error = element("p", "example-error", t("finish.unavailable"));
      error.setAttribute("role", "alert");
      figure.replaceChildren(error, retry);
    }
  }
  readExample();

  paintBars();
  syncLedger();
}

// Section 6: #adapters. "All your apps are on the list." Clicking a card or typing any app name shows how it installs and what moves.
const appWall = document.getElementById("app-wall");
if (appWall) {
  const orbit = document.getElementById("orbit-stage");
  const motion = (parent, target, className) => {
    const button = element("button", "motion-control " + className);
    button.type = "button";
    const update = () => {
      const paused = target.hasAttribute("data-at-rest");
      button.ariaLabel = button.title = t(paused ? "orbitPlay" : "orbitPause");
      button.hidden = reducedMotionQuery.matches;
    };
    button.addEventListener("click", () => {
      target.toggleAttribute("data-at-rest");
      target.kfOrbit?.sync();
      update();
    });
    update();
    reducedMotionQuery.addEventListener?.("change", update);
    parent.append(button);
  };
  if (orbit?.kfOrbit) motion(orbit.querySelector(".orbit-card-head") || orbit, orbit, "orbit-control");
  // Clone each marquee-group once for a seamless 50% loop while keeping screen-reader & tab trees clean
  appWall.querySelectorAll(".marquee-track").forEach((track) => {
    const group = track.querySelector(".marquee-group");
    if (!group) return;
    const clone = group.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("button").forEach((b) => {
      b.tabIndex = -1;
      delete b.dataset.active;
    });
    track.append(clone);
  });

  const allCards = Array.from(appWall.querySelectorAll(".marquee-app-card"));
  const primaryCards = Array.from(appWall.querySelectorAll('.marquee-group:not([aria-hidden="true"]) .marquee-app-card'));
  const filterInput = document.getElementById("module-filter");
  if (filterInput) {
    const full = filterInput.placeholder;
    const compact = window.matchMedia("(max-width: 500px)");
    const syncHint = () => { filterInput.placeholder = compact.matches ? t("compactAppSearch") : full; };
    syncHint();
    compact.addEventListener("change", syncHint);
  }
  const lookupDesk = document.getElementById("lookup-desk") || document.querySelector(".lookup-desk");
  const lookupBar = lookupDesk?.querySelector(".lookup-bar") || null;
  const inspector = document.getElementById("module-inspector");
  const iconBox = document.getElementById("inspector-icon-box");

  function revealLookupDesk(scrollIfClipped = false) {
    if (lookupBar) lookupBar.setAttribute("data-revealed", "");
    if (inspector) inspector.setAttribute("data-revealed", "");
    if (!scrollIfClipped || !lookupDesk) return;
    const rect = lookupDesk.getBoundingClientRect();
    const topBound = (header?.offsetHeight || 58) + 12;
    const bottomBound = window.innerHeight - 12;
    if ((rect.top < topBound || rect.bottom > bottomBound) && typeof lookupDesk.scrollIntoView === "function") {
      lookupDesk.scrollIntoView({
        block: "nearest",
        behavior: reducedMotionQuery.matches ? "auto" : "smooth"
      });
    }
  }
  const nameEl = document.getElementById("inspector-name");
  const stateTextEl = document.getElementById("inspector-state-text");
  const installEl = document.getElementById("inspector-install");
  const movesLabel = document.getElementById("inspector-moves-label");
  const movesEl = document.getElementById("inspector-moves");
  const noteEl = document.getElementById("inspector-note");
  const skipsCol = document.getElementById("inspector-skips-col");
  const skipsEl = document.getElementById("inspector-skips");

  const STATUS = {
    auto: t("adapters.status.auto"),
    autoWhenMatched: t("adapters.status.autoWhenMatched"),
    manual: t("adapters.status.manual"),
    files: t("adapters.status.files"),
    catalog: t("adapters.status.catalog"),
    scan: t("adapters.status.scan")
  };

  // Additional apps recognized by the lookup search beyond the cards on the wall.
  const moreRules = copyAt("adapters.moreRules");
  if (STRINGS && !Array.isArray(moreRules)) console.warn('KitFerry site: no "adapters.moreRules" in window.KITFERRY_I18N.');
  const MORE_RULES = Array.isArray(moreRules) ? moreRules.filter((rule) => rule && typeof rule.name === "string") : [];
  const MORE_RULE_ALIASES = {
    "7-Zip": ["7zip"],
    Everything: ["voidtools"],
    "Logitech G HUB": ["G HUB", "GHUB", "Logitech"],
    AutoHotkey: ["AHK"],
    "Zen Browser": ["Zen"],
    Dia: ["Dia Browser"],
    Affinity: ["Affinity Photo", "Affinity Designer", "Affinity Publisher"],
    "Waves Central": ["Waves"],
    "iLok License Manager": ["iLok", "PACE"],
    Codex: ["OpenAI Codex"],
    "Microsoft Sticky Notes": ["Sticky Notes"],
    "WhatsApp Desktop": ["WhatsApp"],
    "WezTerm, Alacritty & Hyper": ["WezTerm", "Alacritty", "Hyper"],
    "AdsPower, DICloak & Dolphin": ["Dolphin Anty", "antidetect"],
    "LocalLow app data": ["LocalLow", "Unity"]
  };

  // Other names visitors type for the apps on the wall, keyed by each card's first icon file: localized pages translate
  // a card's name but never its icon. Each list starts with the card's English name.
  const ALIASES = {
    quickbooks: ["QuickBooks Desktop", "QuickBooks", "Intuit", "QuickBooks Pro", "QuickBooks Premier"],
    outlook: ["Classic Outlook", "Outlook"],
    word: ["Microsoft 365", "Office", "Word", "Excel", "PowerPoint", "Microsoft Word", "Microsoft Excel"],
    acrobat: ["Adobe Acrobat Pro", "Acrobat"],
    "drake-tax": ["Drake Tax & Lacerte"],
    sage: ["Sage 50 Accounting", "Peachtree"],
    discord: ["Discord"],
    slack: ["Slack"],
    zoom: ["Zoom Workplace", "Zoom"],
    "1password-v2": ["1Password"],
    "bitwarden-app": ["Bitwarden"],
    vlcmediaplayer: ["VLC media player", "VLC"],
    keepassxc: ["KeePassXC", "KeePass"],
    claude: ["Claude Desktop", "Claude"],
    "user-folders": ["Desktop & Work Folders", "Documents", "Downloads", "Pictures"],
    chrome: ["Google Chrome", "Chrome"],
    "microsoft-edge": ["Microsoft Edge", "Edge"],
    firefox: ["Mozilla Firefox", "Firefox"],
    brave: ["Brave Browser", "Brave"],
    vivaldi: ["Vivaldi, Arc & Opera"],
    photoshop: ["Photoshop & Lightroom", "Photoshop", "Lightroom", "Lightroom Classic"],
    "adobe-premiere": ["Adobe Premiere Pro", "Premiere"],
    "davinci-resolve-app": ["DaVinci Resolve", "Resolve"],
    "obs-app": ["OBS Studio", "OBS"],
    blender: ["Blender"],
    "after-effects": ["After Effects", "Adobe After Effects", "AE"],
    ableton: ["Ableton & FL Studio", "Ableton Live", "FL Studio", "FL"],
    gimp: ["GIMP"],
    elgato: ["Stream Deck & Wave", "Elgato", "Wave Link"],
    notion: ["Notion"],
    obsidian: ["Obsidian"],
    thunderbird: ["Thunderbird", "Mozilla Thunderbird"],
    figma: ["Figma & Pro Fonts", "Fonts"],
    "visual-studio-code": ["Visual Studio Code", "VS Code", "VSCode"],
    cursor: ["Cursor"],
    windsurf: ["Windsurf"],
    jetbrains: ["JetBrains IDEs", "IntelliJ", "PyCharm", "WebStorm", "Rider", "GoLand", "CLion", "PhpStorm", "DataGrip"],
    git: ["Git & OpenSSH", "SSH"],
    "windows-terminal": ["Terminal & WSL", "Windows Terminal"],
    docker: ["Docker Desktop", "Docker"],
    postman: ["Postman & Bruno"],
    filezilla: ["FileZilla & PuTTY", "FileZilla", "PuTTY", "SSH", "FTP"],
    telegram: ["Telegram Desktop", "Telegram"],
    wechat: ["WeChat Desktop", "WeChat", "Weixin", "微信"],
    steam: ["Steam & Saves", "Saved Games"],
    tailscale: ["Tailscale & VPNs", "WireGuard", "VPN"],
    autocad: ["AutoCAD", "Autodesk AutoCAD"],
    "wifi-network": ["Wi-Fi & Network Drives", "WiFi", "Network drives", "Mapped drives"]
  };

  const iconOf = (card) =>
    (card.querySelector(".app-icons img")?.getAttribute("src") || "").split("/").pop().replace(/\.[a-z0-9]+$/i, "");
  const norm = (text) => String(text || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, "");
  const namesOf = (names) => names.flatMap((name) => [name, ...name.split(/\s*[,&\u3001\uff0c]\s*/)]).map(norm).filter(Boolean);

  const entries = [
    ...primaryCards.map((card) => {
      const name = card.getAttribute("data-app-name") || "";
      const label = card.querySelector(".marquee-app-text strong")?.textContent.trim() || name;
      return {
        name,
        label,
        keys: namesOf([name, label, ...(ALIASES[iconOf(card)] || [])]),
        rule: card.getAttribute("data-rule") || "scan",
        status: card.getAttribute("data-status") || "",
        moves: card.getAttribute("data-moves") || "",
        skips: card.getAttribute("data-skips") || "",
        note: card.getAttribute("data-note") || "",
        card
      };
    }),
    ...MORE_RULES.map(({ name, rule = "scan", moves = "", skips = "", customStatus = "" }) => ({
      name, keys: namesOf([name, ...(MORE_RULE_ALIASES[name] || [])]), rule, status: customStatus || STATUS[rule], moves, skips, note: "", card: null
    }))
  ];

  const GENERIC_ICON =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M8 9h8M8 12.5h8M8 16h5"/></svg>';

  function paintIcon(card) {
    if (!iconBox) return;
    iconBox.replaceChildren();
    const icons = card ? Array.from(card.querySelectorAll(".app-icons img")) : [];
    if (!icons.length) {
      iconBox.innerHTML = GENERIC_ICON;
      return;
    }
    const stack = card.querySelector(".app-icons").cloneNode(true);
    stack.removeAttribute("aria-hidden");
    iconBox.append(stack);
  }

  // A status reads "state · how the app gets installed". The state takes the glyph; the rest is its own quiet line.
  const sentence = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : "");
  let shownKey = "";

  function show(entry, typedName) {
    allCards.forEach((c) => {
      if (entry.card && c.getAttribute("data-app-name") === entry.name) c.dataset.active = "true";
      else delete c.dataset.active;
    });
    paintIcon(entry.card);
    const isCatalog = entry.rule === "catalog";
    const listed = entry.rule !== "scan" && !isCatalog;
    const name = typedName || entry.label || entry.name;
    const [state, ...rest] = (entry.status || STATUS[entry.rule] || STATUS.scan).split(" · ");
    if (inspector) {
      inspector.dataset.rule = entry.rule;
      inspector.dataset.state = listed || entry.rule === "mixed" ? "ready" : "scan";
    }
    if (nameEl) nameEl.textContent = name;
    if (stateTextEl) stateTextEl.textContent = state;
    if (installEl) {
      installEl.textContent = sentence(rest.join(" · "));
      installEl.hidden = rest.length === 0;
    }
    if (movesLabel) movesLabel.textContent = t(listed ? "adapters.movesLabel.listed" : "adapters.movesLabel.unlisted");
    if (movesEl) {
      movesEl.textContent = listed
        ? entry.moves
        : isCatalog
          ? entry.moves || t("adapters.catalogFallback", { name })
          : t("adapters.scanFallback", { name });
    }
    if (noteEl) {
      noteEl.textContent = listed ? entry.note : "";
      noteEl.hidden = !(listed && entry.note);
    }
    if (skipsEl) skipsEl.textContent = entry.skips;
    if (skipsCol) skipsCol.hidden = !(listed && entry.skips);

    // The data columns settle in when the app changes while the right CTA stays steady.
    const key = `${entry.rule}|${entry.name}`;
    if (inspector && key !== shownKey && shownKey && !reducedMotionQuery.matches && typeof inspector.animate === "function") {
      const delays = [0, 32, 56];
      Array.from(inspector.children)
        .filter((el) => !el.hidden && !el.classList.contains("inspector-cta-col"))
        .forEach((part, i) => {
          part.getAnimations().forEach((a) => a.cancel());
          part.animate(
            [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
            { duration: 180, delay: delays[i] ?? 56, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }
          );
        });
    }
    shownKey = key;
  }

  // Whole names first, then a typed word or the start of a name, then a longer known name inside what was typed.
  // Two Han, kana or Hangul characters already name an app; Latin needs three before a prefix counts.
  function find(typed) {
    const q = norm(typed);
    if (!q) return null;
    const words = String(typed).split(/\s+/).map(norm).filter(Boolean);
    const prefixMin = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(q) ? 2 : 3;
    let best = null;
    let bestScore = 0;
    for (const entry of entries) {
      for (const key of entry.keys) {
        let score = 0;
        if (key === q) score = 3;
        else if (words.includes(key) || (q.length >= prefixMin && key.startsWith(q))) score = 2;
        else if (key.length >= 5 && q.includes(key)) score = 1;
        if (score > bestScore) {
          best = entry;
          bestScore = score;
        }
      }
      if (bestScore === 3) break;
    }
    return best;
  }

  function lookUp(raw) {
    const clean = String(raw || "").trim().replace(/\s+/g, " ").slice(0, 56);
    if (!clean) {
      show(entries.find((e) => e.card?.dataset.active === "true") || entries[0]);
      return;
    }
    const entry = find(clean);
    if (entry) show(entry);
    else show({ name: clean, rule: "scan", status: STATUS.scan, moves: "", skips: "", note: "", card: null }, clean);
  }

  allCards.forEach((card) => {
    card.addEventListener("click", () => {
      if (filterInput) filterInput.value = "";
      const entry = entries.find((e) => e.card && e.name === card.getAttribute("data-app-name"));
      if (entry) show(entry);
      revealLookupDesk(true);
    });
  });

  // Same-track physical time dilation: hovering a card eases its row smoothly down to 0.18x so every tile
  // keeps its 10px spacing without clipping, then eases smoothly back to 1.0x when the pointer leaves the row.
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const trackTweens = new Map();
  let heldCard = null;

  function getTrackAnimation(track) {
    if (!track || typeof track.getAnimations !== "function") return null;
    const anims = track.getAnimations();
    return (
      anims.find((a) => a.animationName === "kf-marquee-left" || a.animationName === "kf-marquee-right") ||
      anims[0] ||
      null
    );
  }

  function tweenTrackRate(track, targetRate, durationMs) {
    const anim = getTrackAnimation(track);
    if (!anim) return;
    const existing = trackTweens.get(track);
    if (existing?.raf) window.cancelAnimationFrame(existing.raf);
    const fromRate = Number.isFinite(anim.playbackRate) ? anim.playbackRate : 1;
    if (durationMs <= 0 || Math.abs(fromRate - targetRate) < 0.002) {
      anim.playbackRate = targetRate;
      trackTweens.delete(track);
      return;
    }
    const start = performance.now();
    const state = { raf: 0, targetRate };
    const step = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      anim.playbackRate = fromRate + (targetRate - fromRate) * eased;
      if (t < 1) {
        state.raf = window.requestAnimationFrame(step);
      } else {
        anim.playbackRate = targetRate;
        trackTweens.delete(track);
      }
    };
    state.raf = window.requestAnimationFrame(step);
    trackTweens.set(track, state);
  }

  function clearHeldCard(scope = null) {
    if (!heldCard) return;
    if (scope && !scope.contains(heldCard)) return;
    delete heldCard.dataset.held;
    heldCard = null;
  }

  allCards.forEach((card) => {
    card.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || reducedMotionQuery.matches || !finePointer.matches) return;
      if (heldCard && heldCard !== card) delete heldCard.dataset.held;
      heldCard = card;
      card.dataset.held = "true";
      const track = card.closest(".marquee-track");
      if (track) tweenTrackRate(track, 0.18, 220);
    });
    card.addEventListener("pointerleave", () => {
      if (heldCard === card) {
        delete card.dataset.held;
        heldCard = null;
      }
    });
  });

  appWall.querySelectorAll(".marquee-viewport").forEach((viewport) => {
    viewport.addEventListener("focusin", (event) => {
      const card = event.target.closest(".marquee-app-card:focus-visible");
      if (!card) return;
      const bounds = viewport.getBoundingClientRect();
      const item = card.getBoundingClientRect();
      if (item.left < bounds.left || item.right > bounds.right) {
        viewport.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2;
      }
    });
    viewport.addEventListener("focusout", (event) => {
      if (!reducedMotionQuery.matches && !viewport.contains(event.relatedTarget)) viewport.scrollLeft = 0;
    });
    reducedMotionQuery.addEventListener?.("change", () => {
      if (!reducedMotionQuery.matches && !viewport.contains(document.activeElement)) viewport.scrollLeft = 0;
    });
    viewport.addEventListener("pointerleave", () => {
      clearHeldCard(viewport);
      const track = viewport.querySelector(".marquee-track");
      if (track) tweenTrackRate(track, 1, 320);
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    clearHeldCard();
    appWall.querySelectorAll(".marquee-track").forEach((track) => tweenTrackRate(track, 1, 0));
  });

  document.querySelectorAll("[data-lookup-sample]").forEach((sample) => {
    sample.addEventListener("click", () => {
      const text = sample.getAttribute("data-lookup-sample") || "";
      if (filterInput) filterInput.value = text;
      lookUp(text);
      revealLookupDesk(true);
      trackSiteEvent("adapter_lookup", { target: inspector?.dataset.rule || "sample" });
    });
  });

  if (filterInput) {
    filterInput.addEventListener("focus", () => revealLookupDesk(true));
    filterInput.addEventListener("input", () => {
      lookUp(filterInput.value);
      revealLookupDesk(true);
    });
    filterInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && filterInput.value) {
        e.preventDefault();
        filterInput.value = "";
        lookUp("");
        revealLookupDesk(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
        return;
      }
      const section = document.getElementById("adapters");
      if (!section) return;
      const rect = section.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight * 1.15) {
        e.preventDefault();
        filterInput.focus();
      }
    });
  }
}

// Product captures in the guides open at their full aspect ratio.
function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

function openScreen(image, trigger) {
  if (!image) return;
  const dialog = element("dialog", "screen-viewer");
  if (!dialog.showModal) {
    window.open(image.src, "_blank", "noopener");
    return;
  }
  dialog.setAttribute("closedby", "any");
  dialog.setAttribute("aria-label", t("tour.view"));
  const tools = element("div", "viewer-tools");
  const close = element("button", "viewer-close");
  close.ariaLabel = t("tour.close");
  close.autofocus = true;
  const viewport = element("div", "viewer-scroll");
  viewport.tabIndex = 0;
  const full = new Image();
  full.alt = image.alt;
  full.addEventListener("error", () => {
    full.hidden = true;
    viewport.append(element("p", "viewer-alt", full.alt));
  });
  full.draggable = false;
  const toggleZoom = (event) => {
    if (!full.naturalWidth) return;
    const box = full.getBoundingClientRect();
    const tapped = event.currentTarget === full;
    const x = tapped && box.width ? (event.clientX - box.left) / box.width : 0.5;
    const y = tapped && box.height ? (event.clientY - box.top) / box.height : 0.5;
    const readable = Math.max(full.naturalWidth / 2, Math.min(full.naturalWidth, box.width * 1.75));
    full.style.setProperty("--viewer-width", `${readable}px`);
    const expanded = dialog.toggleAttribute("data-zoom");
    full.setAttribute("aria-pressed", String(expanded));
    viewport.scrollTo(x * full.clientWidth - viewport.clientWidth / 2, y * full.clientHeight - viewport.clientHeight / 2);
  };
  let pan = null;
  let dragged = false;
  full.addEventListener("pointerdown", (event) => {
    dragged = false;
    if (event.pointerType !== "mouse" || event.button !== 0 || !dialog.hasAttribute("data-zoom")) return;
    pan = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
  });
  full.addEventListener("pointermove", (event) => {
    if (!pan || pan.id !== event.pointerId || !event.buttons) return;
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) full.setPointerCapture(pan.id);
    dragged = true;
    viewport.scrollTo(pan.left - dx, pan.top - dy);
  });
  const finishPan = () => { pan = null; };
  full.addEventListener("pointerup", finishPan);
  full.addEventListener("pointercancel", finishPan);
  full.addEventListener("lostpointercapture", finishPan);
  full.addEventListener("click", (event) => {
    if (!dragged) toggleZoom(event);
  });
  full.tabIndex = 0;
  full.setAttribute("role", "button");
  full.setAttribute("aria-pressed", "false");
  full.addEventListener("load", () => {
    // On short or narrow screens fitting the whole capture can make it smaller than the page image.
    if (!dialog.open || full.clientWidth > image.clientWidth * 1.15) return;
    toggleZoom({});
    const left = full.clientWidth * .075;
    const top = full.clientHeight * .53 - viewport.clientHeight / 2;
    viewport.scrollTo(left, top);
  }, { once: true });
  full.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    toggleZoom({});
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    dialog.remove();
    trigger.focus({ preventScroll: true });
  }, { once: true });
  tools.append(close);
  viewport.append(full);
  dialog.append(tools, viewport);
  document.body.append(dialog);
  dialog.showModal();
  full.src = image.src;
}

document.querySelectorAll(".guide-screen-frame").forEach(frame => {
  const image = frame.querySelector("img");
  const key = image?.dataset.screenKey;
  if (key === "report-handoff") {
    const pdf = element("a", "guide-pdf", t("finish.record"));
    pdf.href = SITE_ROOT + "assets/screens/" + (PAGE_LANG === "en" ? "" : PAGE_LANG + "/") + "KitFerry-4819.pdf";
    pdf.download = "KitFerry-4819.pdf";
    frame.append(pdf);
    return;
  }
  // These two captures contain individual paths and file quantities worth reading at full size.
  if (key !== "app-drive" && key !== "app-selection-office") return;
  const button = element("button", "screen-open");
  button.type = "button";
  button.dataset.screenOpen = "";
  button.setAttribute("aria-haspopup", "dialog");
  button.ariaLabel = t("tour.enlarge");
  button.title = button.ariaLabel;
  button.addEventListener("click", () => openScreen(image, button));
  frame.append(button);
});

// One local record drives the restore point, account tasks and printout.
const afterFigure = document.getElementById("after-figure");
function mountReceipt(data, rows) {
  const items = data.items.filter(item => item.inStory);
  const sources = new Map(rows.map(row => [row.dataset.item, row]));
  if (!items.length || !items.every(item => sources.has(item.id))) return;
  const nameOf = item => sources.get(item.id).querySelector(".ledger-name").textContent;
  const iconOf = item => sources.get(item.id).querySelector(".ledger-pick img").cloneNode();
  const content = item => t("finish.content." + item.id);
  const account = item => item.requiresSignIn && !item.needsManualAppInstall;
  const undone = new Set();
  const signed = new Set();
  const transferred = item => !undone.has(item.id);
  const label = key => t("finish." + key);
  const makeButton = (css, copy) => {
    const button = element("button", css, copy);
    button.type = "button";
    return button;
  };
  const draw = (path, cls = "") => {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("class", "finish-icon " + cls);
    for (const segment of [path].flat()) {
      const stroke = document.createElementNS(icon.namespaceURI, "path");
      stroke.setAttribute("d", segment);
      stroke.setAttribute("pathLength", "1");
      icon.append(stroke);
    }
    return icon;
  };
  const arrow = "M4 10V4m0 6h6M4 10a8.5 8.5 0 1 1 .8 6";
  const listIcon = ["M11 6h10M11 13h10M11 20h10", "M3 6l1.8 1.8L8 4", "M3 13l1.8 1.8L8 11", "M3 20l1.8 1.8L8 18"];
  const paper = ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7l-5-5Zm0 0v6h5", "M8 12h8", "M8 16h6"];
  const animate = (target, frames, duration = 320) => {
    if (!target?.animate || reducedMotionQuery.matches) return;
    target.getAnimations().forEach(a => a.cancel());
    target.animate(frames, { duration, easing: "cubic-bezier(.22,1,.36,1)" });
  };
  const layout = document.querySelector(".after-layout");
  const copy = layout.querySelector(".after-copy");
  const tabs = copy.querySelector(".after-list");
  const options = Array.from(tabs.querySelectorAll("[data-after-shot]"));
  const dock = element("dialog", "finish-focus");
  const close = makeButton("viewer-close");
  close.ariaLabel = t("tour.close");
  dock.setAttribute("aria-labelledby", "after-title");
  dock.setAttribute("closedby", "any");
  const expandedHead = element("div", "finish-focus-head");
  expandedHead.append(element("span", "", document.getElementById("after-title").textContent), close);
  dock.append(expandedHead);
  document.body.append(dock);

  options.forEach((tab, i) => {
    const title = tab.querySelector("strong");
    const intro = element("span", "after-explain");
    intro.append(...Array.from(tab.childNodes).filter(node => node !== title));
    const short = element("span", "after-short", t("tour." + tab.dataset.afterShot));
    tab.replaceChildren(draw([arrow, listIcon, paper][i]), title, short, intro);
    tab.ariaLabel = title.textContent;
  });
  const head = element("div", "finish-head");
  const monitor = draw("M4 3h16a2 2 0 0 1 2 2v11H2V5a2 2 0 0 1 2-2Zm8 13v5m-5 0h10");
  const open = makeButton("screen-open finish-expand");
  open.dataset.finishOpen = "";
  open.setAttribute("aria-haspopup", "dialog");
  open.ariaLabel = open.title = t("tour.enlarge");
  head.append(monitor, element("span", "finish-pc", label("example") + " · " + data.newPc.hostname), open);
  const scenes = element("div", "finish-scenes");
  const rewind = element("section", "finish-scene rewind");
  const accounts = element("section", "finish-scene accounts");
  const report = element("section", "finish-scene delivery");
  const panels = { undo: rewind, signin: accounts, report };
  scenes.append(rewind, accounts, report);
  const toolbar = element("div", "finish-bottom");
  toolbar.setAttribute("role", "status");
  toolbar.setAttribute("aria-atomic", "true");
  const kept = element("span", "finish-kept");
  const size = element("strong", "finish-size");
  size.dataset.receiptSize = "";
  toolbar.append(kept, size);

  // Pick another item without changing it. Only the explicit action exchanges the two snapshots.
  const stack = element("div", "rewind-stack");
  const restored = element("div", "rewind-paper rewind-before");
  const moved = element("div", "rewind-paper rewind-moved");
  const tags = [restored, moved].map((card, i) => {
    const tab = element("span", "rewind-time");
    tab.append(draw(i ? "M4 12h16m-6-6 6 6-6 6" : arrow + "M12 7v5l3 2"), label(i ? "after" : "point"));
    const face = element("div", "rewind-face");
    const art = element("div", "rewind-art");
    const title = element("strong", "rewind-name");
    const text = element("span", "rewind-summary");
    const value = element("span", "rewind-value");
    face.append(art, title, text, value);
    const handle = element("span", "rewind-handle");
    handle.setAttribute("aria-hidden", "true");
    handle.append(draw("M7 10l5 5 5-5"));
    card.append(tab, face, handle);
    return { card, art, title, text, value };
  });
  const choose = makeButton("rewind-choose");
  choose.dataset.restorePick = "";
  choose.ariaLabel = choose.title = label("choose");
  stack.append(restored, moved);
  const undo = makeButton("finish-action rewind-action");
  const verbs = element("span", "rewind-verbs");
  verbs.setAttribute("aria-hidden", "true");
  verbs.append(element("span", "", label("undo")), element("span", "", label("redo")));
  undo.append(draw(arrow), verbs);
  const feedback = element("div", "rewind-result");
  feedback.setAttribute("role", "status");
  rewind.append(stack, undo, feedback);

  const meter = element("div", "account-meter");
  const progress = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  progress.setAttribute("viewBox", "0 0 56 56");
  progress.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 2; i++) {
    const circle = document.createElementNS(progress.namespaceURI, "circle");
    for (const [attr, value] of [["cx", 28], ["cy", 28], ["r", 24], ["pathLength", 1]]) circle.setAttribute(attr, value);
    progress.append(circle);
  }
  const number = element("strong", "account-count");
  meter.append(progress, number);
  const heading = element("div", "account-heading");
  const count = element("strong", "account-title");
  count.dataset.checkTitle = "";
  count.setAttribute("role", "status");
  const titles = element("div", "account-titles");
  titles.append(count);
  for (const text of [t("finish.remaining", { count: items.filter(account).length }), label("complete"), label("empty")]) {
    const measure = element("span", "account-title", text);
    measure.setAttribute("aria-hidden", "true");
    titles.append(measure);
  }
  heading.append(titles, element("span", "account-instruction", label("signinHelp")));
  const accountHead = element("div", "account-top");
  accountHead.append(meter, heading);
  const checklist = element("div", "account-list");
  accounts.append(accountHead, checklist);
  const accountRows = items.filter(account).map(item => {
    const row = element("label", "account-line");
    const box = element("input", "account-input");
    box.type = "checkbox";
    box.dataset.accountId = item.id;
    box.ariaLabel = label("confirm") + " · " + nameOf(item);
    const check = element("span", "account-tick");
    check.append(draw("m5 12 4.5 4.5L19 7"));
    const state = element("span", "account-state");
    row.append(box, iconOf(item), element("span", "account-name", nameOf(item)), state, check);
    checklist.append(row);
    box.addEventListener("change", () => {
      if (box.checked) signed.add(item.id);
      else signed.delete(item.id);
      render();
      animate(number, [{ opacity: .32 }, { opacity: 1 }], 210);
    });
    return { row, box, item, state };
  });

  report.dataset.transferReport = "";
  const template = window.KITFERRY_HANDOFF;
  const sheet = element("article", "delivery-paper");
  const letterhead = element("header", "delivery-brand");
  const shop = element("div", "delivery-shop");
  shop.append(element("strong", "", template.shop), element("span", "", template.ticket),
    element("span", "delivery-contact", template.contact));
  const support = element("div", "delivery-support");
  const qr = new Image(54, 54);
  qr.alt = "";
  qr.src = template.qr;
  support.append(qr, element("span", "", template.support));
  const issuer = element("div", "delivery-issuer");
  issuer.append(support, element("span", "", template.prepared));
  letterhead.append(shop, issuer);
  const headline = element("div", "delivery-headline");
  const title = element("h3", "delivery-title");
  const printButton = makeButton("delivery-print");
  printButton.dataset.print = "";
  printButton.append(draw("M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Zm11-3h1"), template.print);
  headline.append(title, printButton);
  const summary = element("p", "delivery-lede");
  const toDo = element("section", "delivery-tasks");
  const detail = element("section", "delivery-rows");
  detail.append(element("h4", "", template.moved));
  const note = element("p", "delivery-note");
  const overview = element("section", "delivery-page");
  const record = element("section", "delivery-page delivery-record");
  const facts = element("dl", "delivery-facts");
  const entries = template.facts.map(({ name, value, code }) => {
    const field = element("div", "");
    const output = element("dd", code ? "delivery-code" : "");
    field.append(element("dt", "", name), output);
    facts.append(field);
    return { output, value };
  });
  const table = element("table", "delivery-table");
  table.createCaption().textContent = template.everyItem;
  const columns = table.createTHead().insertRow();
  for (const text of template.columns) {
    const cell = element("th", "", text);
    cell.scope = "col";
    columns.append(cell);
  }
  const body = table.createTBody();
  const signatures = element("footer", "delivery-signatures");
  for (const line of template.signatures) signatures.append(element("span", "", line));
  const action = makeButton("finish-action delivery-action");
  action.setAttribute("aria-haspopup", "dialog");
  action.append(draw(listIcon), label("details"));
  overview.append(letterhead, headline, summary, element("p", "delivery-meta", template.skipped),
    element("p", "delivery-meta", template.meta), toDo, detail, note);
  record.append(element("h4", "", template.details), element("h5", "", template.transfer), facts, table, signatures);
  sheet.append(overview, record);
  report.append(sheet, action);
  const reportRows = items.map(item => {
    const row = element("div", "delivery-row");
    row.dataset.reportItem = item.id;
    const state = element("span", "delivery-state");
    const info = element("span", "delivery-item");
    const entry = template.records[item.id];
    info.append(element("strong", "", entry.name), element("span", "", template.descriptions[item.id]));
    row.append(iconOf(item), info, state, element("span", "delivery-weight", entry.size));
    detail.append(row);
    const line = body.insertRow();
    const name = element("th", "", entry.name);
    name.scope = "row";
    name.append(element("span", "", template.descriptions[item.id]));
    line.append(name);
    const result = line.insertCell();
    line.insertCell().append(entry.size, element("span", "", entry.files));
    return { item, row, state, result, entry };
  });
  let active = "undo";
  let selected = items[0];
  let lastEvent = "";
  function render(measuring = false) {
    const current = measuring ? items : items.filter(transferred);
    const signedApps = current.filter(account);
    const todo = measuring ? signedApps : signedApps.filter(item => !signed.has(item.id));
    const done = signedApps.length - todo.length;
    const total = formatBytes(current.reduce((sum, item) => sum + item.moveBytes, 0));
    size.textContent = total;
    kept.textContent = t("finish.kept", { count: current.length });
    const off = !transferred(selected);
    stack.toggleAttribute("data-reverted", off);
    tags.forEach(({ card, art, title, text, value }, i) => {
      const rear = off === (i === 1);
      card.setAttribute("aria-hidden", String(rear));
      if (!rear && choose.parentElement !== card) card.append(choose);
      if (art.dataset.app !== selected.id) {
        art.dataset.app = selected.id;
        art.replaceChildren(iconOf(selected));
      }
      title.textContent = nameOf(selected);
      text.textContent = i ? content(selected) : label("back");
      value.textContent = i ? formatBytes(selected.moveBytes) + "  ·  " + t("finish.files", { count: formatNumber(selected.fileCount) })
        : t("finish.unaffected", { count: items.length - 1 });
    });
    undo.dataset.undoItem = selected.id;
    undo.setAttribute("aria-pressed", String(off));
    undo.ariaLabel = label(off ? "redo" : "undo");
    feedback.textContent = lastEvent || t("finish.unaffected", { count: items.length - 1 });
    count.textContent = !signedApps.length ? label("empty") : !todo.length ? label("complete") : t("finish.remaining", { count: todo.length });
    number.textContent = signedApps.length ? done + "/" + signedApps.length : "–";
    progress.lastElementChild.style.strokeDashoffset = String(signedApps.length ? 1 - done / signedApps.length : 0);
    accounts.toggleAttribute("data-all-clear", !todo.length);
    for (const { row, item, state, box } of accountRows) {
      row.hidden = !measuring && !transferred(item);
      box.checked = signed.has(item.id);
      state.textContent = label(box.checked ? "done" : "pending");
    }

    // The example has three follow-ups: install QuickBooks, sign in and open classic Outlook.
    const [install, login, outlook] = template.tasks;
    const pending = [];
    if (current.some(item => item.needsManualAppInstall)) pending.push(install);
    if (todo.length) {
      const names = new Intl.ListFormat(LOCALE).format(todo.map(nameOf));
      pending.push(todo.length === accountRows.length ? login : {
        title: template.signIn.replace("{apps}", names), body: todo.length === 1 ? template.signInOne : login.body
      });
    }
    if (current.some(item => item.id === "microsoft-outlook-office")) pending.push(outlook);
    title.textContent = template.headings[current.length];
    summary.textContent = template.summaries[pending.length].replace("{size}", total);
    toDo.replaceChildren(element("h4", "", template.todo));
    const tasks = element("ul", "");
    for (const task of pending) {
      const line = element("li", "");
      // In the app the Outlook action is in the description, under a heading that only names the app.
      const heading = task === outlook && !dock.open ? task.body.split(/[;；。.]/, 1)[0] : task.title;
      line.append(element("strong", "", heading), element("span", "", task.body));
      tasks.append(line);
    }
    toDo.append(pending.length ? tasks : element("p", "", label("allClear")));
    const files = current.reduce((sum, item) => sum + item.fileCount, 0).toLocaleString("en-US");
    note.textContent = template.notes[current.filter(item => template.installed.includes(item.id)).length];
    for (const { output, value } of entries) {
      output.textContent = value.replace("{size}", total).replace("{files}", files).replace("{count}", current.length);
    }
    for (const { row, item, state, result, entry } of reportRows) {
      const status = !transferred(item) ? "undone" : !account(item) ? "kept" : signed.has(item.id) ? "checked" : "pending";
      row.dataset.state = status;
      state.textContent = label({ undone: "undone", kept: "keptLabel", checked: "done", pending: "pending" }[status]);
      result.textContent = status === "undone" || status === "checked" ? state.textContent : entry.status;
    }
  }

  // Keep the menu out of the moving paper's stacking context and the figure's size container.
  const menu = element("div", "nav-popover rewind-menu");
  function settleRewind() {
    for (const node of [undo, feedback, size]) {
      node.getAnimations().forEach(animation => animation.cancel());
    }
    stack.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }
  menu.id = "restore-items";
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  menu.ariaLabel = label("choose");
  choose.setAttribute("aria-haspopup", "menu");
  choose.setAttribute("aria-controls", menu.id);
  choose.setAttribute("aria-expanded", "false");
  const choices = items.map(item => {
    const button = makeButton("rewind-option");
    button.tabIndex = -1;
    button.dataset.restoreItem = item.id;
    button.setAttribute("role", "menuitemradio");
    button.setAttribute("aria-checked", String(item === selected));
    button.append(iconOf(item), element("span", "rewind-option-name", nameOf(item)));
    button.addEventListener("click", () => {
      closeMenu(true);
      if (item === selected) return;
      settleRewind();
      choices[items.indexOf(selected)].setAttribute("aria-checked", "false");
      selected = item;
      button.setAttribute("aria-checked", "true");
      lastEvent = "";
      render();
      choose.focus({ preventScroll: true });
      animate(stack, [{ opacity: .4, transform: "translateX(9px)" }, { opacity: 1, transform: "none" }], 220);
    });
    menu.append(button);
    return button;
  });
  document.body.append(menu);
  function closeMenu(returnFocus = false) {
    menu.hidden = true;
    choose.setAttribute("aria-expanded", "false");
    if (returnFocus) choose.focus({ preventScroll: true });
  }
  function placeMenu() {
    if (menu.hidden) return;
    const rect = choose.getBoundingClientRect();
    const top = ((dock.open ? tabs : header)?.getBoundingClientRect().bottom || 0) + 10;
    const edge = document.documentElement.clientWidth - 12;
    const above = rect.top - top - 6;
    const below = innerHeight - rect.bottom - 18;
    if (rect.bottom <= top || rect.top >= innerHeight) return closeMenu();
    const up = below < menu.scrollHeight && above > below;
    const room = Math.max(0, up ? above : below);
    // Leave the last visible row whole, including when a translated name wraps.
    const last = choices.findLast(row => row.offsetTop + row.offsetHeight + 6 <= room);
    menu.style.maxHeight = (last ? last.offsetTop + last.offsetHeight + 6 : room) + "px";
    menu.style.left = Math.max(12, Math.min(rect.right + 8, edge) - menu.offsetWidth) + "px";
    menu.style.top = (up ? rect.top - 6 - menu.offsetHeight : rect.bottom + 6) + "px";
    menu.style.transformOrigin = up ? "right bottom" : "right top";
  }
  function focusItem(index) {
    const item = choices[(index + choices.length) % choices.length];
    item.focus({ preventScroll: true });
    const y = item.offsetTop;
    if (y < menu.scrollTop + 6) menu.scrollTop = y - 6;
    else if (y + item.offsetHeight > menu.scrollTop + menu.clientHeight - 6) {
      menu.scrollTop = y + item.offsetHeight - menu.clientHeight + 6;
    }
  }
  function openMenu() {
    settleRewind();
    menu.hidden = false;
    choose.setAttribute("aria-expanded", "true");
    placeMenu();
    focusItem(items.indexOf(selected));
  }
  choose.addEventListener("click", () => menu.hidden ? openMenu() : closeMenu());
  choose.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openMenu();
  });
  menu.addEventListener("keydown", event => {
    const i = choices.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: choices.length - 1 }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      focusItem(next);
    } else if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      closeMenu(true);
    } else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const names = choices.slice(i + 1).concat(choices.slice(0, i + 1));
      const match = names.find(b => b.textContent.toLowerCase().startsWith(event.key.toLowerCase()));
      if (match) focusItem(choices.indexOf(match));
    }
  });
  const dismiss = event => {
    if (!menu.hidden && !menu.contains(event.target) && !choose.contains(event.target)) closeMenu();
  };
  document.addEventListener("pointerdown", dismiss);
  document.addEventListener("focusin", dismiss);
  afterFigure.addEventListener("scroll", placeMenu, { passive: true });
  window.addEventListener("resize", placeMenu);
  window.addEventListener("scroll", placeMenu, { passive: true });
  undo.addEventListener("click", () => {
    const positions = tags.map(({ card }) => {
      const { transform, zIndex } = getComputedStyle(card);
      return { transform, zIndex };
    });
    settleRewind();
    const redo = undone.delete(selected.id);
    if (!redo) undone.add(selected.id);
    lastEvent = t(redo ? "finish.reapplied" : "finish.restored", { name: nameOf(selected) });
    render();
    if (reducedMotionQuery.matches) return;
    const direction = redo ? 1 : -1;
    const timing = { duration: 480, easing: "linear" };
    // The two opaque sheets meet at one pose. Exchange depth there so the app never appears twice.
    const meet = `translate(${direction * 8}px, -16px) rotate(${direction}deg) scale(.975)`;
    tags.forEach(({ card, text, value }, i) => {
      const start = positions[i];
      const front = card.contains(choose);
      const end = { transform: getComputedStyle(card).transform, zIndex: front ? "2" : "1" };
      if (start.zIndex === end.zIndex) {
        animate(card, [start, end], 260);
        return;
      }
      card.animate([
        { ...start, easing: "cubic-bezier(.28,0,.25,1)" },
        { transform: meet, zIndex: start.zIndex, offset: .4 },
        { transform: meet, zIndex: end.zIndex, offset: .41, easing: "cubic-bezier(.16,.84,.3,1)" },
        end
      ], timing);
      for (const part of [card.firstElementChild, text, value]) {
        part.animate([
          { opacity: 1 }, { opacity: 0, offset: .36 },
          { opacity: 0, offset: .42, easing: "ease-out" }, { opacity: 1, offset: .86 }
        ], timing);
      }
    });
    undo.animate([
      { transform: "none" }, { transform: "translateY(2px) scale(.96)", offset: .18 },
      { transform: "translateY(-4px) scale(.99)", offset: .48, easing: "ease-out" }, { transform: "none" }
    ], timing);
    for (const node of [size, feedback]) node.animate([
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 0, transform: "translateY(4px)", offset: .34, easing: "ease-out" },
      { opacity: 1, transform: "none" }
    ], timing);
  });
  const stacked = window.matchMedia("(max-width: 920px)");
  const orient = () => tabs.setAttribute("aria-orientation", stacked.matches || dock.open ? "horizontal" : "vertical");
  function show(tab, focus = false) {
    if (!menu.hidden) closeMenu();
    const key = tab.dataset.afterShot;
    const next = panels[key];
    for (const option of options) {
      const on = option === tab;
      option.setAttribute("aria-selected", String(on));
      option.tabIndex = on ? 0 : -1;
    }
    afterFigure.dataset.shot = key;
    afterFigure.setAttribute("aria-labelledby", tab.id);
    for (const panel of Object.values(panels)) panel.inert = panel !== next;
    if (key !== active) {
      if (active === "undo") settleRewind();
      if (dock.open) afterFigure.scrollTop = 0;
      const icon = tab.querySelector(".finish-icon");
      if (key === "undo") animate(icon, [{ transform: "rotate(55deg)" }, { transform: "none" }], 320);
      else if (!reducedMotionQuery.matches) {
        Array.from(icon.children).slice(1).forEach((stroke, i) => {
          stroke.getAnimations().forEach(a => a.cancel());
          stroke.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
            { duration: 180, delay: i * 65, fill: "backwards", easing: "ease-out" });
        });
      }
      const direction = options.indexOf(tab) > options.findIndex(o => o.dataset.afterShot === active) ? 1 : -1;
      animate(next, [{ opacity: .12, transform: "translateX(" + direction * 12 + "px)" }, { opacity: 1, transform: "none" }], 280);
    }
    active = key;
    if (focus) tab.focus({ preventScroll: true });
  }
  for (const [index, tab] of options.entries()) {
    tab.addEventListener("click", () => show(tab));
    tab.addEventListener("keydown", event => {
      const end = options.length - 1;
      const target = { ArrowLeft: (index + end) % options.length, ArrowUp: (index + end) % options.length,
        ArrowRight: (index + 1) % options.length, ArrowDown: (index + 1) % options.length, Home: 0, End: end }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      show(options[target], true);
    });
  }
  let trigger = open;
  function expand(from) {
    settleRewind();
    closeMenu();
    trigger = from;
    layout.style.minHeight = layout.offsetHeight + "px";
    dock.append(tabs, afterFigure, menu);
    dock.showModal();
    afterFigure.scrollTop = 0;
    close.focus({ preventScroll: true });
    orient();
    render();
    // A transform on the dialog would temporarily shift the fixed menu's containing block.
    animate(dock, [{ opacity: .4 }, { opacity: 1 }], 210);
  }
  open.addEventListener("click", () => expand(open));
  close.addEventListener("click", () => dock.close());
  dock.addEventListener("close", () => {
    settleRewind();
    closeMenu();
    document.body.append(menu);
    copy.append(tabs);
    layout.append(afterFigure);
    layout.style.removeProperty("min-height");
    orient();
    render();
    (trigger === action && active === "report" ? action : open).focus({ preventScroll: true });
  });
  action.addEventListener("click", () => expand(action));
  printButton.addEventListener("click", () => {
    document.querySelector("[data-print-copy]")?.remove();
    const print = sheet.cloneNode(true);
    print.dataset.printCopy = "";
    document.body.append(print);
    window.print();
  });
  window.addEventListener("afterprint", () => document.querySelector("[data-print-copy]")?.remove());
  stacked.addEventListener?.("change", orient);
  orient();
  render();
  show(options[0]);
  afterFigure.replaceChildren(head, scenes, toolbar);
  afterFigure.dataset.receipt = data.newPc.hostname;
  layout.dataset.enhanced = "";

  // Reserve the full inline checklist and compact report at this width. The modal has its own scrollport.
  let measuredWidth = 0;
  function reserveScenes(force = false) {
    if (dock.open || !layout.contains(scenes)) return;
    const width = scenes.getBoundingClientRect().width;
    if (!width || (!force && measuredWidth === width)) return;
    measuredWidth = width;
    const changed = undone.size || signed.size;
    scenes.style.removeProperty("--scene-height");
    if (changed) render(true);
    const height = scenes.getBoundingClientRect().height;
    if (changed) render();
    scenes.style.setProperty("--scene-height", height + "px");
  }
  // A width change can also change the grid's intrinsic height. Avoid writing in the observer delivery cycle.
  let measureFrame;
  new ResizeObserver(() => {
    cancelAnimationFrame(measureFrame);
    measureFrame = requestAnimationFrame(() => reserveScenes());
  }).observe(scenes);
  document.fonts.ready.then(() => reserveScenes(true));
}

// The billing tabs reveal the same plan and checkout link that sit side by side on a wide screen.
const shopPlans = document.querySelector(".audience-shop .plans");
if (shopPlans) {
  const narrow = window.matchMedia("(max-width: 760px)");
  const plans = Array.from(shopPlans.querySelectorAll("[data-plan-card]"));
  const picker = element("div", "plan-picker");
  picker.setAttribute("role", "tablist");
  picker.ariaLabel = document.querySelector(".audience-shop-titlegroup .audience-title").textContent;
  let selected = plans.findIndex((plan) => plan.hasAttribute("data-featured"));
  const tabs = plans.map((plan, index) => {
    const name = plan.querySelector(".plan-name").cloneNode(true);
    name.querySelector(".plan-flag")?.remove();
    const tab = element("button", "plan-choice");
    tab.type = "button";
    tab.id = `choice-${plan.dataset.planCard}`;
    plan.id = `offer-${plan.dataset.planCard}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", plan.id);
    tab.append(element("span", "", name.textContent.trim()), element("strong", "", plan.querySelector(".plan-price").textContent));
    tab.addEventListener("click", () => {
      tab.focus({ preventScroll: true });
      select(index);
    });
    picker.append(tab);
    return tab;
  });
  function select(index) {
    selected = index;
    picker.dataset.selected = String(index);
    picker.hidden = !narrow.matches;
    plans.forEach((plan, i) => {
      const active = selected === i;
      tabs[i].setAttribute("aria-selected", String(active));
      tabs[i].tabIndex = active ? 0 : -1;
      plan.inert = narrow.matches && !active;
      if (narrow.matches) {
        plan.setAttribute("role", "tabpanel");
        plan.setAttribute("aria-labelledby", tabs[i].id);
      } else {
        plan.removeAttribute("role");
        plan.removeAttribute("aria-labelledby");
      }
    });
  }
  shopPlans.before(picker);
  bindTablistKeyboard(tabs, (button) => select(tabs.indexOf(button)));
  narrow.addEventListener?.("change", () => {
    const focusedPlan = plans.findIndex((plan) => plan.contains(document.activeElement));
    const hadTabFocus = picker.contains(document.activeElement);
    select(focusedPlan >= 0 ? focusedPlan : selected);
    if (!hadTabFocus && focusedPlan < 0) return;
    const target = narrow.matches ? tabs[selected] : plans[selected].querySelector(".plan-cta");
    target.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const bounds = target.getBoundingClientRect();
      if (bounds.top < (header?.offsetHeight || 0) || bounds.bottom > window.innerHeight) {
        target.scrollIntoView({ block: "center", behavior: "instant" });
      }
    });
  });
  select(selected);
}

// Repair Shop Economics Calculator (.roi-card on for-repair-shops.html)
const roiJobsInput = document.getElementById("roi-jobs");
if (roiJobsInput) {
  const roiRateBtns = Array.from(document.querySelectorAll("[data-roi-rate]"));
  const roiJobsVal = document.getElementById("roi-jobs-val");
  const roiRevenue = document.getElementById("roi-revenue");
  const roiCostPct = document.getElementById("roi-cost-pct");
  const roiCostPerPc = document.getElementById("roi-cost-per-pc");
  const roiMetricCaption = document.getElementById("roi-metric-caption");

  const getActiveRate = () => {
    const activeBtn = roiRateBtns.find(
      (b) => b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true"
    );
    return Number(activeBtn?.getAttribute("data-roi-rate")) || 199;
  };

  const showFigure = (el, value) => {
    if (el && el.textContent !== value) el.textContent = value;
  };
  const syncRoiCalculator = () => {
    const min = Number(roiJobsInput.min) || 2;
    const max = Number(roiJobsInput.max) || 80;
    const jobs = Math.max(1, Number(roiJobsInput.value) || 18);
    const rate = getActiveRate();
    const monthlyCost = 149 / 3;
    const revenue = jobs * rate;
    const pct = formatPercent(monthlyCost / revenue, 1);
    const perPc = t("roiCalculator.perPc", { cost: formatNumber(monthlyCost / jobs, 2) });
    const fillPct = `${Math.max(0, Math.min(100, ((jobs - min) / Math.max(1, max - min)) * 100)).toFixed(1)}%`;
    roiJobsInput.style.setProperty("--fill", fillPct);

    showFigure(roiJobsVal, t("roiCalculator.pcsPerMonth", { jobs: formatNumber(jobs) }));
    showFigure(roiCostPerPc, perPc);
    showFigure(roiMetricCaption, t("roiCalculator.caption", { jobs: formatNumber(jobs) }));
    showFigure(roiRevenue, t("roiCalculator.revenuePerMo", { revenue: formatNumber(revenue) }));
    showFigure(roiCostPct, pct);
  };

  roiJobsInput.addEventListener("input", syncRoiCalculator);

  if (roiRateBtns.length) {
    const activateRateBtn = (btn) => {
      roiRateBtns.forEach((b) => {
        const active = b === btn;
        if (b.hasAttribute("aria-selected") || b.getAttribute("role") === "tab") {
          b.setAttribute("aria-selected", String(active));
          b.setAttribute("tabindex", active ? "0" : "-1");
        } else {
          b.setAttribute("aria-pressed", String(active));
        }
      });
      syncRoiCalculator();
    };
    roiRateBtns.forEach((btn) => {
      btn.addEventListener("click", () => activateRateBtn(btn));
    });
    bindTablistKeyboard(roiRateBtns, activateRateBtn);
  }

  syncRoiCalculator();
}

// Modal helper using native <dialog class="action-dialog" id="action-modal">
const modal = document.getElementById("action-modal");
const modalTitle = document.getElementById("modal-title");
const modalCopy = document.getElementById("modal-copy");
const modalPrimary = document.getElementById("modal-primary-link");
const modalCopyEmailBtn = document.getElementById("modal-copy-email");
const modalCloseBtns = document.querySelectorAll("[data-close-modal]");
let modalCopyEmailAddr = "";
let modalCopyResetTimer = 0;

function clearModalCopyTimer() {
  if (modalCopyResetTimer) {
    window.clearTimeout(modalCopyResetTimer);
    modalCopyResetTimer = 0;
  }
}

if (modalCopyEmailBtn) {
  modalCopyEmailBtn.addEventListener("click", async () => {
    if (!modalCopyEmailAddr) return;
    const expectedAddr = modalCopyEmailAddr;
    clearModalCopyTimer();
    const copied = await copyToClipboard(expectedAddr);
    if (modalCopyEmailAddr !== expectedAddr) return;
    setButtonLabel(modalCopyEmailBtn, copied ? (t("modals.emailCopied") || expectedAddr) : expectedAddr);
    modalCopyResetTimer = window.setTimeout(() => {
      modalCopyResetTimer = 0;
      if (modalCopyEmailAddr === expectedAddr) {
        setButtonLabel(modalCopyEmailBtn, t("modals.copyEmail", { email: expectedAddr }) || expectedAddr);
      }
    }, copied ? 1800 : 4000);
  });
}

if (modal) {
  modal.addEventListener("close", clearModalCopyTimer);
}

function closeModal() {
  clearModalCopyTimer();
  if (!modal) return;
  if (typeof modal.close === "function") {
    if (modal.open) modal.close();
  } else {
    modal.open = false;
    modal.removeAttribute("open");
  }
}

function openModal({ title, copy, href, ctaLabel }) {
  clearModalCopyTimer();
  if (!modal || !modalTitle || !modalCopy || !modalPrimary) return;
  modalPrimary.onclick = null;
  modalTitle.textContent = title;
  modalCopy.textContent = copy;
  modalPrimary.href = href;
  setButtonLabel(modalPrimary, ctaLabel);
  if (modalCopyEmailBtn) {
    if (href && href.startsWith("mailto:")) {
      modalCopyEmailAddr = href.slice(7).split("?")[0] || (cfg.supportEmail || "support@kitferry.app");
      modalCopyEmailBtn.hidden = false;
      setButtonLabel(modalCopyEmailBtn, t("modals.copyEmail", { email: modalCopyEmailAddr }) || modalCopyEmailAddr);
    } else {
      modalCopyEmailAddr = "";
      modalCopyEmailBtn.hidden = true;
    }
  }
  if (typeof modal.showModal === "function") {
    if (!modal.open) modal.showModal();
  } else {
    modal.open = true;
    modal.setAttribute("open", "");
    modalPrimary.focus();
  }
}

modalCloseBtns.forEach((b) => {
  b.addEventListener("click", closeModal);
});

if (modal && typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
  const outsideDialog = (e, dlg) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  modal.addEventListener("pointerdown", (e) => {
    pressedOutside = outsideDialog(e, modal);
  });
  modal.addEventListener("pointerup", (e) => {
    if (pressedOutside && outsideDialog(e, modal) && modal.open) {
      closeModal();
    }
  });
}

// Plan checkout triggers
document.querySelectorAll("[data-checkout-plan]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const basePlan = btn.getAttribute("data-checkout-plan");
    if (basePlan) trackSiteEvent("checkout_click", { plan: basePlan });
    const urls = cfg.checkoutUrls || {};
    const liveUrl = basePlan && urls[basePlan];
    e.preventDefault();
    if (liveUrl) {
      window.location.href = liveUrl;
      return;
    }
    const label = btn.getAttribute("data-plan-label") || t("modals.defaultPlanLabel");
    const email = cfg.salesEmail || "support@kitferry.app";
    const subject = encodeURIComponent(t("modals.purchaseSubject", { label }));
    const isMultiStore = basePlan === "multi_store_annual";
    const isShopPlan = Boolean(basePlan && basePlan !== "personal_30d");
    const hasInstaller = Boolean(cfg.downloads && (cfg.downloads.windowsInstallerUrl || cfg.downloads.macUniversalUrl));
    const copy = isMultiStore
      ? t("modals.multiStoreQuote", { email })
      : isShopPlan
        ? t("modals.shopCheckoutOpeningSoon", { email })
        : t(hasInstaller ? "modals.checkoutOpeningSoon" : "modals.checkoutOpeningSoonNoDownload", { email });
    openModal({
      title: label,
      copy,
      href: `mailto:${email}?subject=${subject}`,
      ctaLabel: isMultiStore ? t("modals.emailForQuote") : t("modals.emailForPaymentLink")
    });
  });
});

// Download triggers
document.querySelectorAll("[data-download-kind]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const rawKind = btn.getAttribute("data-download-kind");
    const kind = rawKind === "macUniversalUrl" && !hasMacDownload ? "windowsInstallerUrl" : rawKind;
    if (kind === "windowsInstallerUrl" || kind === "windowsPortableUrl" || kind === "macUniversalUrl") {
      trackSiteEvent("download_click", { downloadKind: kind });
    }
    const url = cfg.downloads && cfg.downloads[kind];
    if (url) {
      e.preventDefault();
      window.location.href = url;
      return;
    }
    const ver = cfg.productVersion || "1.1.0";
    const isMac = kind === "macUniversalUrl";
    const isPortable = kind === "windowsPortableUrl";
    const platform = t(isMac ? "modals.platformMac" : "modals.platformWindows");
    const email = cfg.supportEmail || "support@kitferry.app";
    const subject = encodeURIComponent(
      t(isPortable ? "modals.portableSubject" : "modals.installerSubject", { ver, platform })
    );
    const mailtoHref = `mailto:${email}?subject=${subject}`;
    const installerTitle = t(isPortable ? "modals.portableModalTitle" : "modals.installerModalTitle", { ver, platform });

    const installerCta = t(isPortable ? "modals.emailForPortableLink" : "modals.emailForInstallerLink");

    // Inside #product ([data-demo]), never open the page <dialog> over the demo stage; resolve in place.
    const inDemo = btn.closest("[data-demo]");
    if (inDemo) {
      if (btn.hasAttribute("data-demo-mailto-ready")) return;
      e.preventDefault();
      const gateEl = btn.closest(".demo-gate");
      const noteEl = btn.closest(".demo-note");
      const downloadCopy = t(isPortable ? "modals.portablePublishing" : "modals.downloadPublishingShort", { email, platform });
      if (gateEl) {
        const titleEl = gateEl.querySelector(".demo-gate-title");
        const bodyEl = gateEl.querySelector(".demo-gate-body");
        if (titleEl) titleEl.textContent = installerTitle;
        if (bodyEl) bodyEl.textContent = downloadCopy;
        btn.setAttribute("href", mailtoHref);
        btn.setAttribute("data-demo-mailto-ready", "true");
        setButtonLabel(btn, installerCta);
        return;
      }
      if (noteEl) {
        const titleEl = noteEl.querySelector(".demo-note-title");
        const bodyEl = noteEl.querySelector(".demo-note-body");
        if (titleEl) titleEl.textContent = installerTitle;
        if (bodyEl) bodyEl.textContent = downloadCopy;
        btn.setAttribute("href", mailtoHref);
        btn.setAttribute("data-demo-mailto-ready", "true");
        setButtonLabel(btn, installerCta);
        return;
      }
      // Title-bar "Get KitFerry" link opens the in-window overlay card cleanly instead of silently triggering mailto:.
      if (typeof openDemoDownloadGate === "function") {
        const opened = openDemoDownloadGate(btn.closest("[data-demo-win]"), {
          title: installerTitle,
          body: downloadCopy,
          href: mailtoHref,
          ctaLabel: installerCta
        });
        if (opened) return;
      }
      window.location.href = mailtoHref;
      return;
    }

    e.preventDefault();
    const hasShopForm = Boolean(document.getElementById("bench-trial"));
    const modalCopyText = isPortable
      ? t("modals.portablePublishing", { email, platform })
      : t(hasShopForm ? "modals.downloadPublishingWithShop" : "modals.downloadPublishingShort", { email, platform });
    openModal({
      title: installerTitle,
      copy: modalCopyText,
      href: mailtoHref,
      ctaLabel: installerCta
    });
  });
});

// Section 9: Repair Shop & IT Desk 7-Day Free Bench Trial form -> POST /v1/trial/bench-request
const trialForm = document.getElementById("bench-trial-form");
const trialNotice = document.getElementById("bench-trial-notice");
const trialNoticeText = document.getElementById("bench-trial-notice-text");
const trialSubmit = document.getElementById("bench-trial-submit");

if (trialForm && trialNotice && trialNoticeText && trialSubmit) {
  trialForm.addEventListener("input", () => { trialNotice.hidden = true; });
  trialForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(trialForm);
    const payload = {
      shopName: String(formData.get("shopName") || "").trim(),
      contactEmail: String(formData.get("contactEmail") || "").trim(),
      websiteOrMapsUrl: String(formData.get("websiteOrMapsUrl") || "").trim(),
      monthlyMigrations: String(formData.get("monthlyMigrations") || "").trim(),
      locale: SITE_LANGS.includes(PAGE_LANG) ? PAGE_LANG : "en",
      ...(SITE_ATTRIBUTION.utmSource ? { utmSource: SITE_ATTRIBUTION.utmSource } : {}),
      ...(SITE_ATTRIBUTION.utmMedium ? { utmMedium: SITE_ATTRIBUTION.utmMedium } : {}),
      ...(SITE_ATTRIBUTION.utmCampaign ? { utmCampaign: SITE_ATTRIBUTION.utmCampaign } : {}),
      ...(SITE_ATTRIBUTION.refHost ? { refHost: SITE_ATTRIBUTION.refHost } : {})
    };

    const openPrefilledBenchMail = (autoLaunch) => {
      const subject = encodeURIComponent(t("benchTrial.mailSubject", { shopName: payload.shopName }));
      const body = encodeURIComponent(
        t("benchTrial.mailBody", {
          shopName: payload.shopName,
          email: payload.contactEmail,
          url: payload.websiteOrMapsUrl,
          migrations: payload.monthlyMigrations
        })
      );
      const mailtoHref = `mailto:${cfg.salesEmail || "support@kitferry.app"}?subject=${subject}&body=${body}`;
      trialNoticeText.innerHTML = "";
      const span = document.createElement("span");
      span.textContent = t("benchTrial.emailDraftReady");
      const link = document.createElement("a");
      link.href = mailtoHref;
      link.textContent = t("benchTrial.sendRequestTo", { email: cfg.salesEmail || "support@kitferry.app" });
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
    setButtonLabel(trialSubmit, t("benchTrial.submitting"));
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
        throw new Error(data.error || t("benchTrial.validationError"));
      }
      trialNoticeText.textContent = data.requestId
        ? t("benchTrial.requestReceived", { requestId: data.requestId, email: payload.contactEmail })
        : t("benchTrial.requestReceivedNoId", { email: payload.contactEmail });
      trialNotice.hidden = false;
      trialForm.reset();
      trackSiteEvent("bench_trial_submit", { target: "ok" });
    } catch {
      openPrefilledBenchMail(false);
      trackSiteEvent("bench_trial_submit", { target: "fallback" });
    } finally {
      trialSubmit.disabled = false;
      setButtonLabel(trialSubmit, t("benchTrial.requestBtn"));
    }
  });
}

// Section 1: the transfer orbit lives in assets/hero-orbit.js, which starts itself right after the stage; it borrows t()
// from here for the card, the tooltips and the arrivals.
const orbitStage = document.getElementById("orbit-stage");
if (orbitStage && typeof window.KITFERRY_HERO_ORBIT === "function") {
  window.KITFERRY_HERO_ORBIT(orbitStage, { t, reducedMotionQuery });
}

// Art pass: scroll reveal, number roll, range fill. No dependencies.
// Gate: never runs under prefers-reduced-motion, and the hidden "before" state exists only after this script
// adds html.kf-motion.
(() => {
  const root = document.documentElement;

  // Shared off-screen pause observer for ambient infinite loops (#how radar and #start bridge).
  const ambientSections = Array.from(document.querySelectorAll("#how, #start"));
  if (ambientSections.length && "IntersectionObserver" in window) {
    const visibleMap = new Map(ambientSections.map((el) => [el, false]));
    const syncAmbient = () => {
      ambientSections.forEach((el) => {
        const paused = !visibleMap.get(el) || document.hidden || reducedMotionQuery.matches;
        el.dataset.paused = String(paused);
      });
    };
    const ambientIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleMap.set(entry.target, entry.isIntersecting);
        }
        syncAmbient();
      },
      { threshold: 0.05 }
    );
    ambientSections.forEach((el) => ambientIo.observe(el));
    document.addEventListener("visibilitychange", syncAmbient);
    reducedMotionQuery.addEventListener?.("change", syncAmbient);
    syncAmbient();
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches || !("IntersectionObserver" in window)) return;
  root.classList.add("kf-motion");

  // The summary keeps the same height at both ends, even when a question wraps.
  document.querySelectorAll(".faq-item").forEach((details) => {
    const summary = details.querySelector("summary");
    const body = details.querySelector(":scope > p");
    if (!summary || !body || !details.animate) return;
    let height, fade;

    summary.addEventListener("click", (event) => {
      if (reduce.matches && !height) return;
      event.preventDefault();
      const close = details.open && !details.hasAttribute("data-closing");
      const before = details.getBoundingClientRect().height;
      const opacity = details.open ? getComputedStyle(body).opacity : "0";
      height?.cancel();
      fade?.cancel();
      details.toggleAttribute("data-closing", close);
      details.open = true;
      details.style.overflow = "hidden";
      const border = parseFloat(getComputedStyle(details).borderBottomWidth) || 0;
      const target = close ? summary.getBoundingClientRect().height + border : details.getBoundingClientRect().height;
      const options = {
        duration: reduce.matches ? 0 : close ? 190 : 240,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both"
      };
      height = details.animate([{ height: before + "px" }, { height: target + "px" }], options);
      fade = body.animate([{ opacity }, { opacity: close ? 0 : 1 }], { ...options, duration: close ? 130 : options.duration });
      const current = height;
      height.finished.then(() => {
        if (current !== height) return;
        details.open = !close;
        details.removeAttribute("data-closing");
        details.style.overflow = "";
        height.cancel();
        fade.cancel();
        height = fade = null;
      }, () => {});
    });
  });

  // What reveals, and which groups stagger (index -> 50ms steps, capped at 5).
  const single = [
    "#how .section-head",
    "#adapters .section-head",
    "#pricing .section-head",
    ".audience-home",
    ".audience-shop-head",
    ".plans",
    ".shop-includes",
    ".trial-copy",
    ".form-card",
    ".closing-stage",
    ".guide-hero .guide-title",
    ".geo-summary",
    ".roi-card",
  ];
  const staggered = [".channel-grid > .channel-card", ".guide-grid-3 > .guide-card"];

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-revealed", "");
        io.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
  );

  const mark = (el, i = 0) => {
    if (el.closest("#product")) return;
    el.setAttribute("data-reveal", "");
    if (i) el.style.setProperty("--reveal-i", String(i));
  };

  // Guide pages already carry data-reveal in their HTML; those join the same observer.
  single.forEach((sel) => document.querySelectorAll(sel).forEach((el) => mark(el)));
  staggered.forEach((sel) => {
    const parents = new Map();
    document.querySelectorAll(sel).forEach((el) => {
      const n = parents.get(el.parentElement) || 0;
      parents.set(el.parentElement, n + 1);
      mark(el, n);
    });
    // A staggered group reveals child by child; its wrapper stays put.
    parents.forEach((_, parent) => parent && parent.removeAttribute("data-reveal"));
  });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // #adapters lookup bar & inspector reveal with zero bottom cutoff alongside #adapters so they never stall at opacity 0.
  const lookupRevealEls = Array.from(document.querySelectorAll("#adapters .lookup-bar, #adapters .module-inspector"));
  if (lookupRevealEls.length) {
    lookupRevealEls.forEach((el, i) => mark(el, i));
    const lookupIo = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        lookupRevealEls.forEach((el) => el.setAttribute("data-revealed", ""));
        lookupIo.disconnect();
      },
      { rootMargin: "0px", threshold: 0 }
    );
    const adaptersSection = document.getElementById("adapters");
    if (adaptersSection) lookupIo.observe(adaptersSection);
    lookupRevealEls.forEach((el) => lookupIo.observe(el));
  }

  // The slider reads continuously. Only settle its result once the thumb is released.
  const rollTargets = document.querySelectorAll(
    "[data-ledger-move-total], [data-ledger-stay-total], [data-ledger-full-time], [data-ledger-kf-time]"
  );
  const rolls = new WeakMap();
  const roll = (el) => {
    if (!el?.animate || reducedMotionQuery.matches) return;
    rolls.get(el)?.cancel();
    rolls.set(el, el.animate(
      [
        { transform: "translateY(0.16em)", opacity: 0.68 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    ));
  };
  roiJobsInput?.addEventListener("change", () => roll(document.getElementById("roi-revenue")));
  const mo = new MutationObserver((records) => {
    const seen = new Set();
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (el && !seen.has(el)) {
        seen.add(el);
        roll(el);
      }
    }
  });
  rollTargets.forEach((el) => mo.observe(el, { childList: true, characterData: true, subtree: true }));
})();

// Keep each column’s original name while making the outcome selectable.
(() => {
  const table = document.querySelector("#compare table.compare");
  if (table?.tHead && table.tBodies[0]?.rows.length >= 3) {
    const heading = table.tHead.rows[0].cells;
    const scene = element("div", "decision-example");
    const illustration = element("div", "decision-symbol");
    illustration.setAttribute("aria-hidden", "true");
    for (const key of ["kitferry", "disk", "files"]) illustration.append(element("span", "symbol-" + key));
    const note = element("p", "decision-note");
    note.setAttribute("role", "status");
    const outcomes = [t("decision.kit"), t("decision.disk"), t("decision.files")].map(text => {
      const line = element("span", "", text);
      note.append(line);
      return line;
    });
    const buttons = Array.from(heading).slice(1).map((cell, i) => {
      const chip = element("button", "decision-choice");
      const name = element("span", "");
      name.append(...cell.childNodes);
      chip.append(name);
      chip.type = "button";
      chip.addEventListener("click", () => choose(i));
      cell.append(chip);
      return chip;
    });
    function choose(index) {
      if (buttons[index].getAttribute("aria-pressed") === "true") return;
      const first = !table.hasAttribute("data-method");
      table.dataset.method = String(index);
      scene.dataset.method = String(index);
      buttons.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
      outcomes.forEach((line, i) => line.setAttribute("aria-hidden", String(i !== index)));
      for (const row of table.rows) {
        for (let i = 1; i < row.cells.length; i++) row.cells[i].toggleAttribute("data-chosen", i === index + 1);
      }
      if (!first && !reducedMotionQuery.matches && note.animate) {
        note.getAnimations().forEach(a => a.cancel());
        note.animate([{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 210, easing: "ease-out" });
      }
    }
    scene.append(illustration, note);
    table.closest(".compare-scroll").before(scene);
    choose(0);
  }
})();
