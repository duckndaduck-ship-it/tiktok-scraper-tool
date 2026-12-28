function sanitizeSegment(name) {
  return String(name || "unknown").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 80);
}

function normalizeOutDir(outDir) {
  const cleaned = String(outDir || "tiktok")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.\./g, "");
  return cleaned || "tiktok";
}

function waitForDownload(downloadId) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      chrome.downloads.onChanged.removeListener(onChanged);
      resolve({ state: "in_progress_or_queued" });
    }, 8000);

    function onChanged(delta) {
      if (delta.id !== downloadId) return;
      if (delta.state?.current === "complete") {
        clearTimeout(timeout);
        chrome.downloads.onChanged.removeListener(onChanged);
        resolve({ state: "complete" });
      } else if (delta.state?.current === "interrupted") {
        clearTimeout(timeout);
        chrome.downloads.onChanged.removeListener(onChanged);
        resolve({
          state: "failed",
          error: delta.error?.current || "INTERRUPTED"
        });
      }
    }

    chrome.downloads.onChanged.addListener(onChanged);
  });
}

async function downloadItems(items, outDir = "tiktok") {
  const folder = normalizeOutDir(outDir);
  const results = [];

  for (const item of items) {
    if (!item?.mediaUrl) {
      results.push({ id: item?.id, status: "skipped_no_direct_media_url" });
      continue;
    }

    const filename = `${folder}/${sanitizeSegment(item.author)}_${item.id}.mp4`;
    try {
      const downloadId = await chrome.downloads.download({
        url: item.mediaUrl,
        filename,
        conflictAction: "uniquify",
        saveAs: false
      });
      const outcome = await waitForDownload(downloadId);
      results.push({
        id: item.id,
        downloadId,
        status: outcome.state,
        error: outcome.error || null
      });
    } catch (err) {
      results.push({
        id: item.id,
        status: "failed",
        error: err?.message || String(err)
      });
    }

    await new Promise((r) => setTimeout(r, 350));
  }

  return results;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "DOWNLOAD_ITEMS") {
    downloadItems(message.items || [], message.outDir).then((results) =>
      sendResponse({ ok: true, results })
    );
    return true;
  }
});