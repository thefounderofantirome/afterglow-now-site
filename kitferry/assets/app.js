const cfg = window.KITFERRY_SITE_CONFIG || {};
const header = document.querySelector(".site-header");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");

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
      setButtonLabel(link, "Download for macOS");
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
const HERO_SCREENS = {
  selection: {
    base: "app-selection",
    title: "KitFerry · Choose what to move",
    alt: "KitFerry's Choose what to move screen for Arthur: Google Chrome and Microsoft Edge ticked, Firefox left unticked, Microsoft Office & Outlook and QuickBooks Desktop ticked, and 10 selected, 5.3 GB, with 8.3 GB of temporary files left out."
  },
  drive: {
    base: "app-drive",
    title: "KitFerry · Receive from old drive",
    alt: "KitFerry on the new PC reading Arthur's old drive at D:\\Users\\Arthur: Google Chrome, Microsoft Edge and OBS Studio ticked, Firefox left unticked, 10 selected, 5.3 GB, and a note that the original drive stays untouched."
  },
  lan: {
    base: "app-lan",
    title: "KitFerry · Pair the receiving PC",
    alt: "KitFerry's Pair the receiving PC screen: pairing code 482 915 for 10 selected, 5.3 GB, 6 apps that install automatically, and Waiting for the receiving PC."
  },
  cloud: {
    base: "app-cloud",
    title: "KitFerry · Cloud profiles",
    alt: "KitFerry's Cloud profiles connected to Northside PC Repair Vault: Arthur's saved setup, Ticket #4819 · ARTHUR-OLD, version 2 with 10 items and 5.3 GB, Firefox left out, ready to apply."
  },
  "report-handoff": {
    base: "report-handoff",
    title: "Northside PC Repair · Migration handoff report",
    alt: "Northside PC Repair's handoff report for ticket #4819, with a support QR code: 10 items now on this PC, 5.3 GB, and a Still to do list: install QuickBooks Desktop yourself, and sign in to Google Chrome, Microsoft Edge, Microsoft Office & Outlook and Slack."
  }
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
    const src = `./assets/screens/${info.base}-${theme}.webp`;
    front.src = src;
    if (back) back.src = src;
  }
  document.querySelectorAll("img[data-screen-base], img[data-screen-key]").forEach((img) => {
    const base = img.getAttribute("data-screen-base") || img.getAttribute("data-screen-key");
    if (base) {
      img.src = `./assets/screens/${base}-${theme}.webp`;
    }
  });
}

// Theme switcher (Light / Dark)
const savedTheme = localStorage.getItem("kitferry-site-theme");
if (savedTheme === "light" || savedTheme === "dark") {
  document.documentElement.setAttribute("data-theme", savedTheme);
}
syncRetinaImagesForTheme(getEffectiveTheme());

function toggleSiteTheme() {
  const next = getEffectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("kitferry-site-theme", next);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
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

// Section 2: #product. The real KitFerry app runs in two same-origin iframes (site/app-demo; the message protocol is
// documented at the top of src/renderer/demo/demoDesktop.ts): stacked in depth (old PC in front, new PC behind),
// opening into a diagonal stacked cascade for pairing and transfer. Under 900px or with reduced motion the same
// five steps show as real stills of the app instead.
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
  const liveQuery = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const mobileStillQuery = window.matchMedia("(max-width: 599px)");

  // Five rail steps over the app's six: Choose spans selection through Send choice, Pair lands right on the 6-digit code.
  const RAIL = [
    { seek: "scan", still: "scan", alt: "KitFerry on Arthur's old PC, checking each installed app" },
    { seek: "choose", still: "choose", alt: "KitFerry on Arthur's old PC with 10 apps and folders chosen, 5.3 GB to move" },
    { seek: "pair", still: "pair", alt: "KitFerry on Arthur's old PC showing the pairing code 482 915" },
    { seek: "transfer", still: "transfer", alt: "KitFerry sending Arthur's apps and folders to the new PC" },
    { seek: "done", still: "done", alt: "KitFerry on Arthur's old PC after the move: 1 transfer completed, verified" }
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

  const DEFAULT_STORY_SELECTION = { count: 10, bytes: 5656022016, mode: "personal", size: "5.3 GB" };

  let mode = "";
  let started = false;
  let inView = false;
  let nearView = false;
  let pendingSeek = -1;
  let gateWin = null;
  let gatePausedAutoplay = false;
  let railIndex = 1;
  let manualFocus = false;
  let lastPaintedP = "";
  let latestSelection = { ...DEFAULT_STORY_SELECTION };
  let lastBoxTop = null;
  let modeSwitching = false;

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
    const show = mode === "live" && factor > 1 && !anyVisitor() && active() && !gatePausedAutoplay;
    if (show) {
      timelapseBadge.textContent = `Time-lapse ${factor}\u00d7`;
      timelapseBadge.hidden = false;
    } else {
      timelapseBadge.hidden = true;
    }
  }

  function syncFrameInert(layout) {
    wins.forEach((w) => {
      if (!w.frame || !w.ready) return;
      w.frame.inert = layout === "handoff" ? false : !w.el.hasAttribute("data-front");
    });
  }

  function syncLayout() {
    if (!demoStage || mode !== "live") return;
    const prevLayout = demoStage.dataset.layout;
    const isHandoff = !manualFocus && railIndex >= 2;
    if (!manualFocus && !anyVisitor()) {
      if (prevLayout !== "handoff" && isHandoff && receiver) {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === receiver));
      } else if (prevLayout === "handoff" && !isHandoff && sender) {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === sender));
      }
    }
    const nextLayout = isHandoff
      ? "handoff"
      : receiver?.el.hasAttribute("data-front")
        ? "focus-receiver"
        : "focus-sender";
    if (prevLayout !== nextLayout) {
      demoStage.dataset.layout = nextLayout;
      if (gateWin) window.requestAnimationFrame(placeGate);
    }
    syncFrameInert(nextLayout);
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
      if (tryPickingBtn && !anyVisitor()) tryPickingBtn.hidden = false;
      syncTimelapse();
    }
  }

  function tick() {
    rafId = 0;
    paintRail();
    if (clock.running) rafId = window.requestAnimationFrame(tick);
  }

  function syncClock() {
    const run = mode === "live" && started && active() && !anyVisitor() && !gatePausedAutoplay && !anySeeking() && wins.some((w) => w.mode === "autoplay") && clockNow() < storyLength;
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
    const prevRail = railIndex;
    if (!anyVisitor() && prevRail < 2 && index >= 2) {
      manualFocus = false;
    }
    railIndex = index;
    lastPaintedP = "";
    railButtons.forEach((btn, i) => {
      if (i === index) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
      btn.toggleAttribute("data-past", i < index);
      if (i !== index) btn.style.removeProperty("--p");
    });
    if (mode === "live" && started) {
      const initial = anyVisitor() ? "1" : "0";
      railButtons[index]?.style.setProperty("--p", initial);
      lastPaintedP = initial;
      paintRail();
    }
    syncLayout();
  }

  function syncTools() {
    if (resumeAllBtn) resumeAllBtn.hidden = !(mode === "live" && anyVisitor());
    if (tryPickingBtn && anyVisitor()) tryPickingBtn.hidden = true;
  }

  function post(win, message) {
    if (!win.ready || !win.frame?.contentWindow) return;
    win.frame.contentWindow.postMessage({ kf: "demo", ...message }, origin);
  }

  function setPosterForStep(win, stepName) {
    if (!win?.poster) return;
    const theme = getEffectiveTheme();
    const base = `demo-${win.role}-${stepName}`;
    win.poster.setAttribute("data-screen-base", base);
    win.poster.src = `./assets/screens/${base}-${theme}.webp`;
  }

  function setWindowSeeking(win, on) {
    window.clearTimeout(win.seekTimer);
    win.seekTimer = 0;
    win.seeking = Boolean(on);
    if (on) {
      win.el.removeAttribute("data-live");
      win.seekTimer = window.setTimeout(() => {
        win.seeking = false;
        if (win.ready) win.el.setAttribute("data-live", "");
        syncClock();
      }, 2500);
    } else if (win.ready) {
      window.requestAnimationFrame(() => win.el.setAttribute("data-live", ""));
    }
    syncClock();
  }

  function loadFrames() {
    wins.forEach((win) => {
      if (win.frame || !win.view) return;
      const frame = document.createElement("iframe");
      frame.className = "demo-frame";
      frame.title = win.role === "sender" ? "KitFerry on Arthur's old PC" : "KitFerry on Arthur's new PC";
      frame.width = "960";
      frame.height = "624";
      frame.inert = true;
      frame.src = `${win.view.getAttribute("data-demo-src")}&theme=${getEffectiveTheme()}`;
      frame.addEventListener("focus", () => {
        if (demoStage?.dataset.layout === "handoff") {
          wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
        } else {
          raise(win, true);
        }
      });
      win.view.append(frame);
      win.frame = frame;
    });
  }

  function raise(win, byUser = false) {
    const changed = !win.el.hasAttribute("data-front");
    const leavingHandoff = demoStage?.dataset.layout === "handoff";
    if (byUser && (changed || leavingHandoff)) manualFocus = true;
    if (changed) {
      wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
      if (gateWin && gateWin !== win) closeGate(false, false);
    }
    syncLayout();
    if (anyVisitor()) {
      post(win, { type: "sync-step" });
    }
  }

  function leader() {
    if (anyVisitor()) {
      return wins.find((w) => w.el.hasAttribute("data-front")) || sender;
    }
    return sender;
  }

  function startStoryAt(stepIndex) {
    const firstColdChoose = !started && stepIndex === 1 && wins.every((w) => w.step === "choose");
    started = true;
    manualFocus = false;
    if (tryPickingBtn) tryPickingBtn.hidden = true;
    const step = RAIL[stepIndex].seek;
    const shouldPlay = active();
    wins.forEach((w) => {
      w.mode = "autoplay";
      w.timelapse = 1;
      if (firstColdChoose) {
        if (shouldPlay) post(w, { type: "start" });
      } else {
        setPosterForStep(w, RAIL[stepIndex].still);
        post(w, { type: "seek", step, play: shouldPlay });
      }
    });
    setClock(stepTimes[step]);
    resetFrontForStep(stepIndex);
    setRail(stepIndex);
    syncClock();
    syncTimelapse();
  }

  function maybeStart() {
    if (started || mode !== "live" || !active() || !wins.every((w) => w.ready)) return;
    const target = pendingSeek >= 0 ? pendingSeek : 1;
    pendingSeek = -1;
    startStoryAt(target);
  }

  // On screen the windows play; scrolled away or in a background tab they hold where they are.
  function onViewChange() {
    if (mode === "stills") {
      syncStillsTimer();
      return;
    }
    if (!started) {
      maybeStart();
      return;
    }
    wins.forEach((w) => {
      if (w.mode === "autoplay") post(w, { type: active() && !gatePausedAutoplay ? "start" : "pause" });
    });
    syncClock();
    syncTimelapse();
  }

  function keepWatching() {
    if (!anyVisitor()) return;
    manualFocus = false;
    gatePausedAutoplay = false;
    resetSelectionToDefault();
    if (tryPickingBtn) tryPickingBtn.hidden = true;
    const t = Math.round(clockNow());
    const targetRail = t < stepTimes.choose ? 0 : t < stepTimes.pair ? 1 : t < stepTimes.transfer ? 2 : t < stepTimes.done ? 3 : 4;
    wins.forEach((w) => {
      w.mode = "autoplay";
      post(w, { type: "resume", t });
    });
    setClock(t);
    resetFrontForStep(targetRail);
    setRail(targetRail);
    syncLayout();
    syncClock();
    syncTools();
    syncTimelapse();
  }

  function seekTo(index, opts = {}) {
    if (mode === "stills") {
      showStill(index, true);
      return;
    }
    closeGate(false, false, false);
    gatePausedAutoplay = false;
    manualFocus = false;
    if (!opts.visitor) resetSelectionToDefault();
    if (tryPickingBtn) tryPickingBtn.hidden = true;
    resetFrontForStep(index);
    setRail(index);
    if (!wins.every((w) => w.ready)) {
      pendingSeek = index;
      return;
    }
    started = true;
    const step = RAIL[index].seek;
    const shouldPlay = typeof opts.play === "boolean" ? opts.play : active();
    wins.forEach((w) => {
      setPosterForStep(w, RAIL[index].still);
      w.mode = opts.visitor ? "visitor" : "autoplay";
      w.timelapse = 1;
      post(w, { type: "seek", step, play: shouldPlay });
    });
    setClock(stepTimes[step]);
    if (opts.focusSender && sender) raise(sender, true);
    syncLayout();
    syncClock();
    syncTools();
    syncTimelapse();
  }

  function replay() {
    closeGate(false, false, false);
    gatePausedAutoplay = false;
    if (!wins.every((w) => w.ready)) return;
    started = true;
    manualFocus = false;
    resetSelectionToDefault();
    if (tryPickingBtn) tryPickingBtn.hidden = true;
    wins.forEach((w) => {
      setPosterForStep(w, "scan");
      w.mode = "autoplay";
      w.timelapse = 1;
      post(w, { type: "restart" });
    });
    raise(sender, false);
    setClock(0);
    setRail(0);
    syncLayout();
    syncClock();
    syncTools();
    syncTimelapse();
  }

  // The gate speaks for the app, with the visitor's own selection on this example PC.
  const unbreak = (text) => String(text || "").replace(/ /g, "\u00a0");
  function readyLine(selection) {
    const count = Number(selection?.count) || 0;
    if (!count) return "";
    const isShareable = selection?.mode === "studio_template";
    const meta = selection?.size
      ? ` (${unbreak(selection.size)}${isShareable ? " \u00b7 Shareable" : ""})`
      : isShareable
        ? " (Shareable)"
        : "";
    return count === 1
      ? `1 item${meta} ticked on this example PC.`
      : `${count} items${meta} ticked on this example PC.`;
  }

  function gateCopy(intent, selection) {
    const ready = readyLine(selection || latestSelection);
    const say = (title, body) => ({ title, body: body.trim() });
    switch (intent) {
      case "startPairing":
        return say("Pairing needs KitFerry on both PCs.", `${ready} Install KitFerry on your old PC and new PC; the old one shows a 6-digit code you type on the new one.`);
      case "exportBackup":
        return say("Saving a backup runs on your old PC.", `${ready} Install KitFerry on your old PC to save your own apps and folders into one encrypted .kitferry file for a USB stick.`);
      case "receiveFromPC":
        return say("Receiving needs KitFerry on both PCs.", `${readyLine(latestSelection)} Install KitFerry on both PCs, open Receive on the new one, and type the 6-digit code.`);
      case "chooseDrive":
      case "unlockBitLockerDrive":
        return say("Reading an old drive runs on your own PC.", "Install KitFerry on the new PC, connect the old drive by USB, and pick it under Old drive. KitFerry reads the drive without writing to it, BitLocker included.");
      case "chooseBackup":
        return say("Opening a backup needs your own .kitferry file.", "Install KitFerry on your old PC to save an encrypted .kitferry file, carry it over, and open it in KitFerry on the new PC.");
      case "addCustomFolder":
        return say("Adding a folder picks from your own disk.", "Install KitFerry on your old PC to pick any folder on your drive and include it with your apps.");
      case "rescan":
        return say("Scanning reads your own disk.", "Install KitFerry to run the free scan and see every app and folder on your PC, with sizes, before anything moves.");
      case "viewReport":
      case "saveReportPdf":
        return say("Reports come from a finished move on your PC.", "The report lists what moved, which apps to sign in to again, and anything still to do.");
      case "closeSourceApps":
        return say("Closing apps happens on your own PC.", "Before a real move, KitFerry lists the apps still holding files open and closes them when you say so.");
      case "rollbackItem":
        return say("Undo needs a finished move on your PC.", "Every restore keeps a restore point for each app, so you can undo just that one.");
      default:
        return say("This step needs KitFerry on your PC.", `${ready} Install KitFerry and this step runs for real.`);
    }
  }

  function resetGateDownloadButton() {
    const dl = gate?.querySelector("[data-demo-download]");
    if (!dl) return;
    dl.setAttribute("href", "#download");
    dl.setAttribute("data-download-kind", useMacDownload ? "macUniversalUrl" : "windowsInstallerUrl");
    dl.removeAttribute("data-demo-mailto-ready");
    setButtonLabel(dl, useMacDownload ? "Download for macOS" : "Download for Windows");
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
    const width = Math.min(500, Math.max(280, view.width - 16));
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
    if (!gatePausedAutoplay && !anyVisitor() && clockNow() < storyLength && wins.some((w) => w.mode === "autoplay")) {
      gatePausedAutoplay = true;
      wins.forEach((w) => {
        if (w.mode === "autoplay") post(w, { type: "pause" });
      });
      syncClock();
      syncTimelapse();
    }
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
    gateWin = win;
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
    const win = gateWin;
    const shouldRestartAutoplay = gatePausedAutoplay && resumeGateAutoplay && !anyVisitor() && active() && clockNow() < storyLength;
    gatePausedAutoplay = false;
    gateWin = null;
    gate.hidden = true;
    broadcastGateState(false);
    if (resume && anyVisitor()) {
      keepWatching();
    } else if (shouldRestartAutoplay) {
      wins.forEach((w) => {
        if (w.mode === "autoplay") post(w, { type: "start" });
      });
      syncClock();
      syncTimelapse();
    }
    const targetFocus = resume ? leader() : win;
    if (returnFocus && targetFocus?.frame && !targetFocus.frame.inert) {
      targetFocus.frame.focus({ preventScroll: true });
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
      syncFrameInert(demoStage?.dataset.layout || "focus-sender");
      if (win === receiver && anyVisitor()) {
        post(receiver, { type: "peer-selection", selection: latestSelection });
      }
      // The still under a live window is decoration now; the iframe carries the name.
      if (win.poster) win.poster.alt = "";
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => win.el.setAttribute("data-live", "")));
      if (started) {
        // A window that loads again after the story began joins it at the page's story time.
        win.mode = anyVisitor() ? "visitor" : "autoplay";
        post(win, win.mode === "visitor" ? { type: "pause" } : { type: "resume", t: Math.round(clockNow()) });
      } else {
        maybeStart();
      }
    } else if (data.type === "seeking") {
      setWindowSeeking(win, Boolean(data.on));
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
      const nextRail = RAIL_OF[data.step];
      if (win === sender && nextRail < 2 && demoStage?.dataset.layout === "handoff") {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === sender));
        if (mode === "live") setRail(nextRail);
      } else if (win === leader() && mode === "live") {
        setRail(nextRail);
      }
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
      gatePausedAutoplay = false;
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

  wins.forEach((win) => {
    win.el.addEventListener("transitionend", (e) => {
      if (e.target === win.el && e.propertyName === "transform" && gateWin) placeGate();
    });
    win.el.querySelector("[data-demo-raise]")?.addEventListener("click", () => {
      raise(win, true);
      win.frame?.focus({ preventScroll: true });
    });
    win.el.querySelector(".demo-bar")?.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, button")) return;
      if (demoStage?.dataset.layout === "handoff" && railIndex >= 3) {
        wins.forEach((w) => w.el.toggleAttribute("data-front", w === win));
        if (gateWin && gateWin !== win) closeGate(false, false);
        if (anyVisitor()) post(win, { type: "sync-step" });
      } else {
        raise(win, true);
      }
    });
  });

  gate?.querySelector("[data-demo-keep-watching]")?.addEventListener("click", () => closeGate(true, true));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !gateWin) return;
    if (modal && ((isNativeDialog && modal.open) || (!isNativeDialog && !modal.hidden))) return;
    e.preventDefault();
    closeGate(false, true);
  });

  resumeAllBtn?.addEventListener("click", () => {
    if (gateWin) closeGate(true, false);
    else keepWatching();
  });
  tryPickingBtn?.addEventListener("click", () => {
    seekTo(1, { play: false, visitor: true, focusSender: true });
    sender?.frame?.focus({ preventScroll: true });
  });
  demoRoot.querySelector("[data-demo-replay]")?.addEventListener("click", replay);

  railButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => seekTo(i));
    btn.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const j = (i + d + railButtons.length) % railButtons.length;
      railButtons[j].focus();
      seekTo(j);
    });
  });

  new MutationObserver(() => {
    const theme = getEffectiveTheme();
    wins.forEach((w) => post(w, { type: "theme", theme }));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Stills: the same five steps as real screenshots of the app, for phones and for reduced motion.
  let stillIndex = 1;
  let stillTimer = 0;
  let stillsAuto = false;

  function stillBaseFor(stillName) {
    return mobileStillQuery.matches ? `demo-sender-${stillName}-mobile` : `demo-sender-${stillName}`;
  }

  function showStill(index, byVisitor) {
    stillIndex = (index + RAIL.length) % RAIL.length;
    const step = RAIL[stillIndex];
    const theme = getEffectiveTheme();
    const base = stillBaseFor(step.still);
    if (sender.poster) {
      sender.poster.setAttribute("data-screen-base", base);
      sender.poster.src = `./assets/screens/${base}-${theme}.webp`;
      sender.poster.alt = step.alt;
    }
    setRail(stillIndex);
    if (byVisitor && stillsAuto) {
      stillsAuto = false;
      syncStillsTimer();
    }
    const next = RAIL[(stillIndex + 1) % RAIL.length];
    new Image().src = `./assets/screens/${stillBaseFor(next.still)}-${theme}.webp`;
  }

  function syncStillsTimer() {
    window.clearInterval(stillTimer);
    stillTimer = 0;
    if (mode === "stills" && stillsAuto && active()) {
      stillTimer = window.setInterval(() => showStill(stillIndex + 1, false), 4000);
    }
  }

  demoRoot.querySelector("[data-demo-prev]")?.addEventListener("click", () => showStill(stillIndex - 1, true));
  demoRoot.querySelector("[data-demo-next]")?.addEventListener("click", () => showStill(stillIndex + 1, true));
  if (sender.view) {
    let swipeFrom = null;
    sender.view.addEventListener("pointerdown", (e) => {
      if (mode !== "stills") {
        swipeFrom = null;
        return;
      }
      if (e.pointerType !== "touch") e.preventDefault();
      swipeFrom = e.clientX;
    });
    sender.view.addEventListener("pointerup", (e) => {
      if (swipeFrom === null) return;
      const dx = e.clientX - swipeFrom;
      swipeFrom = null;
      if (Math.abs(dx) > 40) showStill(stillIndex + (dx < 0 ? 1 : -1), true);
    });
    sender.view.addEventListener("pointercancel", () => {
      swipeFrom = null;
    });
  }

  // Phones can't install it, so the callout hands over a link to open on the PC.
  const copyBtn = demoRoot.querySelector("[data-demo-copy]");
  const copyStatus = demoRoot.querySelector("[data-demo-copy-status]");
  if (copyBtn) {
    let copyTimer = 0;
    copyBtn.addEventListener("click", async () => {
      const page = document.querySelector('link[rel="canonical"]')?.href || window.location.href.split("#")[0];
      const url = `${page}#download`;
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = false;
      }
      setButtonLabel(copyBtn, copied ? "Link copied" : url);
      if (copyStatus) copyStatus.textContent = copied ? "Download link copied" : "";
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        setButtonLabel(copyBtn, "Copy download link");
        if (copyStatus) copyStatus.textContent = "";
      }, copied ? 2400 : 8000);
    });
  }

  function recordStableBoxTop() {
    if (modeSwitching || !demoBox) return;
    lastBoxTop = demoBox.getBoundingClientRect().top;
  }
  window.addEventListener("scroll", recordStableBoxTop, { passive: true });

  function applyMode() {
    const next = liveQuery.matches && origin !== "null" ? "live" : "stills";
    if (next === mode) return;
    const prevMode = mode;
    const savedTop = prevMode ? lastBoxTop : null;
    modeSwitching = true;
    mode = next;
    demoRoot.setAttribute("data-mode", mode);
    if (mode === "live") {
      window.clearInterval(stillTimer);
      stillTimer = 0;
      if (nearView) loadFrames();
      setRail(RAIL_OF[leader().step] ?? railIndex);
      syncLayout();
      onViewChange();
    } else {
      closeGate(false, false);
      // Pause every window (including visitor-controlled ones) when collapsing into stills mode.
      wins.forEach((w) => post(w, { type: "pause" }));
      syncClock();
      syncTimelapse();
      stillsAuto = !reducedMotionQuery.matches;
      showStill(started ? railIndex : 1, false);
      syncStillsTimer();
    }
    syncTools();
    if (savedTop !== null && demoBox && savedTop > -300 && savedTop < window.innerHeight) {
      const afterTop = demoBox.getBoundingClientRect().top;
      const delta = afterTop - savedTop;
      if (Math.abs(delta) > 20) {
        window.scrollBy({ top: delta, behavior: "instant" });
      }
    }
    modeSwitching = false;
    recordStableBoxTop();
  }

  if ("IntersectionObserver" in window && demoBox) {
    new IntersectionObserver(
      (entries) => {
        nearView = entries.some((entry) => entry.isIntersecting);
        if (nearView && mode === "live") loadFrames();
      },
      { rootMargin: "900px 0px" }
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
  }
  document.addEventListener("visibilitychange", onViewChange);
  if (typeof ResizeObserver === "function" && demoBox) new ResizeObserver(placeGate).observe(demoBox);
  liveQuery.addEventListener?.("change", applyMode);
  mobileStillQuery.addEventListener?.("change", () => {
    if (mode === "stills") showStill(stillIndex, false);
  });
  applyMode();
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

  // The app's own formatBytes (src/renderer/features/workflow.ts): 1 GB = 2^30 bytes, at most one decimal.
  const formatBytes = (bytes) => {
    for (const [size, unit] of [[2 ** 30, "GB"], [2 ** 20, "MB"], [1024, "KB"]]) {
      if (bytes >= size) return `${Number((bytes / size).toFixed(1))}\u00a0${unit}`;
    }
    return `${bytes}\u00a0B`;
  };
  const formatSeconds = (seconds) => {
    const s = Math.round(seconds);
    if (s < 60) return `${s}\u00a0s`;
    const rest = s % 60;
    return rest ? `${Math.floor(s / 60)}\u00a0min ${rest}\u00a0s` : `${s / 60}\u00a0min`;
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
    setText(stayShare, `${total ? Math.round((stay / total) * 100) : 0}%`);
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
  fetch("./assets/example-pc.json")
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
        setText(row.querySelector("[data-ledger-row-stay]"), item.leftOutBytes > 0 ? String(item.leftOutSize).replace(/ /g, "\u00a0") : "nothing");
      });
      paintBars();
      syncLedger();
    })
    .catch(() => {});

  paintBars();
  syncLedger();
}

// Section 6: #adapters. "All your apps are on the list." Each card says honestly what it has: a ready rule that reinstalls the
// app, a ready rule for its settings only, or no rule, in which case the scan maps it on the visitor's own PC. Typed names
// that match nothing get that same third answer, with no paths invented for them.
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
    if (rect.top < topBound || rect.bottom > bottomBound) {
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
    auto: "Ready rule · installs automatically",
    autoWhenMatched: "Ready rule · installs when a Windows package exists",
    manual: "Ready rule · install the app yourself",
    files: "Ready rule · nothing to install",
    catalog: "Mapped on scan · installs automatically",
    scan: "Mapped when you scan"
  };

  // Ready rules with no card on the wall: built-in adapters (src/adapters/registry.mjs) and curated recipes
  // (src/server/brain/seedRecipes.json). [name, other names, state, what moves, what stays, optional customStatus]
  const MORE_RULES = [
    ["7-Zip", ["7zip"], "autoWhenMatched", "File manager and context-menu settings.", ""],
    ["Notepad++", [], "auto", "Preferences, recent files, shortcuts, macros and unsaved tabs.", ""],
    ["foobar2000", [], "autoWhenMatched", "Layout, components, playlists and DSP presets.", ""],
    ["Audacity", [], "auto", "Preferences, audio device choice and macros. Plugins reinstall from the list it gives you.", "Recovery scratch audio"],
    ["REAPER", [], "autoWhenMatched", "Settings, VST paths, actions, keymaps, FX chains and track templates.", ""],
    ["Inkscape", [], "autoWhenMatched", "Preferences, export paths, extensions and shortcuts.", ""],
    ["Everything", ["voidtools"], "auto", "Search preferences, bookmarks and filters.", "Its index, which rebuilds on the new PC"],
    ["ShareX", [], "autoWhenMatched", "Workflows, capture folder and hotkeys.", "Uploader sign-ins"],
    ["PowerToys", [], "autoWhenMatched", "FancyZones layouts, Keyboard Manager remaps and PowerToys Run settings.", ""],
    ["WinSCP", [], "autoWhenMatched", "Saved sessions and preferences.", ""],
    ["Voicemeeter", [], "autoWhenMatched", "Strip routing, macro buttons and saved profiles.", ""],
    ["Logitech G HUB", ["G HUB", "GHUB", "Logitech"], "auto", "Device DPI, lighting and macro profiles.", "GPU shader cache and the account sign-in"],
    ["AutoHotkey", ["AHK"], "autoWhenMatched", "Your scripts, the Lib folder and scripts that start with Windows.", ""],
    ["Ditto", [], "autoWhenMatched", "Clipboard history, groups, pinned clips and hotkeys.", ""],
    ["CapCut", [], "auto", "Draft projects, with media paths updated for the new PC.", "Render, preview and proxy caches"],
    ["Zen Browser", ["Zen"], "autoWhenMatched", "Every profile: bookmarks, workspaces, containers, settings and extensions.", "Disk and startup cache, plus saved passwords and cookies"],
    ["Dia", ["Dia Browser"], "autoWhenMatched", "Every profile: bookmarks, preferences and history.", "Cache, Code Cache, GPUCache, plus saved passwords and cookies"],
    ["Affinity", ["Affinity Photo", "Affinity Designer", "Affinity Publisher"], "autoWhenMatched", "Brushes, macros, assets, LUTs, studio presets and shortcuts.", "Autosave scratch files, crash reports"],
    ["Streamer.bot", [], "manual", "Actions, triggers, OBS WebSocket rules and backups.", "Logs"],
    ["VTube Studio", [], "manual", "Calibration, hotkeys, tracking presets and model bindings.", "Logs"],
    ["Waves Central", ["Waves"], "manual", "Preferences and plugin presets.", "The license file, which you return to the Waves cloud first"],
    ["iLok License Manager", ["iLok", "PACE"], "autoWhenMatched", "Nothing: iLok activations belong to the old PC, so the rule reminds you to activate again.", "The machine-bound activation"],
    ["Codex", ["OpenAI Codex"], "manual", "Configuration, sign-in session and custom skills.", "Temp files, logs, local backups and worktrees"],
    ["Microsoft Sticky Notes", ["Sticky Notes"], "manual", "Your pinned notes.", ""],
    ["WhatsApp Desktop", ["WhatsApp"], "manual", "Its app settings. You link WhatsApp again on the new PC.", "Cache, Logs, Temp, Media, CrashDumps"],
    ["iTerm2, Ghostty & Warp", ["iTerm", "Ghostty", "Warp"], "manual", "Color schemes, keybindings and profiles, on a Mac.", "Cache, logs, Crash Reports"],
    ["AdsPower, DICloak & Dolphin", ["Dolphin Anty", "antidetect"], "mixed", "Local workspace profiles, proxy settings and extension packs.", "Browser cache folders", "Ready rule · AdsPower installs automatically; install DICloak and Dolphin yourself"],
    ["LocalLow app data", ["LocalLow", "Unity"], "files", "Unity and VR saves, Java and peripheral app settings.", "Temp, Cache, CrashDumps, Logs and other cache folders"]
  ];

  // Other names visitors type for the apps on the wall.
  const ALIASES = {
    "QuickBooks Desktop": ["QuickBooks", "Intuit", "QuickBooks Pro", "QuickBooks Premier"],
    "Classic Outlook": ["Outlook"],
    "Microsoft 365": ["Office", "Word", "Excel", "PowerPoint", "Microsoft Word", "Microsoft Excel"],
    "VLC media player": ["VLC"],
    "KeePassXC": ["KeePass"],
    "Claude Desktop": ["Claude"],
    "FileZilla & PuTTY": ["FileZilla", "PuTTY", "SSH", "FTP"],
    "Desktop & Work Folders": ["Documents", "Downloads", "Pictures"],
    "Google Chrome": ["Chrome"],
    "Microsoft Edge": ["Edge"],
    "Mozilla Firefox": ["Firefox"],
    "Brave Browser": ["Brave"],
    "Adobe Premiere Pro": ["Premiere"],
    "DaVinci Resolve": ["Resolve"],
    "Ableton & FL Studio": ["Ableton Live", "FL"],
    "Stream Deck & Wave": ["Elgato", "Wave Link"],
    "Figma & Pro Fonts": ["Fonts"],
    "Visual Studio Code": ["VS Code", "VSCode"],
    "JetBrains IDEs": ["IntelliJ", "PyCharm", "WebStorm", "Rider", "GoLand", "CLion", "PhpStorm", "DataGrip"],
    "Git & OpenSSH": ["SSH"],
    "Terminal & WSL": ["Windows Terminal"],
    "Telegram Desktop": ["Telegram"],
    "WeChat Desktop": ["WeChat", "Weixin"],
    "Steam & Saves": ["Saved Games"],
    "Tailscale & VPNs": ["WireGuard", "VPN"],
    "Wi-Fi & Network Drives": ["WiFi", "Network drives", "Mapped drives"],
    "Sage 50 Accounting": ["Peachtree"],
    "Adobe Acrobat Pro": ["Acrobat"],
    "Zoom Workplace": ["Zoom"]
  };

  const norm = (text) => String(text || "").toLowerCase().replace(/[^a-z0-9+]+/g, "");
  const namesOf = (name, extra = []) => [name, ...name.split(/\s*(?:,|&)\s*/), ...extra].map(norm).filter(Boolean);

  const entries = [
    ...primaryCards.map((card) => {
      const name = card.getAttribute("data-app-name") || "";
      return {
        name,
        keys: namesOf(name, ALIASES[name]),
        rule: card.getAttribute("data-rule") || "scan",
        status: card.getAttribute("data-status") || "",
        moves: card.getAttribute("data-moves") || "",
        skips: card.getAttribute("data-skips") || "",
        note: card.getAttribute("data-note") || "",
        card
      };
    }),
    ...MORE_RULES.map(([name, extra, rule, moves, skips, customStatus = ""]) => ({
      name, keys: namesOf(name, extra), rule, status: customStatus || STATUS[rule], moves, skips, note: "", card: null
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
    const name = typedName || entry.name;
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
    if (movesLabel) movesLabel.textContent = listed ? "Moves" : "How it moves";
    if (movesEl) {
      movesEl.textContent = listed
        ? entry.moves
        : isCatalog
          ? entry.moves || `KitFerry installs ${name} automatically and finds its settings in your user folders and the registry with semantic 1:1 matching, showing what it found before anything moves.`
          : `No ready rule yet. The free scan checks your user folders and the registry for ${name} settings, and you review what it found before anything moves.`;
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
  function find(typed) {
    const q = norm(typed);
    if (!q) return null;
    const words = String(typed).split(/\s+/).map(norm).filter(Boolean);
    let best = null;
    let bestScore = 0;
    for (const entry of entries) {
      for (const key of entry.keys) {
        let score = 0;
        if (key === q) score = 3;
        else if (words.includes(key) || (q.length >= 3 && key.startsWith(q))) score = 2;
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
      show(entries[0]);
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

// Section 7: #after. Three parts of the finish, one real screen each: the per-app Undo, the sign-in list, the report.
const afterFigure = document.getElementById("after-figure");
if (afterFigure) {
  const afterTabs = Array.from(document.querySelectorAll("[data-after-shot]"));
  const afterCaption = afterFigure.querySelector("[data-after-caption]");
  const afterMark = afterFigure.querySelector(".after-mark");
  let markSwitchTimer = 0;
  let markSwitchRaf = 0;
  const CAPTIONS = {
    undo: "KitFerry · Restore complete",
    signin: "Handoff report · Still to do",
    report: "Handoff report · Ticket #4819"
  };
  if (afterMark) afterMark.dataset.mark = afterFigure.dataset.shot || "undo";
  const selectShot = (tab, focus = false) => {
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

  const syncRoiCalculator = () => {
    const min = Number(roiJobsInput.min) || 2;
    const max = Number(roiJobsInput.max) || 80;
    const jobs = Math.max(1, Number(roiJobsInput.value) || 18);
    const rate = getActiveRate();
    const monthlyCost = 149 / 3;
    const revenue = jobs * rate;
    const pct = `${((monthlyCost / revenue) * 100).toFixed(1)}%`;
    const perPc = `$${(monthlyCost / jobs).toFixed(2)} / PC`;
    const fillPct = `${Math.max(0, Math.min(100, ((jobs - min) / Math.max(1, max - min)) * 100)).toFixed(1)}%`;
    roiJobsInput.style.setProperty("--fill", fillPct);

    if (roiJobsVal) roiJobsVal.textContent = `${jobs} PCs / month`;
    if (roiCostPerPc) roiCostPerPc.textContent = perPc;
    if (roiMetricCaption) roiMetricCaption.textContent = `Shop & IT Pro ($149 / qtr) across ${jobs} jobs/mo`;
    if (roiRevenue) roiRevenue.textContent = `$${revenue.toLocaleString("en-US")} / mo`;
    if (roiCostPct) roiCostPct.textContent = pct;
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

// Modal helper supporting native <dialog> and legacy .modal-backdrop overlays
const modal = document.getElementById("action-modal");
const modalTitle = document.getElementById("modal-title");
const modalCopy = document.getElementById("modal-copy");
const modalPrimary = document.getElementById("modal-primary-link");
const modalCloseBtns = document.querySelectorAll("[data-close-modal]");
const isNativeDialog = typeof HTMLDialogElement !== "undefined" && modal instanceof HTMLDialogElement;

function closeModal() {
  if (!modal) return;
  if (isNativeDialog) {
    if (modal.open) modal.close();
  } else {
    modal.hidden = true;
  }
}

function openModal({ title, copy, href, ctaLabel }) {
  if (!modal || !modalTitle || !modalCopy || !modalPrimary) return;
  modalPrimary.onclick = null;
  modalTitle.textContent = title;
  modalCopy.textContent = copy;
  modalPrimary.href = href;
  setButtonLabel(modalPrimary, ctaLabel);
  if (isNativeDialog) {
    if (!modal.open) modal.showModal();
  } else {
    modal.hidden = false;
    modalPrimary.focus();
  }
}

modalCloseBtns.forEach((b) => {
  b.addEventListener("click", closeModal);
});

if (isNativeDialog && !("closedBy" in HTMLDialogElement.prototype)) {
  const outsideDialog = (e, dlg) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  modal.addEventListener("pointerdown", (e) => {
    pressedOutside = outsideDialog(e, modal);
  });
  modal.addEventListener("pointerup", (e) => {
    if (pressedOutside && outsideDialog(e, modal)) {
      modal.close();
    }
  });
} else if (!isNativeDialog && modal) {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) {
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
    const subject = encodeURIComponent(`Purchase ${label}`);
    openModal({
      title: label,
      copy: "Online card checkout is opening soon. Email us for a payment link, or start with the free trial to scan your PC and move one app.",
      href: `mailto:${cfg.salesEmail || "support@afterglow.now"}?subject=${subject}`,
      ctaLabel: "Email for a payment link"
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
      window.location.href = url;
      return;
    }
    const ver = cfg.productVersion || "1.1.0";
    const isMac = kind === "macUniversalUrl";
    const platformLabel = isMac ? "macOS" : "Windows 10 & 11";
    const email = cfg.supportEmail || "support@afterglow.now";
    const subject = encodeURIComponent(`KitFerry v${ver} for ${platformLabel} installer link`);
    const mailtoHref = `mailto:${email}?subject=${subject}`;

    // Inside #product ([data-demo]), never open the page <dialog> over the demo stage; resolve in place.
    const inDemo = btn.closest("[data-demo]");
    if (inDemo) {
      if (btn.hasAttribute("data-demo-mailto-ready")) return;
      e.preventDefault();
      const gateEl = btn.closest(".demo-gate");
      const noteEl = btn.closest(".demo-note");
      const downloadCopy = `The public download link is being published. Email ${email} for the current ${platformLabel} installer link.`;
      if (gateEl) {
        const titleEl = gateEl.querySelector(".demo-gate-title");
        const bodyEl = gateEl.querySelector(".demo-gate-body");
        if (titleEl) titleEl.textContent = `KitFerry v${ver} for ${platformLabel}`;
        if (bodyEl) bodyEl.textContent = downloadCopy;
        btn.setAttribute("href", mailtoHref);
        btn.setAttribute("data-demo-mailto-ready", "true");
        setButtonLabel(btn, "Email for installer link");
        return;
      }
      if (noteEl) {
        const titleEl = noteEl.querySelector(".demo-note-title");
        const bodyEl = noteEl.querySelector(".demo-note-body");
        if (titleEl) titleEl.textContent = `KitFerry v${ver} for ${platformLabel}`;
        if (bodyEl) bodyEl.textContent = downloadCopy;
        btn.setAttribute("href", mailtoHref);
        btn.setAttribute("data-demo-mailto-ready", "true");
        setButtonLabel(btn, "Email for installer link");
        return;
      }
      // Title-bar "Get KitFerry" link opens the in-window overlay card cleanly instead of silently triggering mailto:.
      if (typeof openDemoDownloadGate === "function") {
        const opened = openDemoDownloadGate(btn.closest("[data-demo-win]"), {
          title: `KitFerry v${ver} for ${platformLabel}`,
          body: downloadCopy,
          href: mailtoHref,
          ctaLabel: "Email for installer link"
        });
        if (opened) return;
      }
      window.location.href = mailtoHref;
      return;
    }

    e.preventDefault();
    const hasShopForm = Boolean(document.getElementById("bench-trial"));
    openModal({
      title: `KitFerry v${ver} for ${platformLabel}`,
      copy: hasShopForm
        ? `The public download link is being published. Email ${email} for the current ${platformLabel} installer link, or use the 7-day shop key form below if you run a repair shop.`
        : `The public download link is being published. Email ${email} for the current ${platformLabel} installer link.`,
      href: mailtoHref,
      ctaLabel: "Email for installer link"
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
      const subject = encodeURIComponent(`7-day shop key request: ${payload.shopName}`);
      const body = encodeURIComponent(
        `Shop or IT Team Name: ${payload.shopName}\nWork Email: ${payload.contactEmail}\nWebsite / Google Maps: ${payload.websiteOrMapsUrl}\nMonthly Migrations: ${payload.monthlyMigrations}`
      );
      const mailtoHref = `mailto:${cfg.salesEmail || "support@afterglow.now"}?subject=${subject}&body=${body}`;
      trialNoticeText.innerHTML = "";
      const span = document.createElement("span");
      span.textContent = "Email draft ready: ";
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
        `Request received (${data.requestId || "logged"}). Once we confirm your listing, we will email your 7-day Shop & IT Pro key to ${payload.contactEmail}.`;
      trialNotice.hidden = false;
      trialForm.reset();
    } catch {
      openPrefilledBenchMail(false);
    } finally {
      trialSubmit.disabled = false;
      setButtonLabel(trialSubmit, "Request 7-day shop key");
    }
  });
}

// Section 1: Non-Overlapping Live Transfer Orbit + Tactile Hover Tooltip Pill
const orbitStage = document.getElementById("orbit-stage");
if (orbitStage) {
  const apps = Array.from(orbitStage.querySelectorAll(".orbit-app"));
  const core = orbitStage.querySelector(".orbit-core");
  const tooltip = orbitStage.querySelector("[data-orbit-tooltip]");
  const card = {
    icon: orbitStage.querySelector("[data-transfer-icon]"),
    name: orbitStage.querySelector("[data-transfer-name]"),
    size: orbitStage.querySelector("[data-transfer-size]"),
    fill: orbitStage.querySelector("[data-transfer-fill]"),
    count: orbitStage.querySelector("[data-transfer-count]")
  };
  // The card counts the example PC's story items; the orbit shows eight of them, each with its place in the story.
  const storyTotal = Number(orbitStage.querySelector("[data-transfer-total]")?.textContent) || apps.length;
  let step = 1;
  let timer = 0;
  let visible = true;
  let activeFlyer = null;
  let hoveredTile = null;
  let tooltipRaf = 0;

  const updateTooltipPosition = () => {
    if (!tooltip || !hoveredTile || tooltip.hidden) return;
    const stageBox = orbitStage.getBoundingClientRect();
    const tileBox = hoveredTile.getBoundingClientRect();
    const ttWidth = tooltip.offsetWidth || 180;
    const ttHeight = tooltip.offsetHeight || 28;
    const rawX = tileBox.left - stageBox.left + tileBox.width / 2 - ttWidth / 2;
    const clampedX = Math.max(8, Math.min(stageBox.width - ttWidth - 8, rawX));
    const aboveY = tileBox.top - stageBox.top - ttHeight - 8;
    const finalY = aboveY >= 6 ? aboveY : tileBox.bottom - stageBox.top + 8;
    tooltip.style.transform = `translate3d(${Math.round(clampedX)}px, ${Math.round(finalY)}px, 0)`;
    if (hoveredTile) {
      tooltipRaf = window.requestAnimationFrame(updateTooltipPosition);
    }
  };

  const showTooltip = (app, tile) => {
    if (!tooltip) return;
    hoveredTile = tile;
    tooltip.textContent = `${app.dataset.name || ""} — ${app.dataset.size || ""}`;
    tooltip.hidden = false;
    window.cancelAnimationFrame(tooltipRaf);
    updateTooltipPosition();
  };

  const hideTooltip = () => {
    hoveredTile = null;
    window.cancelAnimationFrame(tooltipRaf);
    if (tooltip) tooltip.hidden = true;
  };

  const showOnCard = (app, moved) => {
    const img = app.querySelector("img");
    if (card.icon && img) {
      card.icon.src = img.getAttribute("src") || "";
      card.icon.classList.toggle("app-ink", img.classList.contains("app-ink"));
    }
    if (card.name) card.name.textContent = app.dataset.name || "";
    if (card.size) card.size.textContent = app.dataset.size || "";
    if (card.count) card.count.textContent = String(moved);
    if (card.fill) card.fill.style.width = `${(moved / storyTotal) * 100}%`;
  };

  const triggerCoreArrival = () => {
    if (!core) return;
    core.classList.add("is-docked");
    core.dataset.pulse = "true";
    window.setTimeout(() => {
      core.classList.remove("is-docked");
      core.dataset.pulse = "false";
    }, 320);
  };

  const dockIndex = (targetIdx) => {
    const idx = ((targetIdx % apps.length) + apps.length) % apps.length;
    const app = apps[idx];
    const tile = app?.querySelector(".orbit-tile");
    const moved = Number(app?.dataset.story) || idx + 1;
    step = idx + 1;
    if (!app || !tile || !core) return;

    if (reducedMotionQuery.matches || typeof tile.animate !== "function") {
      showOnCard(app, moved);
      return;
    }

    if (activeFlyer) {
      activeFlyer.remove();
      activeFlyer = null;
    }

    const stageBox = orbitStage.getBoundingClientRect();
    const scale = stageBox.width / (orbitStage.offsetWidth || 1) || 1;
    const from = tile.getBoundingClientRect();
    const to = core.getBoundingClientRect();
    const x0 = (from.left - stageBox.left) / scale;
    const y0 = (from.top - stageBox.top) / scale;
    const x1 = (to.left + to.width / 2 - stageBox.left) / scale - from.width / scale / 2;
    const y1 = (to.top + to.height / 2 - stageBox.top) / scale - from.height / scale / 2;
    const mx = (x0 + x1) / 2 + (y1 - y0) * 0.24;
    const my = (y0 + y1) / 2 - (x1 - x0) * 0.24;

    const flyer = document.createElement("span");
    flyer.className = "orbit-flyer";
    flyer.style.width = `${from.width / scale}px`;
    flyer.style.height = `${from.height / scale}px`;
    const iconClone = tile.querySelector("img")?.cloneNode(true);
    if (iconClone) flyer.append(iconClone);
    orbitStage.append(flyer);
    activeFlyer = flyer;
    tile.dataset.docking = "true";

    const anim = flyer.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 },
        { transform: `translate(${mx}px, ${my}px) scale(0.92)`, opacity: 1, offset: 0.54 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.46)`, opacity: 0 }
      ],
      { duration: 840, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" }
    );

    anim.onfinish = () => {
      if (activeFlyer === flyer) activeFlyer = null;
      flyer.remove();
      triggerCoreArrival();
      showOnCard(app, moved);
      window.setTimeout(() => {
        delete tile.dataset.docking;
      }, 1100);
    };
  };

  const syncOrbitRunning = () => {
    const paused = !visible || document.hidden || reducedMotionQuery.matches;
    orbitStage.dataset.paused = String(paused);
    window.clearTimeout(timer);
    if (paused) {
      hideTooltip();
      return;
    }
    timer = window.setTimeout(() => {
      dockIndex(step);
      syncOrbitRunning();
    }, 2600);
  };

  apps.forEach((app, idx) => {
    const tile = app.querySelector(".orbit-tile");
    if (!tile) return;
    tile.addEventListener("mouseenter", () => {
      showTooltip(app, tile);
      window.clearTimeout(timer);
      dockIndex(idx);
      syncOrbitRunning();
    });
    tile.addEventListener("mouseleave", hideTooltip);
    tile.addEventListener("click", () => {
      window.clearTimeout(timer);
      dockIndex(idx);
      syncOrbitRunning();
    });
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
        syncOrbitRunning();
      },
      { threshold: 0.18 }
    ).observe(orbitStage);
  }
  document.addEventListener("visibilitychange", syncOrbitRunning);
  reducedMotionQuery.addEventListener?.("change", syncOrbitRunning);
  syncOrbitRunning();
}

// Art pass: scroll reveal, number roll, range fill. No dependencies.
// Gate: never runs under prefers-reduced-motion, and the hidden "before" state exists only after this script
// adds html.kf-motion.
(() => {
  const root = document.documentElement;

  // Range inputs show their filled share (static styling, runs in every mode).
  document.querySelectorAll('.roi-controls input[type="range"]').forEach((input) => {
    const sync = () => {
      const min = Number(input.min) || 0;
      const max = Number(input.max) || 100;
      input.style.setProperty("--fill", `${((Number(input.value) - min) / (max - min)) * 100}%`);
    };
    input.addEventListener("input", sync);
    sync();
  });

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
  const staggered = [".channel-grid > .channel-card", ".plans > .plan", ".faq-list > .faq-item", ".guide-grid-3 > .guide-card"];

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

  // Number roll: when a live figure changes, the new value rises 0.2em and sharpens in 320ms.
  const rollTargets = document.querySelectorAll(
    "[data-transfer-count], [data-ledger-move-total], [data-ledger-stay-total], [data-ledger-full-time], [data-ledger-kf-time], #roi-revenue, #roi-jobs-val"
  );
  const roll = (el) => {
    if (typeof el.animate !== "function") return;
    el.animate(
      [
        { transform: "translateY(0.2em)", opacity: 0.25 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  };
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
