const DEFAULT_OFF_HOSTS = [
  "facebook.com",
  "messenger.com",
  "docs.google.com",
  "sheets.google.com",
  "slides.google.com",
  "figma.com",
  "notion.so",
  "canva.com"
];

function isDefaultOffHost(host) {
  return DEFAULT_OFF_HOSTS.some(
    (domain) => host === domain || host.endsWith("." + domain)
  );
}

chrome.commands.onCommand.addListener((command) => {
  if (command !== "toggle-site-dark") return;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab || !tab.url || !/^https?:\/\//.test(tab.url)) return;

    const host = new URL(tab.url).hostname;
    if (!host) return;

    chrome.storage.local.get(
      { enabled: true, siteRules: {}, defaultMode: "auto" },
      (data) => {
        const siteRules = { ...(data.siteRules || {}) };
        const defaultMode = data.defaultMode || "auto";
        const effectiveDefaultRule =
          defaultMode === "off" ? "off" : isDefaultOffHost(host) ? "off" : "auto";

        const currentRule = Object.prototype.hasOwnProperty.call(siteRules, host)
          ? siteRules[host]
          : effectiveDefaultRule;

        // Nếu đang tắt toàn cục -> bật lại toàn cục và kích hoạt tối cho trang này
        if (!data.enabled) {
          if (effectiveDefaultRule === "off") {
            siteRules[host] = "auto";
          } else {
            delete siteRules[host];
          }
          chrome.storage.local.set({ enabled: true, siteRules });
          return;
        }

        // Đảo trạng thái giữa Bật (auto) và Tắt (off) cho trang hiện tại
        const nextRule = currentRule === "off" ? "auto" : "off";
        if (nextRule === effectiveDefaultRule) {
          delete siteRules[host];
        } else {
          siteRules[host] = nextRule;
        }

        chrome.storage.local.set({ siteRules });
      }
    );
  });
});