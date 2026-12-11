const STYLE_ID = "smart-dark-semantic-style";
const RGB_RE = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g;
const EARLY_STYLE_ID = "smart-dark-early-veil";
const PROBE_STYLE_ID = "smart-dark-probe-style";

const PALETTES = {
  slate: {
    bg: "#121316",
    surface: "#1b1d22",
    elevated: "#24272f",
    glass: "rgba(27, 29, 34, 0.78)",
    border: "#2e323b",
    text: "#e4e6eb",
    muted: "#9ca3af",
    link: "#60a5fa"
  },
  amoled: {
    bg: "#000000",
    surface: "#0d0e11",
    elevated: "#16181d",
    glass: "rgba(13, 14, 17, 0.82)",
    border: "#22252c",
    text: "#f1f5f9",
    muted: "#94a3b8",
    link: "#60a5fa"
  },
  warm: {
    bg: "#161310",
    surface: "#201c17",
    elevated: "#2b251f",
    glass: "rgba(32, 28, 23, 0.80)",
    border: "#383028",
    text: "#ede6dc",
    muted: "#a89f91",
    link: "#e5a95c"
  }
};

let globalEnabled = true;
let siteRules = {};
let themeTone = "slate";
let defaultMode = "auto"; // "auto" (mọi trang) | "off" (chỉ trang đã chọn)
let currentStatus = "loading";

let domObserver = null;

const activeShadowRoots = new Set();

function syncShadowRoot(sr) {
  if (!sr) return;
  activeShadowRoots.add(sr);

  let style = sr.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    sr.appendChild(style);
  }
  style.textContent = buildSemanticCSS(themeTone);

  if (!sr._sdObserved) {
    sr._sdObserved = true;
    const obs = new MutationObserver(handleDomMutations);
    obs.observe(sr, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
    sr._sdObserver = obs;
  }
}

let htmlObserver = null;
let scanQueue = new Set();
let scanScheduled = false;
let recheckTimer = null;

let isProbing = false;
let probeAttempts = 0;
const MAX_PROBE_ATTEMPTS = 4;
let injectedFrameworkHooks = {
  darkClass: false,
  themeDarkClass: false,
  bsTheme: false,
  dataTheme: false,
  wikiNight: false,
  prevWikiThemeClass: null
};

function removeEarlyVeil() {
  const early = document.getElementById(EARLY_STYLE_ID);
  if (early) early.remove();
}

function syncSessionCache(disabled) {
  try {
    const payload = JSON.stringify({ disabled: Boolean(disabled), tone: themeTone });
    if (disabled) {
      sessionStorage.setItem("__smart_dark_disabled", "1");
    } else {
      sessionStorage.removeItem("__smart_dark_disabled");
    }
    sessionStorage.setItem("__sd_cache", payload);
    localStorage.setItem("__sd_cache", payload);
  } catch (e) {}
}

function buildSemanticCSS(tone) {
  const p = PALETTES[tone] || PALETTES.slate;
  return `
    :root {
      --sd-bg: ${p.bg};
      --sd-surface: ${p.surface};
      --sd-elevated: ${p.elevated};
      --sd-glass: ${p.glass};
      --sd-border: ${p.border};
      --sd-text: ${p.text};
      --sd-muted: ${p.muted};
      --sd-link: ${p.link};
    }

    html, body {
      background-color: var(--sd-bg) !important;
      color: var(--sd-text) !important;
    }

    [data-sd-bg="base"] {
      background-color: var(--sd-bg) !important;
      background-image: none !important;
    }

    [data-sd-bg="surface"] {
      background-color: var(--sd-surface) !important;
      background-image: none !important;
    }

    [data-sd-bg="elevated"] {
      background-color: var(--sd-elevated) !important;
      background-image: none !important;
    }

    [data-sd-bg="glass"] {
      background-color: var(--sd-glass) !important;
      background-image: none !important;
    }

    [data-sd-border="1"] {
      border-color: var(--sd-border) !important;
    }

    [data-sd-text="primary"] {
      color: var(--sd-text) !important;
    }

    [data-sd-text="muted"] {
      color: var(--sd-muted) !important;
    }

    [data-sd-text="link"] {
      color: var(--sd-link) !important;
    }

    input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),
    textarea,
    select {
      background-color: var(--sd-elevated) !important;
      color: var(--sd-text) !important;
      border-color: var(--sd-border) !important;
    }

    input::placeholder,
    textarea::placeholder {
      color: var(--sd-muted) !important;
    }

    ::-webkit-scrollbar {
      width: 10px;
      height: 10px;
    }
    ::-webkit-scrollbar-track {
      background: var(--sd-bg);
    }
    ::-webkit-scrollbar-thumb {
      background: var(--sd-border);
      border-radius: 5px;
    }
  `;
}

function parseRGBA(colorStr) {
  if (!colorStr || colorStr === "transparent") return null;
  const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) return null;
  const a = match[4] !== undefined ? parseFloat(match[4]) : 1;
  if (a <= 0.05) return null;
  return {
    r: parseInt(match[1], 10),
    g: parseInt(match[2], 10),
    b: parseInt(match[3], 10),
    a
  };
}

function getBrightness({ r, g, b }) {
  return (r * 299 + g * 587 + b * 114) / 1000;
}

function getSaturation({ r, g, b }) {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

function isPageActuallyDark() {
  const existingStyle = document.getElementById(STYLE_ID);
  const earlyStyle = document.getElementById(EARLY_STYLE_ID);
  if (existingStyle) existingStyle.disabled = true;
  if (earlyStyle) earlyStyle.disabled = true;

  let isDark = false;
  try {
    const prevInlineScheme = document.documentElement.style.colorScheme;
    document.documentElement.style.colorScheme = "";
    const nativeScheme = (getComputedStyle(document.documentElement).colorScheme || "").trim();
    document.documentElement.style.colorScheme = prevInlineScheme;

    if (nativeScheme === "dark") {
      return true;
    }

    const bgSamples = [];
    if (document.body) {
      for (const el of [document.body, document.documentElement]) {
        const rgba = parseRGBA(getComputedStyle(el).backgroundColor);
        if (rgba && rgba.a >= 0.7) {
          bgSamples.push(getBrightness(rgba));
        }
      }
    }

    if (window.innerWidth > 0 && window.innerHeight > 0) {
      const points = [
        [window.innerWidth * 0.03, window.innerHeight * 0.25],
        [window.innerWidth * 0.97, window.innerHeight * 0.25],
        [window.innerWidth * 0.5, window.innerHeight * 0.15],
        [window.innerWidth * 0.5, window.innerHeight * 0.5]
      ];
      const mediaTags = new Set(["IMG", "VIDEO", "PICTURE", "CANVAS", "SVG", "IFRAME"]);

      for (const [x, y] of points) {
        const stack = document.elementsFromPoint(x, y);
        for (const el of stack) {
          if (mediaTags.has(el.tagName)) continue;
          const rgba = parseRGBA(getComputedStyle(el).backgroundColor);
          if (rgba && rgba.a >= 0.6) {
            bgSamples.push(getBrightness(rgba));
            break;
          }
        }
      }
    }

    if (bgSamples.length > 0) {
      const avgBg = bgSamples.reduce((s, v) => s + v, 0) / bgSamples.length;
      isDark = avgBg < 125;
    } else if (document.body) {
      const textRgba = parseRGBA(getComputedStyle(document.body).color);
      if (textRgba) {
        isDark = getBrightness(textRgba) > 175;
      }
    }
  } finally {
    if (existingStyle) existingStyle.disabled = false;
    if (earlyStyle) earlyStyle.disabled = false;
  }

  return isDark;
}

function applyFrameworkHooks() {
  const html = document.documentElement;

  if (
    html.classList.contains("skin-theme-clientpref-day") ||
    html.classList.contains("skin-theme-clientpref-os")
  ) {
    const prevClass = html.classList.contains("skin-theme-clientpref-day")
      ? "skin-theme-clientpref-day"
      : "skin-theme-clientpref-os";
    injectedFrameworkHooks.prevWikiThemeClass = prevClass;
    html.classList.remove(prevClass);
    html.classList.add("skin-theme-clientpref-night");
    injectedFrameworkHooks.wikiNight = true;
  }

  if (!html.classList.contains("dark")) {
    html.classList.add("dark");
    injectedFrameworkHooks.darkClass = true;
  }
  if (!html.classList.contains("theme-dark")) {
    html.classList.add("theme-dark");
    injectedFrameworkHooks.themeDarkClass = true;
  }

  if (!html.hasAttribute("data-bs-theme")) {
    html.setAttribute("data-bs-theme", "dark");
    injectedFrameworkHooks.bsTheme = true;
  }
  if (!html.hasAttribute("data-theme")) {
    html.setAttribute("data-theme", "dark");
    injectedFrameworkHooks.dataTheme = true;
  }
}

function revertFrameworkHooks() {
  const html = document.documentElement;

  if (injectedFrameworkHooks.wikiNight) {
    html.classList.remove("skin-theme-clientpref-night");
    if (injectedFrameworkHooks.prevWikiThemeClass) {
      html.classList.add(injectedFrameworkHooks.prevWikiThemeClass);
    }
    injectedFrameworkHooks.wikiNight = false;
    injectedFrameworkHooks.prevWikiThemeClass = null;
  }

  if (injectedFrameworkHooks.darkClass) {
    html.classList.remove("dark");
    injectedFrameworkHooks.darkClass = false;
  }
  if (injectedFrameworkHooks.themeDarkClass) {
    html.classList.remove("theme-dark");
    injectedFrameworkHooks.themeDarkClass = false;
  }
  if (injectedFrameworkHooks.bsTheme) {
    html.removeAttribute("data-bs-theme");
    injectedFrameworkHooks.bsTheme = false;
  }
  if (injectedFrameworkHooks.dataTheme) {
    html.removeAttribute("data-theme");
    injectedFrameworkHooks.dataTheme = false;
  }
}

function hasAnyInjectedHook() {
  return (
    injectedFrameworkHooks.wikiNight ||
    injectedFrameworkHooks.darkClass ||
    injectedFrameworkHooks.themeDarkClass ||
    injectedFrameworkHooks.bsTheme ||
    injectedFrameworkHooks.dataTheme
  );
}

const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "HEAD", "BR", "HR", "WBR",
  "IMG", "VIDEO", "PICTURE", "SOURCE", "CANVAS", "SVG", "IFRAME", "EMBED", "OBJECT",
  "FACEPLATE-TRACKER", "FACEPLATE-PERF", "SHREDDIT-ASYNC-LOADER"
]);

function classifyElement(el) {
  if (!el || el.nodeType !== 1 || SKIP_TAGS.has(el.tagName)) return;
  if (el === document.documentElement || el === document.body) return;

  // Đọc style trước khi thay đổi DOM dataset để tránh lag
  const style = getComputedStyle(el);

  if (el.dataset.sdBg) delete el.dataset.sdBg;
  if (el.dataset.sdText) delete el.dataset.sdText;
  if (el.dataset.sdBorder) delete el.dataset.sdBorder;
  if (el.dataset.sdKeepBg) delete el.dataset.sdKeepBg;

  const bg = parseRGBA(style.backgroundColor);
  const backdrop = style.backdropFilter || style.webkitBackdropFilter || "none";
  const hasBackdropBlur = backdrop !== "none" && backdrop.includes("blur");
  let hasVibrantBg = false;

  if (bg && (bg.a >= 0.25 || (hasBackdropBlur && bg.a >= 0.08))) {
    const brightness = getBrightness(bg);
    const saturation = getSaturation(bg);

    if (saturation >= 55 && brightness > 55 && brightness < 235) {
      hasVibrantBg = true;
      el.dataset.sdKeepBg = "1";
    } else if (brightness >= 135) {
      if (hasBackdropBlur && bg.a < 0.96) {
        el.dataset.sdBg = "glass";
      } else if (brightness >= 242) {
        el.dataset.sdBg = "surface";
      } else if (brightness >= 215) {
        el.dataset.sdBg = "base";
      } else {
        el.dataset.sdBg = "elevated";
      }
    }
  } else if (style.backgroundImage && style.backgroundImage.includes("gradient(")) {
    const stops = [...style.backgroundImage.matchAll(RGB_RE)]
      .map((m) => ({
        r: parseInt(m[1], 10),
        g: parseInt(m[2], 10),
        b: parseInt(m[3], 10),
        a: m[4] !== undefined ? parseFloat(m[4]) : 1
      }))
      .filter((c) => c.a > 0.05);

    if (stops.length > 0) {
      const avgBrightness = stops.reduce((s, c) => s + getBrightness(c), 0) / stops.length;
      const avgSaturation = stops.reduce((s, c) => s + getSaturation(c), 0) / stops.length;

      if (avgSaturation >= 55 && avgBrightness > 55 && avgBrightness < 235) {
        hasVibrantBg = true;
        el.dataset.sdKeepBg = "1";
      } else if (avgBrightness >= 135) {
        const avgAlpha = stops.reduce((s, c) => s + c.a, 0) / stops.length;
        if (hasBackdropBlur && avgAlpha < 0.96) {
          el.dataset.sdBg = "glass";
        } else {
          el.dataset.sdBg = avgBrightness >= 230 ? "surface" : "elevated";
        }
      }
    }
  }

  const insideVibrantContainer = hasVibrantBg || Boolean(el.closest('[data-sd-keep-bg="1"]'));

  if (!insideVibrantContainer) {
    const fg = parseRGBA(style.color);
    if (fg) {
      const fgBrightness = getBrightness(fg);
      const fgSaturation = getSaturation(fg);

      if (fgBrightness < 155) {
        if (el.tagName === "A" || el.closest("a")) {
          el.dataset.sdText = fgSaturation >= 60 ? "link" : "primary";
        } else if (fgBrightness >= 95 && fgSaturation < 40) {
          el.dataset.sdText = "muted";
        } else {
          el.dataset.sdText = "primary";
        }
      }
    }
  }

  const borderColor = parseRGBA(style.borderTopColor);
  if (borderColor && getBrightness(borderColor) >= 180 && getSaturation(borderColor) < 40) {
    const hasBorder =
      parseFloat(style.borderTopWidth) > 0 ||
      parseFloat(style.borderBottomWidth) > 0 ||
      parseFloat(style.borderLeftWidth) > 0 ||
      parseFloat(style.borderRightWidth) > 0;
    if (hasBorder) {
      el.dataset.sdBorder = "1";
    }
  }
}

const lastScannedMap = new WeakMap();

function scanSubtree(root) {
  if (!root) return;
  if (root.nodeType === 1) {
    if (!SKIP_TAGS.has(root.tagName)) queueScan(root);
  } else if (root.nodeType === 11) {
    for (const child of root.children) {
      if (!SKIP_TAGS.has(child.tagName)) queueScan(child);
    }
  }
}

function flushScanQueue() {
  scanScheduled = false;
  if (currentStatus !== "smart_dark" && currentStatus !== "forced_dark") {
    scanQueue.clear();
    return;
  }

  const startTime = performance.now();
  const iterator = scanQueue.values();

  while (scanQueue.size > 0) {
    if (performance.now() - startTime > 8) {
      scanScheduled = true;
      requestAnimationFrame(flushScanQueue);
      return;
    }

    const el = iterator.next().value;
    scanQueue.delete(el);

    if (!el || !el.isConnected || SKIP_TAGS.has(el.tagName)) continue;

    const now = performance.now();
    const prev = lastScannedMap.get(el);
    if (prev && now - prev < 500) continue;
    lastScannedMap.set(el, now);

    classifyElement(el);

    if (el.shadowRoot) {
      syncShadowRoot(el.shadowRoot);
      for (const sChild of el.shadowRoot.children) {
        if (!SKIP_TAGS.has(sChild.tagName)) scanQueue.add(sChild);
      }
    }

    for (const child of el.children) {
      if (!SKIP_TAGS.has(child.tagName)) scanQueue.add(child);
    }
  }
}

function queueScan(el) {
  scanQueue.add(el);
  if (!scanScheduled) {
    scanScheduled = true;
    requestAnimationFrame(flushScanQueue);
  }
}

function handleDomMutations(mutations) {
  for (const m of mutations) {
    if (m.type === "childList") {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1 && node.id !== STYLE_ID && node.id !== PROBE_STYLE_ID && node.id !== EARLY_STYLE_ID) {
          queueScan(node);
        }
      }
    } else if (m.type === "attributes" && m.target.nodeType === 1) {
      if (m.target.id !== STYLE_ID && m.target.id !== PROBE_STYLE_ID && m.target.id !== EARLY_STYLE_ID) {
        queueScan(m.target);
      }
    }
  }
}

function startDomObserver() {
  if (domObserver || !document.body) return;

  domObserver = new MutationObserver(handleDomMutations);
  domObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style"]
  });
}

function stopDomObserver() {
  if (domObserver) {
    domObserver.disconnect();
    domObserver = null;
  }
  scanQueue.clear();
  scanScheduled = false;
}

function startHtmlObserver() {
  if (htmlObserver) return;

  htmlObserver = new MutationObserver(() => {
    if (isProbing || !globalEnabled || getCurrentSiteRule() !== "auto") return;

    const html = document.documentElement;
    const lostDarkClass = injectedFrameworkHooks.darkClass && !html.classList.contains("dark");
    const lostWikiNight = injectedFrameworkHooks.wikiNight && !html.classList.contains("skin-theme-clientpref-night");

    if (currentStatus === "framework_dark" && (lostDarkClass || lostWikiNight)) {
      clearTimeout(recheckTimer);
      recheckTimer = setTimeout(() => evaluateAndApply(), 80);
    }
  });

  htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "data-bs-theme"]
  });
}

function stopHtmlObserver() {
  if (htmlObserver) {
    htmlObserver.disconnect();
    htmlObserver = null;
  }
  clearTimeout(recheckTimer);
}

function enableSemanticDark() {
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    (document.head || document.documentElement).appendChild(style);
  }
  style.textContent = buildSemanticCSS(themeTone);
  removeEarlyVeil();

  if (document.body) {
    scanSubtree(document.body);
    startDomObserver();
  }
}

function disableSemanticDark() {
  stopDomObserver();
  removeEarlyVeil();
  const style = document.getElementById(STYLE_ID);
  if (style) style.remove();

  const marked = document.querySelectorAll("[data-sd-bg], [data-sd-text], [data-sd-border], [data-sd-keep-bg]");
  for (const el of marked) {
    delete el.dataset.sdBg;
    delete el.dataset.sdText;
    delete el.dataset.sdBorder;
    delete el.dataset.sdKeepBg;
  }

  for (const sr of activeShadowRoots) {
    if (sr._sdObserver) {
      sr._sdObserver.disconnect();
      sr._sdObserved = false;
    }
    const srStyle = sr.getElementById(STYLE_ID);
    if (srStyle) srStyle.remove();
    for (const el of sr.querySelectorAll("[data-sd-bg], [data-sd-text], [data-sd-border], [data-sd-keep-bg]")) {
      delete el.dataset.sdBg;
      delete el.dataset.sdText;
      delete el.dataset.sdBorder;
      delete el.dataset.sdKeepBg;
    }
  }
  activeShadowRoots.clear();
}

const DEFAULT_OFF_HOSTS = [
  "facebook.com",
  "messenger.com",
  "docs.google.com",
  "sheets.google.com",
  "slides.google.com",
  "figma.com",
  "notion.so",
  "canva.com",
  "chat.openai.com",
  "discord.com",
  "discord.gg",
  "github.com"
];

function isDefaultOffHost(host) {
  return DEFAULT_OFF_HOSTS.some(
    (domain) => host === domain || host.endsWith("." + domain)
  );
}

function getCurrentSiteRule() {
  const host = window.location.hostname;
  if (!host) return "auto";
  if (siteRules && Object.prototype.hasOwnProperty.call(siteRules, host)) {
    return siteRules[host];
  }
  if (defaultMode === "off") return "off";
  return isDefaultOffHost(host) ? "off" : "auto";
}

function probeAndApplyAuto() {
  if (!hasAnyInjectedHook() && isPageActuallyDark()) {
    currentStatus = "native_dark";
    disableSemanticDark();
    return;
  }

  if (hasAnyInjectedHook() && isPageActuallyDark()) {
    currentStatus = "framework_dark";
    disableSemanticDark();
    startHtmlObserver();
    return;
  }

  if (probeAttempts >= MAX_PROBE_ATTEMPTS) {
    isProbing = true;
    revertFrameworkHooks();
    isProbing = false;
    currentStatus = "smart_dark";
    enableSemanticDark();
    return;
  }

  probeAttempts++;
  isProbing = true;

  let probeStyle = document.getElementById(PROBE_STYLE_ID);
  if (!probeStyle) {
    probeStyle = document.createElement("style");
    probeStyle.id = PROBE_STYLE_ID;
    probeStyle.textContent = "* { transition: none !important; }";
    (document.head || document.documentElement).appendChild(probeStyle);
  }

  applyFrameworkHooks();
  void document.documentElement.offsetHeight;

  setTimeout(() => {
    const darkWorked = isPageActuallyDark();

    const pStyle = document.getElementById(PROBE_STYLE_ID);
    if (pStyle) pStyle.remove();

    if (darkWorked) {
      isProbing = false;
      currentStatus = "framework_dark";
      disableSemanticDark();
      startHtmlObserver();
    } else {
      revertFrameworkHooks();
      isProbing = false;
      currentStatus = "smart_dark";
      enableSemanticDark();
    }
  }, 50);
}

function evaluateAndApply() {
  const rule = getCurrentSiteRule();

  if (!globalEnabled) {
    currentStatus = "global_off";
    syncSessionCache(true);
    document.documentElement.style.colorScheme = "";
    stopHtmlObserver();
    isProbing = true;
    revertFrameworkHooks();
    isProbing = false;
    disableSemanticDark();
    return;
  }

  if (rule === "off") {
    currentStatus = "site_off";
    syncSessionCache(true);
    document.documentElement.style.colorScheme = "";
    stopHtmlObserver();
    isProbing = true;
    revertFrameworkHooks();
    isProbing = false;
    disableSemanticDark();
    return;
  }

  syncSessionCache(false);
  document.documentElement.style.colorScheme = "dark";

  if (rule === "force") {
    stopHtmlObserver();
    isProbing = true;
    revertFrameworkHooks();
    isProbing = false;
    currentStatus = "forced_dark";
    enableSemanticDark();
    return;
  }

  probeAndApplyAuto();
}

function runLifecycle() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      evaluateAndApply();
    }, { once: true });
  } else {
    evaluateAndApply();
  }

  window.addEventListener("load", () => {
    setTimeout(() => {
      if (currentStatus === "smart_dark" || currentStatus === "forced_dark") {
        if (document.body) scanSubtree(document.body);
      } else {
        evaluateAndApply();
      }
    }, 150);
  }, { once: true });
}

function syncFromStorage() {
  chrome.storage.local.get(
    { enabled: true, siteRules: {}, themeTone: "slate", defaultMode: "auto" },
    (data) => {
      globalEnabled = data.enabled;
      siteRules = data.siteRules || {};
      themeTone = data.themeTone || "slate";
      defaultMode = data.defaultMode || "auto";
      runLifecycle();
    }
  );
}

syncFromStorage();

chrome.storage.onChanged.addListener((changes) => {
  if (changes.themeTone) {
    themeTone = changes.themeTone.newValue || "slate";
    syncSessionCache(!globalEnabled || getCurrentSiteRule() === "off");
    const cssText = buildSemanticCSS(themeTone);
    const style = document.getElementById(STYLE_ID);
    if (style) style.textContent = cssText;
    for (const sr of activeShadowRoots) {
      const srStyle = sr.getElementById(STYLE_ID);
      if (srStyle) srStyle.textContent = cssText;
    }
  }

  if (changes.enabled || changes.siteRules || changes.defaultMode) {
    if (changes.enabled) globalEnabled = changes.enabled.newValue;
    if (changes.siteRules) siteRules = changes.siteRules.newValue || {};
    if (changes.defaultMode) defaultMode = changes.defaultMode.newValue || "auto";
    probeAttempts = 0;
    evaluateAndApply();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "GET_STATUS") {
    sendResponse({
      status: currentStatus,
      rule: getCurrentSiteRule(),
      enabled: globalEnabled
    });
    return true;
  }
});