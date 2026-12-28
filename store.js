const QUEUE_KEY = "tt_shared_queue";
const SETTINGS_KEY = "tt_shared_settings";

export const DEFAULT_YTDLP_EXE = "C:\\yt-dlp\\yt-dlp.exe";
export const DEFAULT_LIST_PATH = "C:\\Users\\uxzbz\\Downloads\\tiktok_urls.txt";

export async function getSettings() {
  const defaults = {
    outDir: "tiktok",
    batchFilePath: DEFAULT_LIST_PATH,
    ytDlpExe: DEFAULT_YTDLP_EXE
  };
  if (window.chrome?.storage?.local) {
    const data = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...defaults, ...(data?.[SETTINGS_KEY] || {}) };
  }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return defaults;
  }
}

export async function saveSettings(partial) {
  const next = { ...(await getSettings()), ...partial };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  if (window.chrome?.storage?.local) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  }
  return next;
}

export async function getSharedQueue() {
  if (window.chrome?.storage?.local) {
    const data = await chrome.storage.local.get(QUEUE_KEY);
    if (Array.isArray(data?.[QUEUE_KEY])) return data[QUEUE_KEY];
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function setSharedQueue(items) {
  const clean = Array.isArray(items) ? items : [];
  localStorage.setItem(QUEUE_KEY, JSON.stringify(clean));
  if (window.chrome?.storage?.local) {
    await chrome.storage.local.set({ [QUEUE_KEY]: clean });
  }
}

export function normalizeTikTokItem(input) {
  const raw = typeof input === "string" ? input.trim() : (input?.pageUrl || input?.url || "").trim();
  if (!raw) return null;

  let pageUrl = raw;
  try {
    const u = new URL(raw);
    if (!u.hostname.includes("tiktok.com")) return null;
    u.search = "";
    u.hash = "";
    pageUrl = u.toString();
  } catch {
    return null;
  }

  const idMatch = pageUrl.match(/\/video\/(\d+)/);
  const id = (typeof input === "object" && input?.id) || (idMatch ? idMatch[1] : pageUrl);
  const authorMatch = pageUrl.match(/tiktok\.com\/@([^/]+)/);
  const author =
    (typeof input === "object" && input?.author) ||
    (authorMatch ? `@${authorMatch[1]}` : "@unknown");

  return {
    id,
    pageUrl,
    author,
    caption: typeof input === "object" ? input?.caption || "" : "",
    mediaUrl: typeof input === "object" ? input?.mediaUrl || null : null,
    dlStatus: typeof input === "object" ? input?.dlStatus || null : null,
    dlError: typeof input === "object" ? input?.dlError || null : null
  };
}

export function mergeQueue(existing, incoming) {
  const map = new Map();
  for (const item of existing || []) {
    const norm = normalizeTikTokItem(item);
    if (norm) map.set(norm.pageUrl, norm);
  }
  for (const item of incoming || []) {
    const norm = normalizeTikTokItem(item);
    if (!norm) continue;
    const prev = map.get(norm.pageUrl);
    map.set(norm.pageUrl, {
      ...prev,
      ...norm,
      caption: norm.caption || prev?.caption || "",
      mediaUrl: norm.mediaUrl || prev?.mediaUrl || null,
      dlStatus: prev?.dlStatus || norm.dlStatus || null,
      dlError: prev?.dlError || norm.dlError || null
    });
  }
  return Array.from(map.values());
}

export function buildYtDlpCmd(outDir, listPath, ytDlpExe = DEFAULT_YTDLP_EXE) {
  const exe = String(ytDlpExe || DEFAULT_YTDLP_EXE).trim();
  const cleanDir = String(outDir || "tiktok").trim().replace(/[\\/]+$/, "") || "tiktok";
  const isAbs = /^[a-zA-Z]:[\\/]/.test(cleanDir) || cleanDir.startsWith("\\\\");
  const baseDir = isAbs ? cleanDir : `$env:USERPROFILE\\Downloads\\${cleanDir}`;
  const archivePath = `${baseDir}\\archive.txt`;
  const template = `${baseDir}\\%(uploader)s_%(id)s.%(ext)s`;
  const list = String(listPath || DEFAULT_LIST_PATH).trim();

  return `& "${exe}" --no-overwrites --download-archive "${archivePath}" -o "${template}" -a "${list}"`;
}