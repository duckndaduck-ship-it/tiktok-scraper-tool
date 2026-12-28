import { getSession, emailAuth, googleAuth, clearSession } from "./auth.js";
import {
  getSettings,
  saveSettings,
  getSharedQueue,
  setSharedQueue,
  mergeQueue,
  buildYtDlpCmd
} from "./store.js";

let mode = "login";
let items = [];
let settings = null;
const selected = new Set();

const gateBox = document.getElementById("gateBox");
const mainBox = document.getElementById("mainBox");
const acctLabel = document.getElementById("acctLabel");
const signOutBtn = document.getElementById("signOutBtn");
const modeLogin = document.getElementById("modeLogin");
const modeSignup = document.getElementById("modeSignup");
const submitAuthBtn = document.getElementById("submitAuthBtn");
const emailInput = document.getElementById("emailInput");
const passInput = document.getElementById("passInput");
const authMsg = document.getElementById("authMsg");

const outDirInput = document.getElementById("outDirInput");
const listPathInput = document.getElementById("listPathInput");
const cmdPreview = document.getElementById("cmdPreview");

const scrapeBtn = document.getElementById("scrapeBtn");
const selectAllBtn = document.getElementById("selectAllBtn");
const dlDirectBtn = document.getElementById("dlDirectBtn");
const exportTxtBtn = document.getElementById("exportTxtBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const searchInput = document.getElementById("searchInput");
const statusEl = document.getElementById("status");
const listEl = document.getElementById("list");

function syncCommandPreview() {
  cmdPreview.textContent = buildYtDlpCmd(
    outDirInput.value || "tiktok",
    listPathInput.value,
    settings?.ytDlpExe
  );
}

outDirInput.oninput = async () => {
  settings = await saveSettings({ outDir: outDirInput.value });
  syncCommandPreview();
};

listPathInput.oninput = async () => {
  settings = await saveSettings({ batchFilePath: listPathInput.value });
  syncCommandPreview();
};

document.getElementById("pastePathBtn").onclick = async () => {
  try {
    const text = (await navigator.clipboard.readText()).trim().replace(/^"+|"+$/g, "");
    if (!text) return;
    listPathInput.value = text;
    settings = await saveSettings({ batchFilePath: text });
    syncCommandPreview();
    statusEl.textContent = "Pasted yt-dlp list path.";
  } catch {
    statusEl.textContent = "Clipboard blocked—paste with Ctrl+V.";
  }
};

document.getElementById("copyCmdBtn").onclick = async () => {
  await navigator.clipboard.writeText(cmdPreview.textContent);
  statusEl.textContent = "Copied yt-dlp batch command.";
};

function setMode(next) {
  mode = next;
  modeLogin.classList.toggle("primary", mode === "login");
  modeSignup.classList.toggle("primary", mode === "signup");
  submitAuthBtn.textContent = mode === "login" ? "Log In" : "Create Account";
}

modeLogin.onclick = () => setMode("login");
modeSignup.onclick = () => setMode("signup");

submitAuthBtn.onclick = async () => {
  try {
    const session = await emailAuth(mode, emailInput.value, passInput.value);
    authMsg.textContent = `Signed in as ${session.email}`;
    passInput.value = "";
    await init();
  } catch (err) {
    authMsg.textContent = err.message;
  }
};

document.getElementById("googleBtn").onclick = async () => {
  const session = await googleAuth(emailInput.value || "user@gmail.com");
  authMsg.textContent = `Signed in as ${session.email}`;
  await init();
};

signOutBtn.onclick = async () => {
  const prev = await getSession();
  await clearSession();
  items = [];
  selected.clear();
  listEl.innerHTML = "";
  if (prev?.email && emailInput) emailInput.value = prev.email;
  await init();
};

document.getElementById("openSiteBtn").onclick = () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("app.html") });
};

function filteredItems() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (x) =>
      x.author.toLowerCase().includes(q) ||
      (x.caption || "").toLowerCase().includes(q) ||
      x.id.includes(q)
  );
}

function updateControls() {
  const hasItems = items.length > 0;
  selectAllBtn.disabled = !hasItems;
  exportJsonBtn.disabled = !hasItems;
  exportTxtBtn.disabled = !hasItems && selected.size === 0;
  dlDirectBtn.disabled = !items.some((x) => selected.has(x.id) && x.mediaUrl);
}

function renderList() {
  const list = filteredItems();
  listEl.innerHTML = "";
  for (const x of list) {
    const row = document.createElement("div");
    row.className = "item";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = selected.has(x.id);
    cb.onchange = () => {
      if (cb.checked) selected.add(x.id);
      else selected.delete(x.id);
      updateControls();
    };

    const pillClass =
      x.dlStatus === "complete" ? "ok" : x.dlStatus === "failed" ? "err" : x.mediaUrl ? "ok" : "";
    const pillText =
      x.dlStatus === "complete"
        ? "Downloaded"
        : x.dlStatus === "failed"
          ? `Blocked (${x.dlError || "no permission"})`
          : x.mediaUrl
            ? "Direct MP4"
            : "Page link (use yt-dlp)";

    const meta = document.createElement("div");
    meta.style.flex = "1";
    meta.style.minWidth = "0";
    meta.innerHTML = `
      <div><strong>${x.author}</strong> · ${x.id}</div>
      <div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${x.caption || x.pageUrl}</div>
      <span class="pill ${pillClass}">${pillText}</span>
    `;

    const copyBtn = document.createElement("button");
    copyBtn.textContent = "Copy";
    copyBtn.onclick = async () => {
      await navigator.clipboard.writeText(x.pageUrl);
      statusEl.textContent = `Copied ${x.pageUrl}`;
    };

    row.append(cb, meta, copyBtn);
    listEl.appendChild(row);
  }
  updateControls();
}

searchInput.oninput = renderList;

scrapeBtn.onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.includes("tiktok.com")) {
    statusEl.textContent = "Switch to a tiktok.com tab and refresh if needed.";
    return;
  }
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: "SCRAPE_TIKTOK" });
    items = mergeQueue(items, res?.items || []);
    selected.clear();
    items.forEach((x) => selected.add(x.id));
    await setSharedQueue(items);
    statusEl.textContent = `Scraped ${res?.items?.length || 0} video(s); queue total: ${items.length}.`;
    renderList();
  } catch {
    statusEl.textContent = "Content script not ready—refresh the TikTok tab.";
  }
};

selectAllBtn.onclick = () => {
  const vis = filteredItems();
  const all = vis.every((x) => selected.has(x.id));
  if (all) vis.forEach((x) => selected.delete(x.id));
  else vis.forEach((x) => selected.add(x.id));
  renderList();
};

dlDirectBtn.onclick = async () => {
  const chosen = items.filter((x) => selected.has(x.id) && x.mediaUrl);
  statusEl.textContent = `Checking ${chosen.length} direct download(s)...`;
  const res = await chrome.runtime.sendMessage({
    type: "DOWNLOAD_ITEMS",
    items: chosen,
    outDir: outDirInput.value || "tiktok"
  });
  const results = res?.results || [];
  const byId = new Map(results.map((r) => [r.id, r]));
  items = items.map((x) =>
    byId.has(x.id)
      ? { ...x, dlStatus: byId.get(x.id).status, dlError: byId.get(x.id).error }
      : x
  );
  await setSharedQueue(items);
  const ok = results.filter((r) => r.status === "complete").length;
  const failed = results.filter((r) => r.status === "failed").length;
  statusEl.textContent = `Complete: ${ok} · Blocked/Failed: ${failed} (use yt-dlp for blocked items)`;
  renderList();
};

function downloadBlob(text, name, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

exportTxtBtn.onclick = () => {
  const source = selected.size ? items.filter((x) => selected.has(x.id)) : items;
  downloadBlob(source.map((x) => x.pageUrl).join("\n"), "tiktok_urls.txt", "text/plain");
};

exportJsonBtn.onclick = () =>
  downloadBlob(JSON.stringify(items, null, 2), "tiktok_scraped.json", "application/json");

async function init() {
  const session = await getSession();
  if (!session) {
    gateBox.classList.remove("hidden");
    mainBox.classList.add("hidden");
    signOutBtn.classList.add("hidden");
    acctLabel.textContent = "Not signed in";
    return;
  }
  gateBox.classList.add("hidden");
  mainBox.classList.remove("hidden");
  signOutBtn.classList.remove("hidden");
  acctLabel.textContent = `${session.email} (${session.provider})`;

  settings = await getSettings();
  outDirInput.value = settings.outDir;
  listPathInput.value = settings.batchFilePath;
  syncCommandPreview();

  items = await getSharedQueue();
  selected.clear();
  items.forEach((x) => selected.add(x.id));
  renderList();
}

init();