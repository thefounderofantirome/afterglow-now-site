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
const SITE_LANGS = ["en", "zh-CN", "zh-TW", "ja", "ko", "de", "es"];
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
  link.addEventListener("click", () => writeStored(LANG_CHOICE_KEY, link.getAttribute("data-lang-link") || ""));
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
  const stepTimes = { scan: 0, choose: 1200, send: 6800, pair: 9000, transfer: 13500, done: 23700 };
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
      if (w.frame) w.frame.inert = !interactive || background || !w.ready || w.seeking;
      if (w.expand) {
        w.expand.ariaLabel = t(expanded ? "tour.collapse" : "tour.enlarge");
        w.expand.title = w.expand.ariaLabel;
        w.expand.setAttribute("aria-expanded", String(expanded));
      }
    });
    if (moveFocus) front.expand?.focus({ preventScroll: true });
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
    const share = Math.max(0, Math.min(1, (now - from) / Math.max(1, to - from)));
    const formatted = share.toFixed(3);
    if (formatted !== lastPaintedP) {
      btn.style.setProperty("--p", formatted);
      lastPaintedP = formatted;
    }
    if (now >= storyLength) {
      setClock(storyLength);
      clock.running = false;
      // Each iframe's DemoStory.run() pauses itself once its final resting DOM frame lands (Sent / 92%).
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
    const playing = canPlay() && clockNow() < storyLength;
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
  }

  function syncTools() {
    const finished = clockNow() >= storyLength;
    const watching = mode === "live" && !anyVisitor();
    const playing = watching && !userPaused && !gateWin && !finished;
    playBtn.toggleAttribute("data-playing", playing);
    playBtn.ariaLabel = !watching ? resumeAllBtn.textContent : finished ? replayBtn.ariaLabel : t(playing ? "orbitPause" : "orbitPlay");
    playBtn.title = playBtn.ariaLabel;
    resumeAllBtn.hidden = !anyVisitor();
    tryPickingBtn.hidden = !watching || (!compactQuery.matches && !finished);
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

  function usePosters() {
    window.clearTimeout(readyTimer);
    closeGate(false, false, false);
    mode = "stills";
    demoRoot.dataset.mode = mode;
    wins.forEach((win) => {
      window.clearTimeout(win.seekTimer);
      win.frame?.remove();
      win.frame = null;
      win.ready = false;
      win.seeking = false;
      win.el.removeAttribute("data-live");
      setPosterForStep(win, RAIL[railIndex].still);
    });
    setRail(railIndex);
    syncPlayback();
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
    readyTimer = window.setTimeout(usePosters, 15000);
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
    if (mode !== "live") return;
    if (!wins.every((w) => w.ready) || anySeeking()) {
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
    const top = demoBox.getBoundingClientRect().top;
    const limit = (header?.getBoundingClientRect().bottom || 0) + 12;
    if (top < limit - 10) {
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
    if (data.type === "ready") {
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
      if (win === leader()) setRail(nextRail);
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
    btn.addEventListener("click", () => {
      seekTo(i);
      revealStage();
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
      revealStage();
      const device = button.dataset.device;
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
    if (anyVisitor()) return keepWatching();
    if (clockNow() >= storyLength) return replay();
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
  const resetBtn = document.getElementById("ledger-reset");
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
  fetch(`${SITE_ROOT}assets/example-pc.json`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.items)) return;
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
      if (afterFigure) mountReceipt(data, rows);
    })
    .catch(() => {})
    .finally(() => {
      if (!afterFigure) return;
      delete afterFigure.dataset.preparing;
      if (!afterFigure.hasAttribute("data-receipt")) afterFigure.querySelector(".receipt-hint")?.remove();
    });

  paintBars();
  syncLedger();
}

// Section 6: #adapters. "All your apps are on the list." Clicking a card or typing any app name shows how it installs and what moves.
const appWall = document.getElementById("app-wall");
if (appWall) {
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

// The guides and the receipt share the uncropped, localized product captures.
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
  const zoom = element("button", "btn btn-secondary", t("tour.zoom"));
  zoom.dataset.screenZoom = "";
  zoom.setAttribute("aria-pressed", "false");
  const close = element("button", "viewer-close");
  close.ariaLabel = t("tour.close");
  close.autofocus = true;
  const viewport = element("div", "viewer-scroll");
  viewport.tabIndex = 0;
  const full = new Image();
  full.alt = image.alt;
  zoom.disabled = true;
  full.addEventListener("load", () => { zoom.disabled = false; });
  full.addEventListener("error", () => {
    full.hidden = true;
    viewport.append(element("p", "viewer-alt", full.alt));
  });
  full.src = image.src;
  full.draggable = false;
  const toggleZoom = (event) => {
    if (zoom.disabled) return;
    const box = full.getBoundingClientRect();
    const tapped = event.currentTarget === full;
    const x = tapped && box.width ? (event.clientX - box.left) / box.width : 0.5;
    const y = tapped && box.height ? (event.clientY - box.top) / box.height : 0.5;
    const readable = Math.max(full.naturalWidth / 2, Math.min(full.naturalWidth, box.width * 1.75));
    full.style.setProperty("--viewer-width", `${readable}px`);
    const expanded = dialog.toggleAttribute("data-zoom");
    zoom.setAttribute("aria-pressed", String(expanded));
    zoom.textContent = t(expanded ? "tour.fit" : "tour.zoom");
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
  zoom.addEventListener("click", toggleZoom);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    dialog.remove();
    trigger.focus({ preventScroll: true });
  }, { once: true });
  tools.append(zoom, close);
  viewport.append(full);
  dialog.append(tools, viewport);
  document.body.append(dialog);
  dialog.showModal();
}

function addScreenButton(parent, getImage) {
  const button = element("button", "screen-open");
  button.type = "button";
  button.dataset.screenOpen = "";
  button.setAttribute("aria-haspopup", "dialog");
  button.ariaLabel = t("tour.enlarge");
  button.title = button.ariaLabel;
  button.addEventListener("click", () => openScreen(getImage(), button));
  parent.append(button);
  return button;
}

document.querySelectorAll(".guide-screen-frame").forEach((frame) => {
  const img = frame.querySelector("img");
  if (img) addScreenButton(frame, () => img);
});

// The finish stays independent of the embedded app. Every action here is reversible.
// Keep the example undo and sign-in list local to this section. The transfer ledger
// supplies the localized names and artwork, the story supplies membership and sizes.
function mountReceipt(data, rows) {
  const items = data.items.filter((item) => item.inStory);
  const accounts = items.filter((item) => item.requiresSignIn && !item.needsManualAppInstall);
  const sources = new Map(rows.map((row) => [row.dataset.item, row]));
  if (!items.length || !accounts.length || !items.every((item) => sources.has(item.id))) return;
  const nameOf = (item) => sources.get(item.id).querySelector(".ledger-name").textContent;
  const iconOf = (item) => sources.get(item.id).querySelector(".ledger-pick img").cloneNode();
  const head = afterFigure.querySelector(".after-bar");
  const panel = element("div", "receipt");
  const summary = element("div", "receipt-summary");
  const status = element("div", "receipt-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  const size = element("strong", "receipt-size");
  size.dataset.receiptSize = "";
  const progress = element("strong", "receipt-checks");
  const label = element("span", "receipt-label", t("tour.onPC"));
  const accountLabel = element("span", "receipt-account-label", t("tour.signedIn"));
  status.append(label, size, accountLabel, progress);
  const dock = element("div", "receipt-dock");
  const list = element("div", "receipt-list");
  list.setAttribute("role", "group");
  list.ariaLabel = t("tour.undoHelp");
  const checklist = element("div", "receipt-signins");
  const undone = new Set();
  const checked = new Set();
  const tiles = new Map();
  const updateTotal = () => {
    const remaining = items.reduce((sum, item) => sum + (undone.has(item.id) ? 0 : item.moveBytes), 0);
    size.textContent = formatBytes(remaining);
  };
  const updateProgress = () => {
    progress.textContent = `${checked.size} / ${accounts.length}`;
  };
  // Lead with the app that needs a manual install in the original report.
  const ordered = [...items].sort((a, b) => Number(b.needsManualAppInstall) - Number(a.needsManualAppInstall));
  for (const item of ordered) {
    const tile = element("button", "receipt-tile");
    tile.type = "button";
    tile.dataset.receiptItem = item.id;
    tile.ariaLabel = nameOf(item);
    tile.title = tile.ariaLabel;
    tile.toggleAttribute("data-account", accounts.includes(item));
    tile.append(iconOf(item));
    dock.append(tile);
    tiles.set(item.id, tile);
    const row = element("div", "receipt-entry");
    const name = nameOf(item);
    const button = element("button", "receipt-undo");
    button.type = "button";
    button.dataset.undoItem = item.id;
    tile.addEventListener("click", () => {
      const signingIn = afterFigure.dataset.shot === "signin";
      const target = signingIn ? checklist.querySelector(`[data-account-id="${item.id}"]`) : button;
      if (!target) return;
      if (!signingIn) {
        const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollBy({ top: offset - (list.clientHeight - row.offsetHeight) / 2, behavior: reducedMotionQuery.matches ? "instant" : "smooth" });
      }
      target.focus({ preventScroll: true });
      if (signingIn) target.click();
      else if (!reducedMotionQuery.matches && row.animate) {
        row.getAnimations().forEach((anim) => anim.cancel());
        row.animate([{ backgroundColor: "var(--accent-soft)" }, { backgroundColor: "transparent" }], { duration: 760 });
      }
    });
    const render = () => {
      const off = undone.has(item.id);
      row.toggleAttribute("data-undone", off);
      tile.toggleAttribute("data-undone", off);
      button.textContent = t(off ? "tour.restore" : "tour.undo");
      button.ariaLabel = `${button.textContent} · ${name}`;
      button.setAttribute("aria-pressed", String(off));
    };
    button.addEventListener("click", () => {
      if (!undone.delete(item.id)) undone.add(item.id);
      render();
      updateTotal();
    });
    row.append(iconOf(item), element("span", "receipt-name", name), element("span", "receipt-weight", formatBytes(item.moveBytes)), button);
    list.append(row);
    render();
  }
  for (const item of accounts) {
    const row = element("label", "receipt-entry");
    const box = element("input", "receipt-box");
    box.type = "checkbox";
    box.dataset.accountId = item.id;
    box.addEventListener("change", () => {
      if (box.checked) checked.add(item.id);
      else checked.delete(item.id);
      tiles.get(item.id).toggleAttribute("data-checked", box.checked);
      updateProgress();
    });
    row.append(iconOf(item), element("span", "receipt-name", nameOf(item)), box);
    checklist.append(row);
  }
  updateTotal();
  updateProgress();
  summary.append(status, dock);
  panel.append(summary, list, checklist);
  head.after(panel);
  afterFigure.dataset.receipt = data.newPc.hostname;
  afterFigure.dispatchEvent(new Event("receiptchange"));
}

function afterScreen() {
  const key = afterFigure.dataset.shot === "undo" ? "undo" : "report";
  return afterFigure.querySelector(`[data-after-img="${key}"]`);
}

const afterFigure = document.getElementById("after-figure");
if (afterFigure) {
  const afterTabs = Array.from(document.querySelectorAll("[data-after-shot]"));
  const afterCaption = afterFigure.querySelector("[data-after-caption]");
  const afterMark = afterFigure.querySelector(".after-mark");
  const reportImage = afterFigure.querySelector('[data-after-img="report"]');
  // Hidden lazy images receive no intersection events, even when the receipt is fully visible.
  const prepareScreens = () => {
    afterFigure.querySelectorAll("[data-after-img]").forEach((image) => { image.loading = "eager"; });
  };
  if ("IntersectionObserver" in window) {
    const images = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      prepareScreens();
      images.disconnect();
    }, { rootMargin: "400px 0px" });
    images.observe(afterFigure);
  } else prepareScreens();
  const open = addScreenButton(afterFigure.querySelector(".after-bar"), afterScreen);
  afterFigure.dataset.preparing = "";
  const caption = afterFigure.querySelector(".after-caption");
  const hint = element("span", "receipt-hint");
  const original = element("button", "receipt-original");
  original.type = "button";
  original.setAttribute("aria-haspopup", "dialog");
  original.addEventListener("click", () => openScreen(afterScreen(), original));
  const pdf = element("a", "receipt-pdf", `${t("tour.openReport")} (PDF)`);
  pdf.href = `${SITE_ROOT}assets/screens/${PAGE_LANG === "en" ? "" : `${PAGE_LANG}/`}KitFerry-4819.pdf`;
  pdf.target = "_blank";
  pdf.rel = "noopener";
  caption.replaceChildren(hint, pdf, original);
  original.textContent = t("tour.view");
  const syncReceipt = () => {
    const { shot, receipt } = afterFigure.dataset;
    if (receipt && shot !== "report") afterCaption.textContent = `${t("tour.example")} · ${receipt}`;
    hint.textContent = shot === "report" ? "" : t(shot === "signin" ? "tour.signinHelp" : "tour.undoHelp");
    pdf.hidden = shot !== "report";
  };
  afterFigure.addEventListener("receiptchange", syncReceipt);
  syncReceipt();
  const list = document.querySelector(".after-list");
  const stacked = window.matchMedia("(max-width: 1060px)");
  const orient = () => list.setAttribute("aria-orientation", stacked.matches ? "horizontal" : "vertical");
  orient();
  stacked.addEventListener?.("change", orient);
  const finePrint = element("div", "after-descriptions");
  afterFigure.after(finePrint);
  list.dataset.enhanced = "";
  afterTabs.forEach((tab) => {
    const title = tab.querySelector("strong");
    const label = element("span", "after-short", t(`tour.${tab.dataset.afterShot}`));
    const detail = element("span", "after-detail");
    const body = element("span", "after-body");
    body.append(...Array.from(tab.childNodes).filter((node) => node !== title));
    detail.append(body);
    tab.append(label, detail);
    const text = body.cloneNode(true);
    text.dataset.description = tab.dataset.afterShot;
    finePrint.append(text);
  });
  afterFigure.querySelector(".after-view").addEventListener("click", () => open.click());
  let markSwitchTimer = 0;
  let markSwitchRaf = 0;
  const CAPTIONS = {
    undo: t("afterCaptions.undo"),
    signin: t("afterCaptions.signin"),
    report: t("afterCaptions.report")
  };
  if (afterMark) afterMark.dataset.mark = afterFigure.dataset.shot || "undo";
  let requested = null;
  const selectShot = async (tab, focus = false) => {
    requested = tab;
    if (tab.dataset.afterShot === "report" && !reportImage.complete && reportImage.decode) {
      prepareScreens();
      afterFigure.setAttribute("aria-busy", "true");
      // A failed preview still leaves the full, printable report available.
      await reportImage.decode().catch(() => {});
      if (requested !== tab) return;
    }
    afterFigure.removeAttribute("aria-busy");
    const prevShot = afterFigure.dataset.shot || "undo";
    afterTabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    const shot = tab.getAttribute("data-after-shot") || "undo";
    afterFigure.dataset.shot = shot;
    afterFigure.setAttribute("aria-labelledby", tab.id);
    if (afterCaption) afterCaption.textContent = CAPTIONS[shot] || "";
    syncReceipt();
    if (shot !== prevShot && !reducedMotionQuery.matches) {
      const surface = afterFigure.querySelector(shot === "report" ? ".after-view" : ".receipt");
      if (surface?.animate) {
        surface.getAnimations().forEach((anim) => anim.cancel());
        surface.animate(
          [{ opacity: 0.45, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
          { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      }
    }
    if (afterMark && shot !== prevShot) {
      window.clearTimeout(markSwitchTimer);
      window.cancelAnimationFrame(markSwitchRaf);
      if (reducedMotionQuery.matches) {
        afterMark.dataset.mark = shot;
        delete afterFigure.dataset.markSwitching;
      } else {
        afterFigure.dataset.markSwitching = "true";
        markSwitchTimer = window.setTimeout(() => {
          afterMark.dataset.mark = shot;
          markSwitchRaf = window.requestAnimationFrame(() => {
            delete afterFigure.dataset.markSwitching;
          });
        }, 100);
      }
    }
    if (focus) tab.focus();
  };
  afterTabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectShot(tab));
    tab.addEventListener("keydown", (e) => {
      const last = afterTabs.length - 1;
      const next =
        e.key === "ArrowDown" || e.key === "ArrowRight" ? (i + 1) % afterTabs.length
        : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (i - 1 + afterTabs.length) % afterTabs.length
        : e.key === "Home" ? 0
        : e.key === "End" ? last
        : -1;
      if (next < 0) return;
      e.preventDefault();
      selectShot(afterTabs[next], true);
    });
  });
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
    const isShopPlan = Boolean(basePlan && basePlan !== "personal_30d");
    const hasInstaller = Boolean(cfg.downloads && (cfg.downloads.windowsInstallerUrl || cfg.downloads.macUniversalUrl));
    const copy = isShopPlan
      ? t("modals.shopCheckoutOpeningSoon", { email })
      : t(hasInstaller ? "modals.checkoutOpeningSoon" : "modals.checkoutOpeningSoonNoDownload", { email });
    openModal({
      title: label,
      copy,
      href: `mailto:${email}?subject=${subject}`,
      ctaLabel: t("modals.emailForPaymentLink")
    });
  });
});

// Download triggers
document.querySelectorAll("[data-download-kind]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const rawKind = btn.getAttribute("data-download-kind");
    const kind = rawKind === "macUniversalUrl" && !hasMacDownload ? "windowsInstallerUrl" : rawKind;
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
    } catch {
      openPrefilledBenchMail(false);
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

  // Progressive-enhancement WAAPI disclosure choreography for #faq .faq-item (reversible mid-flight; native <details> without JS).
  document.querySelectorAll(".faq-item").forEach((details) => {
    const summary = details.querySelector("summary");
    const body = details.querySelector(":scope > p");
    if (!summary || !body) return;
    let state = "idle";
    let boxAnim = null;
    let bodyAnim = null;
    let token = 0;

    summary.addEventListener("click", (e) => {
      if (reduce.matches || typeof details.animate !== "function") return;
      e.preventDefault();

      const borderBottom = Number.parseFloat(getComputedStyle(details).borderBottomWidth) || 0;
      const startHeight = details.getBoundingClientRect().height;
      const currentBodyOpacity = details.open
        ? Number.parseFloat(getComputedStyle(body).opacity) || 0
        : 0;

      const myToken = ++token;
      boxAnim?.cancel();
      bodyAnim?.cancel();

      const shouldCollapse = details.open && state !== "collapsing";

      if (shouldCollapse) {
        state = "collapsing";
        details.dataset.closing = "true";
        const endHeight = summary.getBoundingClientRect().height + borderBottom;
        details.style.overflow = "hidden";
        bodyAnim = body.animate(
          [
            { opacity: currentBodyOpacity, transform: "none" },
            { opacity: 0, transform: "translateY(-3px)" }
          ],
          { duration: 110, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" }
        );
        boxAnim = details.animate(
          [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
          { duration: 170, easing: "cubic-bezier(0.2, 0, 0, 1)" }
        );
        boxAnim.onfinish = () => {
          if (token !== myToken) return;
          details.open = false;
          delete details.dataset.closing;
          details.style.overflow = "";
          bodyAnim?.cancel();
          bodyAnim = null;
          boxAnim = null;
          state = "idle";
        };
      } else {
        state = "expanding";
        delete details.dataset.closing;
        details.open = true;
        details.style.overflow = "hidden";
        const endHeight = details.scrollHeight + borderBottom;
        boxAnim = details.animate(
          [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
        bodyAnim = body.animate(
          [
            { opacity: currentBodyOpacity, transform: "translateY(-4px)" },
            { opacity: 1, transform: "none" }
          ],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" }
        );
        boxAnim.onfinish = () => {
          if (token !== myToken) return;
          details.style.overflow = "";
          bodyAnim?.cancel();
          bodyAnim = null;
          boxAnim = null;
          state = "idle";
        };
      }
    });
  });

  // What reveals, and which groups stagger (index -> 50ms steps, capped at 5).
  const single = [
    "main .section-head",
    ".faq-head",
    ".sieve-stat",
    ".ledger",
    ".sieve-foot",
    ".compare-scroll, .compare-wrap",
    ".audience-home",
    ".audience-shop-head",
    ".plans",
    ".shop-includes",
    ".after-copy",
    ".after-shot",
    ".trial-copy",
    ".form-card",
    ".closing-stage",
    ".guide-hero .guide-title",
    ".geo-summary",
    ".roi-card",
  ];
  const staggered = [".channel-grid > .channel-card", ".faq-list > .faq-item", ".guide-grid-3 > .guide-card"];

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
