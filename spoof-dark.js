(() => {
  try {
    if (sessionStorage.getItem("__smart_dark_disabled") === "1") return;
  } catch (e) {
    // Bỏ qua nếu trang chặn truy cập sessionStorage trong iframe sandbox
  }

  const origMatchMedia = window.matchMedia;
  window.matchMedia = function (query) {
    if (typeof query === "string" && query.includes("prefers-color-scheme")) {
      const isDarkQuery = query.includes("dark");
      return {
        matches: isDarkQuery,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false
      };
    }
    return origMatchMedia.apply(this, arguments);
  };
})();