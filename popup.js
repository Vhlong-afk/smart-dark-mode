const GITHUB_REPO_URL = "https://github.com/Vhlong-afk/smart-dark-mode";

const globalToggle = document.getElementById("globalToggle");
const globalSubtext = document.getElementById("globalSubtext");
const domainLabel = document.getElementById("domainLabel");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const modeButtons = document.querySelectorAll(".seg-btn");
const toneButtons = document.querySelectorAll(".tone-btn");
const reportBtn = document.getElementById("reportBtn");

let activeTabId = null;
let currentHost = null;
let lastDetectedStatus = "unknown";

function updateStatusDisplay(status, enabled, rule) {
  if (status) lastDetectedStatus = status;
  statusDot.className = "dot";

  if (!currentHost) {
    statusText.textContent = "Không áp dụng cho trang hệ thống";
    return;
  }

  if (!enabled) {
    statusDot.classList.add("off");
    statusText.textContent = "Đã tắt toàn cục";
    return;
  }

  if (rule === "off" || status === "site_off") {
    statusDot.classList.add("off");
    statusText.textContent = "Đã tắt riêng cho trang này";
    return;
  }

  if (status === "native_dark") {
    statusDot.classList.add("native");
    statusText.textContent = "Đang dùng nền tối gốc của web";
    return;
  }

  if (status === "framework_dark") {
    statusDot.classList.add("native");
    statusText.textContent = "Đã kích hoạt nền tối chuẩn của web";
    return;
  }

  if (status === "forced_dark") {
    statusDot.classList.add("active");
    statusText.textContent = "Đang ép nền tối trực tiếp";
    return;
  }

  if (status === "smart_dark") {
    statusDot.classList.add("active");
    statusText.textContent = "Đang bật chế độ tối thông minh";
    return;
  }

  statusDot.classList.add("active");
  statusText.textContent = "Sẵn sàng hoạt động";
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
  const { enabled, siteRules, themeTone } = state;

  globalToggle.checked = enabled;
  globalSubtext.textContent = enabled ? "Đang bật toàn cục" : "Đã tắt toàn cục";

  toneButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tone === (themeTone || "slate"));
  });

  if (!currentHost) {
    domainLabel.textContent = "Trang trình duyệt / Hệ thống";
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
    { enabled: true, siteRules: {}, themeTone: "slate" },
    (data) => renderUI(data)
  );
});

globalToggle.addEventListener("change", () => {
  const nextEnabled = globalToggle.checked;
  chrome.storage.local.get(
    { enabled: true, siteRules: {}, themeTone: "slate" },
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
      { enabled: true, siteRules: {}, themeTone: "slate" },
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
      { enabled: true, siteRules: {}, themeTone: "slate" },
      (data) => {
        chrome.storage.local.set({ themeTone: chosenTone }, () => {
          renderUI({ ...data, themeTone: chosenTone });
        });
      }
    );
  });
});

// Mở trang tạo GitHub Issue điền sẵn thông tin trang web đang gặp lỗi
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