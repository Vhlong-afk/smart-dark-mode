const GITHUB_REPO_URL = "https://github.com/Vhlong-afk/smart-dark-mode";
const DEFAULT_OFF_HOSTS = [
  "facebook.com", "messenger.com", "docs.google.com",
  "sheets.google.com", "slides.google.com", "figma.com", "notion.so", "canva.com"
];

const I18N = {
  en: {
    globalOn: "Enabled globally",
    globalSelected: "Selected sites only",
    globalOff: "Disabled globally",
    switchTitle: "Toggle extension",
    langTitle: "Chuyển sang Tiếng Việt",
    sysPage: "Browser / System page",
    stSys: "Not applicable on system pages",
    stGlobalOff: "Disabled globally",
    stSiteOff: "Disabled for this site",
    stNative: "Native dark mode active",
    stFramework: "Site's built-in dark theme",
    stForced: "Forced dark theme",
    stSmart: "Smart dark theme active",
    stReady: "Ready",
    modeAuto: "Auto",
    modeForce: "Force",
    modeOff: "Off",
    scopeLabel: "Apply to",
    scopeAuto: "All sites",
    scopeOff: "Selected",
    toneLabel: "Dark palette",
    toneSlate: "Slate",
    toneWarm: "Warm",
    toneAmoled: "AMOLED",
    report: "Report site"
  },
  vi: {
    globalOn: "Đang bật toàn cục",
    globalSelected: "Chỉ bật trang đã chọn",
    globalOff: "Đã tắt toàn cục",
    switchTitle: "Bật/Tắt toàn bộ extension",
    langTitle: "Switch to English",
    sysPage: "Trang trình duyệt / Hệ thống",
    stSys: "Không áp dụng cho trang hệ thống",
    stGlobalOff: "Đã tắt toàn cục",
    stSiteOff: "Đã tắt riêng cho trang này",
    stNative: "Đang dùng nền tối gốc",
    stFramework: "Đã bật nền tối chuẩn của web",
    stForced: "Đang ép nền tối trực tiếp",
    stSmart: "Đang bật tối thông minh",
    stReady: "Sẵn sàng",
    modeAuto: "Tự động",
    modeForce: "Ép tối",
    modeOff: "Tắt web",
    scopeLabel: "Phạm vi",
    scopeAuto: "Mọi trang",
    scopeOff: "Chọn lọc",
    toneLabel: "Bảng màu nền tối",
    toneSlate: "Tối dịu",
    toneWarm: "Tối ấm",
    toneAmoled: "Đen tuyền",
    report: "Báo lỗi trang"
  }
};

const $ = (id) => document.getElementById(id);
const DEFAULTS = { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null, defaultMode: "auto" };

let state = { ...DEFAULTS };
let activeTabId = null;
let currentHost = null;
let lastStatus = "unknown";

const isDefaultOff = (host) =>
  Boolean(host) && DEFAULT_OFF_HOSTS.some((d) => host === d || host.endsWith("." + d));

const getEffectiveDefaultRule = () =>
  state.defaultMode === "off" || isDefaultOff(currentHost) ? "off" : "auto";

const getCurrentRule = () =>
  currentHost && Object.prototype.hasOwnProperty.call(state.siteRules, currentHost)
    ? state.siteRules[currentHost]
    : getEffectiveDefaultRule();

const getLang = () => {
  if (state.uiLang === "vi" || state.uiLang === "en") return state.uiLang;
  const sys = (chrome.i18n?.getUILanguage?.() || navigator.language || "en").toLowerCase();
  return sys.startsWith("vi") ? "vi" : "en";
};

const t = (key) => I18N[getLang()][key] || I18N.en[key];

function updateStatusBadge(status) {
  if (status) lastStatus = status;
  const dot = $("statusDot");
  const txt = $("statusText");
  dot.className = "dot";

  if (!currentHost) { txt.textContent = t("stSys"); return; }
  if (!state.enabled) { dot.classList.add("off"); txt.textContent = t("stGlobalOff"); return; }

  const rule = getCurrentRule();
  if (rule === "off" || lastStatus === "site_off") {
    dot.classList.add("off"); txt.textContent = t("stSiteOff"); return;
  }

  const map = {
    native_dark: ["native", "stNative"],
    framework_dark: ["native", "stFramework"],
    forced_dark: ["active", "stForced"],
    smart_dark: ["active", "stSmart"]
  };
  const [cls, key] = map[lastStatus] || ["active", "stReady"];
  dot.classList.add(cls);
  txt.textContent = t(key);
}

function queryTabStatus() {
  if (!activeTabId || !currentHost) return updateStatusBadge(null);
  chrome.tabs.sendMessage(activeTabId, { type: "GET_STATUS" }, (res) => {
    updateStatusBadge(!chrome.runtime.lastError && res ? res.status : null);
  });
}

function render() {
  const lang = getLang();
  document.documentElement.lang = lang;
  $("langBtn").textContent = lang.toUpperCase();
  $("langBtn").title = t("langTitle");
  $("globalSwitchLabel").title = t("switchTitle");

  $("modeAutoBtn").textContent = t("modeAuto");
  $("modeForceBtn").textContent = t("modeForce");
  $("modeOffBtn").textContent = t("modeOff");
  $("scopeLabel").textContent = t("scopeLabel");
  $("scopeAutoBtn").textContent = t("scopeAuto");
  $("scopeOffBtn").textContent = t("scopeOff");
  $("toneLabel").textContent = t("toneLabel");
  $("toneSlateText").textContent = t("toneSlate");
  $("toneWarmText").textContent = t("toneWarm");
  $("toneAmoledText").textContent = t("toneAmoled");
  $("reportText").textContent = t("report");

  $("heroHeader").classList.toggle("is-off", !state.enabled);
  $("globalToggle").checked = state.enabled;
  $("globalSubtext").textContent = !state.enabled
    ? t("globalOff")
    : state.defaultMode === "off"
    ? t("globalSelected")
    : t("globalOn");

  document.querySelectorAll("[data-scope]").forEach((b) => {
    b.disabled = !state.enabled;
    b.classList.toggle("active", b.dataset.scope === state.defaultMode);
  });

  document.querySelectorAll("[data-tone]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tone === state.themeTone);
  });

  const modeBtns = document.querySelectorAll("[data-mode]");
  if (!currentHost) {
    $("domainLabel").textContent = t("sysPage");
    modeBtns.forEach((b) => (b.disabled = true));
    $("reportBtn").disabled = true;
    return updateStatusBadge(null);
  }

  $("domainLabel").textContent = currentHost;
  $("reportBtn").disabled = false;
  const activeRule = getCurrentRule();
  modeBtns.forEach((b) => {
    b.disabled = !state.enabled;
    b.classList.toggle("active", b.dataset.mode === activeRule);
  });

  queryTabStatus();
}

function savePatch(patch, refreshDelay = 0) {
  state = { ...state, ...patch };
  chrome.storage.local.set(patch, () => {
    render();
    if (refreshDelay > 0) setTimeout(queryTabStatus, refreshDelay);
  });
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (tab) {
    activeTabId = tab.id;
    if (tab.url && /^https?:\/\//.test(tab.url)) currentHost = new URL(tab.url).hostname;
  }
  chrome.storage.local.get(DEFAULTS, (data) => {
    state = { ...DEFAULTS, ...data };
    render();
  });
});

chrome.storage.onChanged.addListener((changes) => {
  for (const k of Object.keys(changes)) {
    if (k in state) state[k] = changes[k].newValue;
  }
  render();
  setTimeout(queryTabStatus, 140);
});

$("langBtn").addEventListener("click", () => {
  savePatch({ uiLang: getLang() === "en" ? "vi" : "en" });
});

$("globalToggle").addEventListener("change", (e) => {
  savePatch({ enabled: e.target.checked }, 140);
});

document.querySelectorAll("[data-scope]").forEach((b) => {
  b.addEventListener("click", () => savePatch({ defaultMode: b.dataset.scope }, 140));
});

document.querySelectorAll("[data-tone]").forEach((b) => {
  b.addEventListener("click", () => savePatch({ themeTone: b.dataset.tone }));
});

document.querySelectorAll("[data-mode]").forEach((b) => {
  b.addEventListener("click", () => {
    if (!currentHost) return;
    const chosen = b.dataset.mode;
    const rules = { ...state.siteRules };
    if (chosen === getEffectiveDefaultRule()) delete rules[currentHost];
    else rules[currentHost] = chosen;
    savePatch({ siteRules: rules }, 140);
  });
});

$("reportBtn").addEventListener("click", () => {
  if (!currentHost) return;
  const title = `[Site Report] ${currentHost}`;
  const body = `**Website:** \`${currentHost}\`\n**Detected Mode:** \`${lastStatus}\`\n\n**Visual issue:**\n- `;
  chrome.tabs.create({
    url: `${GITHUB_REPO_URL}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
  });
});