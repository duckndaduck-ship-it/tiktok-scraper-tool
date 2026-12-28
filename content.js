(() => {
  function extractVideoId(url) {
    const match = url.match(/\/video\/(\d+)/);
    return match ? match[1] : null;
  }

  function scrapeTikTokVideos() {
    const seen = new Map();
    const anchors = document.querySelectorAll('a[href*="/video/"]');

    for (const a of anchors) {
      const fullUrl = new URL(a.href, location.origin).href.split("?")[0];
      const id = extractVideoId(fullUrl);
      if (!id) continue;

      const card =
        a.closest('[data-e2e="user-post-item"]') ||
        a.closest('[data-e2e="recommend-list-item-container"]') ||
        a.closest("article") ||
        a.parentElement;

      const authorMatch = fullUrl.match(/tiktok\.com\/@([^/]+)\/video\//);
      const author = authorMatch ? `@${authorMatch[1]}` : "@unknown";

      const descEl = card?.querySelector(
        '[data-e2e="video-desc"], [data-e2e="browse-video-desc"], img[alt]'
      );
      const caption = (
        descEl?.getAttribute("alt") ||
        descEl?.textContent ||
        ""
      )
        .trim()
        .slice(0, 140);

      const videoEl = card?.querySelector("video");
      const mediaUrl =
        videoEl?.currentSrc ||
        videoEl?.src ||
        videoEl?.querySelector("source")?.src ||
        null;

      const usableMedia =
        mediaUrl && !mediaUrl.startsWith("blob:") ? mediaUrl : null;

      if (!seen.has(id)) {
        seen.set(id, { id, pageUrl: fullUrl, author, caption, mediaUrl: usableMedia });
      } else if (usableMedia && !seen.get(id).mediaUrl) {
        seen.get(id).mediaUrl = usableMedia;
      }
    }

    return Array.from(seen.values());
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "SCRAPE_TIKTOK") {
      sendResponse({ ok: true, items: scrapeTikTokVideos() });
    }
  });
})();