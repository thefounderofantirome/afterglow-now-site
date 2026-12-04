const cfg = window.KITFERRY_SITE_CONFIG || {};
const header = document.querySelector(".site-header");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");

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

// While the dark chapter runs under the bar, the bar wears that chapter's tokens.
const darkChapters = Array.from(document.querySelectorAll("main .section-dark"));

function syncScrollHeader() {
  if (!header) return;
  const barMid = header.offsetHeight / 2;
  const overDark = darkChapters.some((section) => {
    const box = section.getBoundingClientRect();
    return box.top <= barMid && box.bottom > barMid;
  });
  header.setAttribute("data-scrolled", window.scrollY > 4 ? "true" : "false");
  header.toggleAttribute("data-over-dark", overDark);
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
  "report-handoff": {
    base: "report-handoff",
    title: "Northside PC Repair · Migration Handoff Report",
    alt: "Printable Northside PC Repair Migration Handoff Report with ISO QR support badge and verified item checklist."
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

document.querySelectorAll("[data-kf-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", toggleSiteTheme);
});

const themeObserver = new MutationObserver(() => {
  syncRetinaImagesForTheme(getEffectiveTheme());
});
themeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"]
});

// Commercial Upgrade & Trial Router (Routes paid/commercial triggers to real pricing or shop trial)
let planHighlightTimer = 0;
function routeToUpgrade(targetKey) {
  const scrollBehavior = reducedMotionQuery.matches ? "auto" : "smooth";

  if (targetKey === "bench_trial") {
    const trialSection = document.getElementById("bench-trial");
    if (trialSection) {
      trialSection.scrollIntoView({ behavior: scrollBehavior, block: "start" });
      const shopInput = document.getElementById("shop-name");
      if (shopInput) window.setTimeout(() => shopInput.focus({ preventScroll: true }), 320);
    }
    return;
  }

  const cardKey = targetKey || "personal_30d";
  const targetCard = document.querySelector(`[data-plan-card="${cardKey}"]`);
  const pricingSection = document.getElementById("pricing");
  const scrollTarget = targetCard || pricingSection;

  if (scrollTarget) {
    scrollTarget.scrollIntoView({ behavior: scrollBehavior, block: "center" });
  }

  if (targetCard) {
    document.querySelectorAll("[data-plan-highlighted]").forEach((el) => {
      delete el.dataset.planHighlighted;
    });
    targetCard.dataset.planHighlighted = "true";
    window.clearTimeout(planHighlightTimer);
    planHighlightTimer = window.setTimeout(() => {
      delete targetCard.dataset.planHighlighted;
    }, 2800);

    const cta = targetCard.querySelector("[data-checkout-plan]");
    if (cta) {
      window.setTimeout(() => cta.focus({ preventScroll: true }), 340);
    }
  }
}

// Section 2: #kf-demo Conversion-Engineered Interactive KitFerry Workbench
const kfApp = document.getElementById("kf-demo");
if (kfApp) {
  const sceneTabs = Array.from(kfApp.querySelectorAll("[data-kf-scene]"));
  const panels = Array.from(kfApp.querySelectorAll("[data-kf-panel]"));

  const modeSelect = document.getElementById("kf-transfer-mode");
  const benchStrip = document.getElementById("kf-bench-strip");
  const catButtons = Array.from(kfApp.querySelectorAll("[data-kf-cat]"));
  const appRows = Array.from(kfApp.querySelectorAll(".kf-row[data-kf-item-cat]"));
  const appChecks = Array.from(kfApp.querySelectorAll("input[data-kf-mb]"));
  const selTotalEl = document.getElementById("kf-sel-total");
  const continueBtn = document.getElementById("kf-continue-btn");
  const selectAllBtn = document.getElementById("kf-select-all");
  const selectClearBtn = document.getElementById("kf-select-clear");

  const blToggle = document.getElementById("kf-bitlocker-toggle");
  const driveRestoreBtn = document.getElementById("kf-drive-restore-btn");

  const askForm = document.getElementById("kf-ask-form");
  const askInput = document.getElementById("kf-ask-input");
  const askReply = document.getElementById("kf-ask-reply");
  const askUserText = document.getElementById("kf-ask-user-text");
  const askAgentText = document.getElementById("kf-ask-agent-text");
  const askAppInline = document.getElementById("kf-ask-app-inline");
  const promptChips = Array.from(kfApp.querySelectorAll("[data-kf-prompt]"));

  const gateOverlay = document.getElementById("kf-conversion-overlay");
  const gateTitle = document.getElementById("kf-gate-title");
  const gateDesc = document.getElementById("kf-gate-desc");
  const gateCloseBtn = document.getElementById("kf-gate-close");

  let activeScene = "send";

  const fmtSize = (mb) => {
    if (mb <= 0) return "0\u00a0MB";
    return mb >= 1000 ? `${(mb / 1000).toFixed(1)}\u00a0GB` : `${Math.round(mb)}\u00a0MB`;
  };

  const getSelectionStats = () => {
    let count = 0;
    let totalMb = 0;
    appChecks.forEach((cb) => {
      if (cb.checked) {
        count += 1;
        totalMb += Number(cb.getAttribute("data-kf-mb")) || 0;
      }
    });
    return { count, totalMb, sizeStr: fmtSize(totalMb) };
  };

  const syncAppSelection = () => {
    const { count, sizeStr } = getSelectionStats();
    if (selTotalEl) {
      selTotalEl.textContent = `${count} selected · ${sizeStr}`;
    }
    if (continueBtn) {
      continueBtn.disabled = count === 0;
      setButtonLabel(
        continueBtn,
        count === 0
          ? "Select an app to continue"
          : `Continue with ${count} ${count === 1 ? "app" : "apps"} →`
      );
    }
    if (benchStrip && modeSelect) {
      benchStrip.hidden = !modeSelect.value.includes("Bench");
    }
  };

  const closeConversionGate = () => {
    if (!gateOverlay) return;
    gateOverlay.hidden = true;
    panels.forEach((p) => {
      p.hidden = p.getAttribute("data-kf-panel") !== activeScene;
    });
  };

  const openConversionGate = (kind) => {
    if (!gateOverlay) return;
    const { count, sizeStr } = getSelectionStats();
    if (gateTitle && gateDesc) {
      if (kind === "drive") {
        gateTitle.textContent = "Ready to rescue D:\\Users\\ArthurDent (4.0 GB) from an attached SSD?";
        gateDesc.textContent =
          "Run KitFerry locally to unlock BitLocker, mount offline NTUSER.DAT read-only, preview up to 3 apps in an isolated folder, and rescue 1 complete app free.";
      } else if (kind === "folder") {
        gateTitle.textContent = "Add any custom root or project folder in KitFerry Desktop";
        gateDesc.textContent =
          "Pick C:\\Work, tax directories, CAD libraries, or external drives locally, then preview and rewrite account paths with semantic 1:1 matching.";
      } else {
        const n = Math.max(1, count);
        gateTitle.textContent = `Ready to move ${n} ${n === 1 ? "app" : "apps"} (${sizeStr}) onto fresh Windows 11?`;
        gateDesc.textContent =
          "Run KitFerry on your PC to scan every installed app, test up to 3 apps inside an isolated preview folder, and transfer 1 complete app live at $0 — no card needed.";
      }
    }

    if (window.matchMedia("(max-width: 760px)").matches) {
      panels.forEach((p) => {
        p.hidden = true;
      });
    }
    gateOverlay.hidden = false;
    gateCloseBtn?.focus({ preventScroll: true });
  };

  const activateScene = (tab) => {
    if (!tab) return;
    const target = tab.getAttribute("data-kf-scene") || "send";
    activeScene = target;
    kfApp.dataset.view = target;
    if (gateOverlay) gateOverlay.hidden = true;
    sceneTabs.forEach((t) => {
      const selected = t === tab;
      t.setAttribute("aria-selected", String(selected));
      t.setAttribute("tabindex", selected ? "0" : "-1");
    });
    panels.forEach((p) => {
      p.hidden = p.getAttribute("data-kf-panel") !== target;
    });
  };

  if (sceneTabs.length) {
    sceneTabs.forEach((tab) => {
      tab.addEventListener("click", () => activateScene(tab));
    });
    bindTablistKeyboard(sceneTabs, activateScene);
  }

  appChecks.forEach((cb) => cb.addEventListener("change", syncAppSelection));
  if (modeSelect) modeSelect.addEventListener("change", syncAppSelection);

  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      appChecks.forEach((cb) => {
        if (!cb.closest(".kf-row")?.hidden) cb.checked = true;
      });
      syncAppSelection();
    });
  }

  if (selectClearBtn) {
    selectClearBtn.addEventListener("click", () => {
      appChecks.forEach((cb) => {
        if (!cb.closest(".kf-row")?.hidden) cb.checked = false;
      });
      syncAppSelection();
    });
  }

  catButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-kf-cat") || "all";
      catButtons.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      appRows.forEach((row) => {
        row.hidden = cat !== "all" && row.getAttribute("data-kf-item-cat") !== cat;
      });
    });
  });

  if (blToggle) {
    blToggle.addEventListener("click", () => {
      const unlocked = blToggle.getAttribute("data-unlocked") === "true";
      const next = !unlocked;
      blToggle.setAttribute("data-unlocked", String(next));
      blToggle.textContent = next ? "BitLocker: Unlocked" : "Unlock 48-digit BitLocker";
      if (driveRestoreBtn) driveRestoreBtn.disabled = !next;
    });
  }

  const renderAppPromptReply = (rawQuery) => {
    const clean = String(rawQuery || "").trim().replace(/\s+/g, " ").slice(0, 64);
    if (!clean || !askReply) return;

    const lower = clean.toLowerCase();
    const matchedCard = Array.from(document.querySelectorAll(".marquee-app-card[data-app-name]")).find((card) =>
      (card.getAttribute("data-app-name") || "").toLowerCase().includes(lower)
    );

    const displayApp = matchedCard ? matchedCard.getAttribute("data-app-name") || clean : clean;
    const movesDetail = matchedCard
      ? matchedCard.getAttribute("data-moves")
      : "AppData\\, ProgramData\\, HKCU registry keys & local workspaces";
    const skipsDetail = matchedCard
      ? matchedCard.getAttribute("data-skips")
      : "Cache\\, GPUCache\\, Temp\\ & hardware-bound session tokens";

    if (askUserText) {
      askUserText.textContent = `Map "${displayApp}" for fresh Windows 11`;
    }
    if (askAgentText) {
      askAgentText.textContent = "";
      const strong = document.createElement("strong");
      strong.textContent = displayApp;
      const body = document.createTextNode(
        ` is supported via 17 local probes + AI Brain v2: moves ${movesDetail} with semantic 1:1 matching while leaving ${skipsDetail} behind.`
      );
      askAgentText.append(strong, body);
    }
    if (askAppInline) {
      askAppInline.textContent = displayApp;
    }
    askReply.hidden = false;
  };

  if (askForm && askInput) {
    askForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = askInput.value.trim() || "Drake Tax";
      renderAppPromptReply(val);
    });
  }

  promptChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const sample = chip.getAttribute("data-kf-prompt") || "Drake Tax";
      if (askInput) askInput.value = sample;
      renderAppPromptReply(sample);
    });
  });

  kfApp.querySelectorAll("[data-kf-gate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openConversionGate(btn.getAttribute("data-kf-gate") || "send");
    });
  });

  if (gateCloseBtn) {
    gateCloseBtn.addEventListener("click", closeConversionGate);
  }

  if (gateOverlay) {
    gateOverlay.addEventListener("click", (e) => {
      if (e.target === gateOverlay) closeConversionGate();
    });
    gateOverlay.querySelectorAll("[data-download-kind]").forEach((dlBtn) => {
      dlBtn.addEventListener("click", () => closeConversionGate());
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && gateOverlay && !gateOverlay.hidden) {
      closeConversionGate();
    }
  });

  kfApp.querySelectorAll("[data-kf-upgrade]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeConversionGate();
      routeToUpgrade(btn.getAttribute("data-kf-upgrade") || "personal_30d");
    });
  });

  syncAppSelection();
}


// Section 4: #features Live Interactive Selective Sieve Simulator
const sieveLedger = document.getElementById("sieve-ledger");
if (sieveLedger) {
  const checkboxes = Array.from(sieveLedger.querySelectorAll(".ledger-checkbox"));
  const movesTotalEl = sieveLedger.querySelector("[data-ledger-moves-total]");
  const movesPctEl = sieveLedger.querySelector("[data-ledger-moves-pct]");
  const skipsTotalEls = Array.from(sieveLedger.querySelectorAll("[data-ledger-skips-total]"));
  const skipsPctEl = sieveLedger.querySelector("[data-ledger-skips-pct]");
  const colMovesEl = sieveLedger.querySelector("[data-ledger-col-moves]");
  const colSkipsEl = sieveLedger.querySelector("[data-ledger-col-skips]");
  const meterMoveEl = sieveLedger.querySelector("[data-ledger-meter-move]");
  const etaEl = sieveLedger.querySelector("[data-ledger-eta]");
  const resetBtn = document.getElementById("ledger-reset");
  const TOTAL_SCANNED_MB = 19700;

  const formatMb = (mb) => {
    if (mb <= 0) return "0\u00a0MB";
    if (mb >= 1000) return `${(mb / 1000).toFixed(1)}\u00a0GB`;
    return `${Math.round(mb)}\u00a0MB`;
  };

  const syncLedger = () => {
    let selectedMoveMb = 0;
    let uncheckedCount = 0;

    checkboxes.forEach((cb) => {
      const moveMb = Number(cb.getAttribute("data-move-mb")) || 0;
      if (cb.checked) {
        selectedMoveMb += moveMb;
      } else {
        uncheckedCount += 1;
      }
    });

    const staysBehindMb = Math.max(0, TOTAL_SCANNED_MB - selectedMoveMb);
    const movePct = Math.round((selectedMoveMb / TOTAL_SCANNED_MB) * 100);
    const skipPct = 100 - movePct;
    const moveLabel = formatMb(selectedMoveMb);
    const skipLabel = formatMb(staysBehindMb);

    if (movesTotalEl) movesTotalEl.textContent = moveLabel;
    if (colMovesEl) colMovesEl.textContent = moveLabel;
    skipsTotalEls.forEach((el) => {
      el.textContent = skipLabel;
    });
    if (colSkipsEl) colSkipsEl.textContent = skipLabel;
    if (movesPctEl) movesPctEl.textContent = `${movePct}%`;
    if (skipsPctEl) skipsPctEl.textContent = `${skipPct}%`;
    if (meterMoveEl) meterMoveEl.style.width = `${movePct}%`;

    if (etaEl) {
      if (selectedMoveMb <= 0) {
        etaEl.textContent = "0 sec";
      } else {
        const secs = Math.max(1, Math.round(selectedMoveMb / 118));
        etaEl.textContent = `~${secs} sec`;
      }
    }

    if (resetBtn) {
      resetBtn.hidden = uncheckedCount === 0;
    }
  };

  checkboxes.forEach((cb) => cb.addEventListener("change", syncLedger));
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      checkboxes.forEach((cb) => {
        cb.checked = true;
      });
      syncLedger();
    });
  }
  syncLedger();
}

// Section 5: #who 4-Role Workbench Switcher
const roleTabs = Array.from(document.querySelectorAll("[data-role-tab]"));
const rolePanels = Array.from(document.querySelectorAll("[data-role-panel]"));

function activateRoleTab(btn) {
  if (!btn) return;
  const roleKey = btn.getAttribute("data-role-tab");
  roleTabs.forEach((t) => {
    const selected = t === btn;
    t.setAttribute("aria-selected", String(selected));
    t.setAttribute("tabindex", selected ? "0" : "-1");
  });
  rolePanels.forEach((panel) => {
    panel.hidden = panel.getAttribute("data-role-panel") !== roleKey;
  });
}

if (roleTabs.length && rolePanels.length) {
  roleTabs.forEach((btn) => {
    btn.addEventListener("click", () => activateRoleTab(btn));
  });
  bindTablistKeyboard(roleTabs, activateRoleTab);
}

// Section 6: #adapters "All your apps are on the list." 3-Row Infinite App Marquee + AI Brain v2 Universal Inspector
const appWall = document.getElementById("app-wall");
const moduleFilterInput = document.getElementById("module-filter");
const inspectorIconBox = document.getElementById("inspector-icon-box");
const inspectorName = document.getElementById("inspector-name");
const inspectorMethod = document.getElementById("inspector-method");
const inspectorMoves = document.getElementById("inspector-moves");
const inspectorSkips = document.getElementById("inspector-skips");
const inspectorCtaLabel = document.getElementById("inspector-cta-label");
const brainSamplePills = Array.from(document.querySelectorAll("[data-brain-sample]"));

if (appWall) {
  // Clone each marquee-group once for a seamless infinite 50% loop while keeping screen-reader & tab trees clean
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
  const primaryCards = Array.from(
    appWall.querySelectorAll('.marquee-group:not([aria-hidden="true"]) .marquee-app-card')
  );

  const renderGenericBrainIcon = () => {
    if (!inspectorIconBox) return;
    inspectorIconBox.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.5"/></svg>';
  };

  const selectAppCard = (card) => {
    if (!card) return;
    const name = card.getAttribute("data-app-name") || "Application";
    allCards.forEach((c) => {
      if (c.getAttribute("data-app-name") === name) {
        c.dataset.active = "true";
      } else {
        delete c.dataset.active;
      }
    });

    if (inspectorIconBox) {
      inspectorIconBox.innerHTML = "";
      const img = card.querySelector("img");
      const glyphSvg = card.querySelector(".app-glyph-tile svg");
      if (img) {
        const cloneImg = img.cloneNode(true);
        cloneImg.width = 20;
        cloneImg.height = 20;
        inspectorIconBox.append(cloneImg);
      } else if (glyphSvg) {
        inspectorIconBox.append(glyphSvg.cloneNode(true));
      } else {
        renderGenericBrainIcon();
      }
    }

    if (inspectorName) inspectorName.textContent = name;
    if (inspectorMethod) inspectorMethod.textContent = card.getAttribute("data-method") || "17 Probes + Semantic 1:1 Map";
    if (inspectorMoves) inspectorMoves.textContent = card.getAttribute("data-moves") || "";
    if (inspectorSkips) inspectorSkips.textContent = card.getAttribute("data-skips") || "";
    if (inspectorCtaLabel) {
      const short = name.length > 20 ? "this app" : name;
      inspectorCtaLabel.textContent = `Scan ${short} free →`;
    }
  };

  const synthesizeUniversalApp = (rawInput) => {
    const clean = String(rawInput || "").trim().replace(/\s+/g, " ").slice(0, 56);
    if (!clean) {
      if (primaryCards[0]) selectAppCard(primaryCards[0]);
      return;
    }

    const tokens = clean.toLowerCase().split(" ").filter(Boolean);
    const matched = primaryCards.find((card) => {
      const hay = `${card.getAttribute("data-app-name") || ""} ${card.getAttribute("data-moves") || ""} ${card.textContent || ""}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });

    if (matched) {
      selectAppCard(matched);
      return;
    }

    // Dynamic universal AI Brain v2 + 17-probe synthesis for ANY custom, niche, or unlisted desktop software
    allCards.forEach((c) => {
      delete c.dataset.active;
    });
    renderGenericBrainIcon();
    const slug = clean.replace(/[^a-zA-Z0-9_-]/g, "") || "App";

    if (inspectorName) inspectorName.textContent = clean;
    if (inspectorMethod) inspectorMethod.textContent = "17 Probes + AI Brain v2 Synthesis";
    if (inspectorMoves) {
      inspectorMoves.textContent = `AppData\\Roaming\\${slug}, ProgramData\\${slug}, HKCU\\Software\\${slug} & local workspaces (semantic 1:1 matching)`;
    }
    if (inspectorSkips) {
      inspectorSkips.textContent = "Cache\\, Temp\\, GPUCache\\, CrashDumps\\ & hardware-bound DPAPI session tokens via planCompiler";
    }
    if (inspectorCtaLabel) {
      const short = clean.length > 20 ? "this app" : clean;
      inspectorCtaLabel.textContent = `Scan ${short} free →`;
    }
  };

  allCards.forEach((card) => {
    card.addEventListener("click", () => {
      if (moduleFilterInput) moduleFilterInput.value = "";
      selectAppCard(card);
    });
  });

  brainSamplePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const sample = pill.getAttribute("data-brain-sample") || "";
      if (moduleFilterInput) moduleFilterInput.value = sample;
      synthesizeUniversalApp(sample);
    });
  });

  if (moduleFilterInput) {
    moduleFilterInput.addEventListener("input", () => {
      synthesizeUniversalApp(moduleFilterInput.value);
    });
    moduleFilterInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && moduleFilterInput.value) {
        e.preventDefault();
        moduleFilterInput.value = "";
        synthesizeUniversalApp("");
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
        moduleFilterInput.focus();
      }
    });
  }
}

// Repair Shop Economics Calculator (.roi-card on for-repair-shops.html)
const roiJobsInput = document.getElementById("roi-jobs");
if (roiJobsInput) {
  const roiRateBtns = Array.from(document.querySelectorAll("[data-roi-rate]"));
  const roiJobsVal = document.getElementById("roi-jobs-val");
  const roiRevenue = document.getElementById("roi-revenue");
  const roiHours = document.getElementById("roi-hours");
  const roiCostPct = document.getElementById("roi-cost-pct");
  const roiBreakeven = document.getElementById("roi-breakeven");

  const getActiveRate = () => {
    const activeBtn = roiRateBtns.find(
      (b) => b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true"
    );
    return Number(activeBtn?.getAttribute("data-roi-rate")) || 129;
  };

  const syncRoiCalculator = () => {
    const jobs = Math.max(1, Number(roiJobsInput.value) || 18);
    const rate = getActiveRate();
    const hoursSaved = Math.round(jobs * 1.5);
    const revenue = jobs * rate;
    const pct = `${((59 / revenue) * 100).toFixed(1)}%`;

    if (roiJobsVal) roiJobsVal.textContent = `${jobs} PCs / month`;
    if (roiRevenue) roiRevenue.textContent = `$${revenue.toLocaleString("en-US")} / mo`;
    if (roiHours) roiHours.textContent = `~${hoursSaved} hrs bench labor saved`;
    if (roiCostPct) roiCostPct.textContent = `Shop Pro ($59) = ${pct} of billing`;
    if (roiBreakeven) roiBreakeven.textContent = "Paid off by Ticket #1";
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

// Section 8: Billing cadence toggle (Monthly vs Annual, 2 months free, 0px layout shift)
const billingTabs = Array.from(document.querySelectorAll("[data-billing-cycle]"));
const priceNodes = document.querySelectorAll("[data-price-monthly]");

function activateBillingTab(tab) {
  if (!tab) return;
  const cycle = tab.getAttribute("data-billing-cycle") || "monthly";
  billingTabs.forEach((t) => {
    const selected = t === tab;
    t.setAttribute("aria-selected", String(selected));
    t.setAttribute("tabindex", selected ? "0" : "-1");
  });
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
}

if (billingTabs.length) {
  billingTabs.forEach((tab) => {
    tab.addEventListener("click", () => activateBillingTab(tab));
  });
  bindTablistKeyboard(billingTabs, activateBillingTab);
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
      title: `Download KitFerry v${cfg.productVersion || "1.1.0"} for Windows 10/11`,
      copy: "Scan any Windows PC, run an isolated test-folder preview, and transfer 1 complete application live at zero cost. Repair shops can also request a 30-day Shop Pro USB Bench key below.",
      href: trialSection ? "#bench-trial" : `mailto:${cfg.supportEmail || "support@afterglow.now"}?subject=${subject}`,
      ctaLabel: trialSection ? "Get Repair Shop Bench Build" : "Request Direct Installer Link"
    });
    if (trialSection && modalPrimary) {
      modalPrimary.onclick = () => closeModal();
    }
  });
});

// Section 9: Repair Shop 30-Day Free NFR Bench Trial form -> POST /v1/trial/bench-request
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
        `Application received (${data.requestId || "logged"}). After quick shop verification, your 30-day Shop Pro Bench key will be sent to ${payload.contactEmail}.`;
      trialNotice.hidden = false;
      trialForm.reset();
    } catch {
      openPrefilledBenchMail(false);
    } finally {
      trialSubmit.disabled = false;
      setButtonLabel(trialSubmit, "Request 30-day shop key");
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
    if (card.fill) card.fill.style.width = `${(moved / apps.length) * 100}%`;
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
    const moved = idx + 1;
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
// Gates: never runs under navigator.webdriver (html[data-headless]) or prefers-reduced-motion,
// and the hidden "before" state exists only after this script adds html.kf-motion.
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

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (root.getAttribute("data-headless") === "true" || reduce.matches || !("IntersectionObserver" in window)) return;
  root.classList.add("kf-motion");

  // What reveals, and which groups stagger (index -> 70ms steps, capped at 5).
  const single = [
    "main .section-head",
    ".faq-head",
    ".sieve-stat",
    ".ledger",
    ".role-index",
    ".brain-search-bar",
    ".module-inspector",
    ".compare-scroll, .compare-wrap",
    ".pass-row",
    ".trial-copy",
    ".form-card",
    ".closing-stage",
    ".guide-hero .guide-title",
    ".geo-summary",
    ".roi-card",
  ];
  const staggered = [".channel-grid > .channel-card", ".role-index > .role-row", ".plans > .plan", ".faq-list > .faq-item", ".guide-grid-3 > .guide-card"];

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
  document.querySelectorAll(".role-index").forEach((el) => el.removeAttribute("data-reveal"));
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // Number roll: when a live figure changes, the new value rises 0.2em and sharpens in 320ms.
  const rollTargets = document.querySelectorAll(
    "[data-transfer-count], [data-ledger-moves-total], [data-ledger-skips-total], [data-ledger-moves-pct], [data-ledger-skips-pct], [data-ledger-eta], #roi-revenue, #roi-jobs-val"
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
