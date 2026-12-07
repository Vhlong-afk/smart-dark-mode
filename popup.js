const GITHUB_REPO_URL = "https://github.com/Vhlong-afk/smart-dark-mode";

const I18N = {
  en: {
    globalOn: "Enabled globally",
    globalOff: "Disabled globally",
    switchTitle: "Toggle extension globally",
    langBtnTitle: "Switch to Vietnamese (Tiếng Việt)",
    systemPage: "Browser / System page",
    statusSystem: "Not applicable on system pages",
    statusGlobalOff: "Disabled globally",
    statusSiteOff: "Disabled for this site",
    statusNativeDark: "Using site's native dark mode",
    statusFrameworkDark: "Activated site's built-in dark theme",
    statusForcedDark: "Forced semantic dark theme",
    statusSmartDark: "Smart dark theme active",
    statusReady: "Ready",
    modeAuto: "Auto",
    modeForce: "Force Dark",
    modeOff: "Site Off",
    toneLabel: "Dark tone",
    toneSlate: "Slate",
    toneAmoled: "AMOLED",
    reportSite: "Report broken site"
  },
  vi: {
    globalOn: "Đang bật toàn cục",
    globalOff: "Đã tắt toàn cục",
    switchTitle: "Bật/Tắt toàn bộ extension",
    langBtnTitle: "Chuyển sang tiếng Anh (English)",
    systemPage: "Trang trình duyệt / Hệ thống",
    statusSystem: "Không áp dụng cho trang hệ thống",
    statusGlobalOff: "Đã tắt toàn cục",
    statusSiteOff: "Đã tắt riêng cho trang này",
    statusNativeDark: "Đang dùng nền tối gốc của web",
    statusFrameworkDark: "Đã kích hoạt nền tối chuẩn của web",
    statusForcedDark: "Đang ép nền tối trực tiếp",
    statusSmartDark: "Đang bật chế độ tối thông minh",
    statusReady: "Sẵn sàng hoạt động",
    modeAuto: "Tự động",
    modeForce: "Ép tối",
    modeOff: "Tắt web này",
    toneLabel: "Kiểu nền tối",
    toneSlate: "Tối dịu",
    toneAmoled: "Đen tuyền",
    reportSite: "Báo lỗi hiển thị trang này"
  }
};

const globalToggle = document.getElementById("globalToggle");
const globalSubtext = document.getElementById("globalSubtext");
const globalSwitchLabel = document.getElementById("globalSwitchLabel");
const langBtn = document.getElementById("langBtn");

const domainLabel = document.getElementById("domainLabel");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");

const modeAutoBtn = document.getElementById("modeAutoBtn");
const modeForceBtn = document.getElementById("modeForceBtn");
const modeOffBtn = document.getElementById("modeOffBtn");
const modeButtons = document.querySelectorAll(".seg-btn");

const toneLabel = document.getElementById("toneLabel");
const toneSlateText = document.getElementById("toneSlateText");
const toneAmoledText = document.getElementById("toneAmoledText");
const toneButtons = document.querySelectorAll(".tone-btn");

const reportBtn = document.getElementById("reportBtn");
const reportText = document.getElementById("reportText");

let activeTabId = null;
let currentHost = null;
let lastDetectedStatus = "unknown";
let currentLang = detectSystemLang();

function detectSystemLang() {
  const uiLang = (chrome.i18n && chrome.i18n.getUILanguage
    ? chrome.i18n.getUILanguage()
    : navigator.language || "en"
  ).toLowerCase();
  return uiLang.startsWith("vi") ? "vi" : "en";
}

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key];
}

function applyLanguageTexts() {
  document.documentElement.lang = currentLang;
  langBtn.textContent = currentLang.toUpperCase();
  langBtn.title = t("langBtnTitle");
  globalSwitchLabel.title = t("switchTitle");

  modeAutoBtn.textContent = t("modeAuto");
  modeForceBtn.textContent = t("modeForce");
  modeOffBtn.textContent = t("modeOff");

  toneLabel.textContent = t("toneLabel");
  toneSlateText.textContent = t("toneSlate");
  toneAmoledText.textContent = t("toneAmoled");
  reportText.textContent = t("reportSite");
}

function updateStatusDisplay(status, enabled, rule) {
  if (status) lastDetectedStatus = status;
  statusDot.className = "dot";

  if (!currentHost) {
    statusText.textContent = t("statusSystem");
    return;
  }

  if (!enabled) {
    statusDot.classList.add("off");
    statusText.textContent = t("statusGlobalOff");
    return;
  }

  if (rule === "off" || status === "site_off") {
    statusDot.classList.add("off");
    statusText.textContent = t("statusSiteOff");
    return;
  }

  if (status === "native_dark") {
    statusDot.classList.add("native");
    statusText.textContent = t("statusNativeDark");
    return;
  }

  if (status === "framework_dark") {
    statusDot.classList.add("native");
    statusText.textContent = t("statusFrameworkDark");
    return;
  }

  if (status === "forced_dark") {
    statusDot.classList.add("active");
    statusText.textContent = t("statusForcedDark");
    return;
  }

  if (status === "smart_dark") {
    statusDot.classList.add("active");
    statusText.textContent = t("statusSmartDark");
    return;
  }

  statusDot.classList.add("active");
  statusText.textContent = t("statusReady");
}

function refreshTabStatus(enabled, rule) {
  if (!activeTabId || !currentHost) {
    updateStatusDisplay(null, enabled, rule);
    return;
  }

  chrome.tabs.sendMessage(activeTabId, { type: "GET_STATUS" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      updateStatusDisplay(null, enabled, rule);
      return;
    }
    updateStatusDisplay(res.status, enabled, rule);
  });
}

function renderUI(state) {
  const { enabled, siteRules, themeTone, uiLang } = state;
  currentLang = uiLang === "vi" || uiLang === "en" ? uiLang : detectSystemLang();

  applyLanguageTexts();

  globalToggle.checked = enabled;
  globalSubtext.textContent = enabled ? t("globalOn") : t("globalOff");

  toneButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tone === (themeTone || "slate"));
  });

  if (!currentHost) {
    domainLabel.textContent = t("systemPage");
    modeButtons.forEach((btn) => (btn.disabled = true));
    reportBtn.disabled = true;
    updateStatusDisplay(null, enabled, "auto");
    return;
  }

  domainLabel.textContent = currentHost;
  reportBtn.disabled = false;
  const currentRule = (siteRules && siteRules[currentHost]) || "auto";

  modeButtons.forEach((btn) => {
    btn.disabled = !enabled;
    btn.classList.toggle("active", btn.dataset.mode === currentRule);
  });

  refreshTabStatus(enabled, currentRule);
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (tab) {
    activeTabId = tab.id;
    if (tab.url && /^https?:\/\//.test(tab.url)) {
      currentHost = new URL(tab.url).hostname;
    }
  }

  chrome.storage.local.get(
    { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null },
    (data) => renderUI(data)
  );
});

langBtn.addEventListener("click", () => {
  const nextLang = currentLang === "en" ? "vi" : "en";
  chrome.storage.local.get(
    { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null },
    (data) => {
      chrome.storage.local.set({ uiLang: nextLang }, () => {
        renderUI({ ...data, uiLang: nextLang });
      });
    }
  );
});

globalToggle.addEventListener("change", () => {
  const nextEnabled = globalToggle.checked;
  chrome.storage.local.get(
    { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null },
    (data) => {
      chrome.storage.local.set({ enabled: nextEnabled }, () => {
        renderUI({ ...data, enabled: nextEnabled });
        setTimeout(() => refreshTabStatus(nextEnabled, (data.siteRules || {})[currentHost] || "auto"), 140);
      });
    }
  );
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!currentHost) return;
    const chosenMode = btn.dataset.mode;

    chrome.storage.local.get(
      { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null },
      (data) => {
        const updatedRules = { ...(data.siteRules || {}) };
        if (chosenMode === "auto") {
          delete updatedRules[currentHost];
        } else {
          updatedRules[currentHost] = chosenMode;
        }

        chrome.storage.local.set({ siteRules: updatedRules }, () => {
          renderUI({ ...data, siteRules: updatedRules });
          setTimeout(() => refreshTabStatus(data.enabled, chosenMode), 140);
        });
      }
    );
  });
});

toneButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const chosenTone = btn.dataset.tone;
    chrome.storage.local.get(
      { enabled: true, siteRules: {}, themeTone: "slate", uiLang: null },
      (data) => {
        chrome.storage.local.set({ themeTone: chosenTone }, () => {
          renderUI({ ...data, themeTone: chosenTone });
        });
      }
    );
  });
});

reportBtn.addEventListener("click", () => {
  if (!currentHost) return;

  const issueTitle = `[Site Report] ${currentHost}`;
  const issueBody = [
    `**Website:** \`${currentHost}\``,
    `**Detected Mode:** \`${lastDetectedStatus}\``,
    "",
    "**Describe the visual issue (e.g. invisible text, bright background, broken layout):**",
    "- "
  ].join("\n");

  const issueUrl = `${GITHUB_REPO_URL}/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;
  chrome.tabs.create({ url: issueUrl });
});