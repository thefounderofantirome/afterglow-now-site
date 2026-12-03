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

const themeBtn = document.getElementById("theme-toggle");
if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("kitferry-site-theme", next);
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    syncRetinaImagesForTheme(next);
  });
}

const themeObserver = new MutationObserver(() => {
  syncRetinaImagesForTheme(getEffectiveTheme());
});
themeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"]
});

if ("requestIdleCallback" in window) {
  window.requestIdleCallback(() => {
    const theme = getEffectiveTheme();
    Object.values(HERO_SCREENS).forEach((item) => {
      const preload = new Image();
      preload.src = `./assets/screens/${item.base}-${theme}.webp`;
    });
  });
}

// Section 2: #product chapter switcher with crossfade, keyboard nav & 5.2s autoplay
async function activateHeroChapter(btn) {
  if (!btn) return;
  const target = btn.getAttribute("data-screen-tab") || "selection";
  const info = resolveHeroScreen(target);
  const theme = getEffectiveTheme();

  screenTabs.forEach((b) => {
    const selected = b === btn;
    b.setAttribute("aria-selected", String(selected));
    b.setAttribute("tabindex", selected ? "0" : "-1");
  });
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
    // Proceed even if decode rejects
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

function stopHeroAutoplay() {
  if (!heroShowcase) return;
  heroShowcase.setAttribute("data-autoplay", "off");
  heroShowcase.setAttribute("data-paused", "false");
}

screenTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    stopHeroAutoplay();
    activateHeroChapter(btn);
  });
});

if (screenTabs.length > 1) {
  bindTablistKeyboard(screenTabs, (targetBtn) => {
    stopHeroAutoplay();
    activateHeroChapter(targetBtn);
  });
}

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
        { threshold: 0.18 }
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

// Section 4: #features Live Interactive Selective Sieve Simulator
const sieveLedger = document.getElementById("sieve-ledger");
if (sieveLedger) {
  const checkboxes = Array.from(sieveLedger.querySelectorAll(".ledger-checkbox"));
  const movesTotalEl = sieveLedger.querySelector("[data-ledger-moves-total]");
  const movesPctEl = sieveLedger.querySelector("[data-ledger-moves-pct]");
  const skipsTotalEl = sieveLedger.querySelector("[data-ledger-skips-total]");
  const skipsPctEl = sieveLedger.querySelector("[data-ledger-skips-pct]");
  const colMovesEl = sieveLedger.querySelector("[data-ledger-col-moves]");
  const colSkipsEl = sieveLedger.querySelector("[data-ledger-col-skips]");
  const meterMoveEl = sieveLedger.querySelector("[data-ledger-meter-move]");
  const etaEl = sieveLedger.querySelector("[data-ledger-eta]");
  const resetBtn = document.getElementById("ledger-reset");
  const TOTAL_SCANNED_MB = 19700;

  const formatMb = (mb) => {
    if (mb <= 0) return "0 MB";
    if (mb >= 1000) return `${(mb / 1000).toFixed(1)} GB`;
    return `${Math.round(mb)} MB`;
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
    if (skipsTotalEl) skipsTotalEl.textContent = skipLabel;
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

// Section 6: #adapters Category Pills + Instant Filter + Live 20-Module Manifest Inspector
const moduleFilterInput = document.getElementById("module-filter");
const moduleDirectory = document.getElementById("module-directory");
const categoryPills = Array.from(document.querySelectorAll("[data-module-cat]"));
const inspectorIcon = document.getElementById("inspector-icon");
const inspectorName = document.getElementById("inspector-name");
const inspectorMethod = document.getElementById("inspector-method");
const inspectorMoves = document.getElementById("inspector-moves");
const inspectorSkips = document.getElementById("inspector-skips");

if (moduleDirectory) {
  const moduleGroups = Array.from(moduleDirectory.querySelectorAll(".module-group"));
  const moduleItems = Array.from(moduleDirectory.querySelectorAll(".module-list li"));
  let activeCategory = "all";

  const selectModuleForInspector = (item) => {
    if (!item) return;
    moduleItems.forEach((li) => {
      if (li === item) {
        li.dataset.active = "true";
      } else {
        delete li.dataset.active;
      }
    });

    const img = item.querySelector("img");
    const nameEl = item.querySelector(".module-name");
    if (inspectorIcon && img) {
      inspectorIcon.src = img.getAttribute("src") || "";
      inspectorIcon.classList.toggle("app-ink", img.classList.contains("app-ink"));
      inspectorIcon.classList.toggle("app-dark-badge", img.classList.contains("app-dark-badge"));
    }
    if (inspectorName && nameEl) {
      inspectorName.textContent = nameEl.textContent || "";
    }
    if (inspectorMethod) {
      inspectorMethod.textContent = item.getAttribute("data-method") || "WinGet + Semantic 1:1 Map";
    }
    if (inspectorMoves) {
      inspectorMoves.textContent = item.getAttribute("data-moves") || "";
    }
    if (inspectorSkips) {
      inspectorSkips.textContent = item.getAttribute("data-skips") || "";
    }
  };

  moduleItems.forEach((item) => {
    item.addEventListener("click", () => selectModuleForInspector(item));
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        selectModuleForInspector(item);
      } else if (e.key === " ") {
        e.preventDefault();
      }
    });
    item.addEventListener("keyup", (e) => {
      if (e.key === " ") {
        selectModuleForInspector(item);
      }
    });
  });

  const applyModuleFilter = () => {
    const raw = moduleFilterInput ? moduleFilterInput.value.trim().toLowerCase() : "";
    const tokens = raw ? raw.split(/\s+/).filter(Boolean) : [];
    const hasFilter = activeCategory !== "all" || tokens.length > 0;

    if (!hasFilter) {
      moduleItems.forEach((item) => {
        delete item.dataset.dimmed;
        delete item.dataset.matched;
      });
      moduleGroups.forEach((group) => {
        delete group.dataset.groupDimmed;
      });
      return;
    }

    let firstMatchingItem = null;
    moduleGroups.forEach((group) => {
      const items = Array.from(group.querySelectorAll(".module-list li"));
      let groupHits = 0;
      items.forEach((item) => {
        const catMatch = activeCategory === "all" || item.getAttribute("data-cat") === activeCategory;
        const hay = `${item.getAttribute("data-search") || ""} ${item.textContent || ""}`.toLowerCase();
        const textMatch = !tokens.length || tokens.every((tok) => hay.includes(tok));
        const hit = catMatch && textMatch;
        if (hit) {
          if (!firstMatchingItem) firstMatchingItem = item;
          groupHits += 1;
          delete item.dataset.dimmed;
          if (tokens.length > 0) {
            item.dataset.matched = "true";
          } else {
            delete item.dataset.matched;
          }
        } else {
          item.dataset.dimmed = "true";
          delete item.dataset.matched;
        }
      });
      if (groupHits === 0) {
        group.dataset.groupDimmed = "true";
      } else {
        delete group.dataset.groupDimmed;
      }
    });

    const currentActive = moduleItems.find((li) => li.dataset.active === "true");
    if (firstMatchingItem && (!currentActive || currentActive.dataset.dimmed === "true")) {
      selectModuleForInspector(firstMatchingItem);
    }
  };

  categoryPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeCategory = pill.getAttribute("data-module-cat") || "all";
      categoryPills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
      applyModuleFilter();
    });
  });

  if (moduleFilterInput) {
    moduleFilterInput.addEventListener("input", applyModuleFilter);
    moduleFilterInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && moduleFilterInput.value) {
        e.preventDefault();
        moduleFilterInput.value = "";
        applyModuleFilter();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
        return;
      }
      const rect = moduleDirectory.getBoundingClientRect();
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
      setButtonLabel(trialSubmit, "Request 30-Day Bench Key");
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
