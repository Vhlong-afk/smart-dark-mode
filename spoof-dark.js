(() => {
  const EARLY_STYLE_ID = "smart-dark-early-veil";

  let cached = null;
    try {
      const raw = sessionStorage.getItem("__sd_cache") || localStorage.getItem("__sd_cache");
      if (raw) cached = JSON.parse(raw);
    } catch (e) {}

  // Nếu tab này đã đánh dấu tắt extension hoặc tắt riêng cho trang -> không can thiệp
  const isDisabled =
    (cached && cached.disabled === true) ||
    (() => {
      try {
        return sessionStorage.getItem("__smart_dark_disabled") === "1";
      } catch (e) {
        return false;
      }
    })();

  if (isDisabled) return;

  // 1. Giả lập prefers-color-scheme: dark ngay lập tức
  const originalMatchMedia = window.matchMedia.bind(window);
  window.matchMedia = function (query) {
    if (typeof query === "string" && query.includes("prefers-color-scheme")) {
      const wantsDark = query.includes("dark");
      return {
        matches: wantsDark,
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() {
          return false;
        }
      };
    }
    return originalMatchMedia(query);
  };

  // 2. Phủ nền tối tức thì trước khi trình duyệt vẽ khung hình đầu tiên (chống chớp trắng)
  const bg =
    cached && cached.tone === "amoled"
      ? "#000000"
      : cached && cached.tone === "warm"
      ? "#161310"
      : "#121316";
  const style = document.createElement("style");
  style.id = EARLY_STYLE_ID;
  style.textContent = `
    html, body {
      background-color: ${bg} !important;
      color-scheme: dark !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
})();