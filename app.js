import { getSession, emailAuth, googleAuth, clearSession } from "./auth.js";
import {
  getSettings,
  saveSettings,
  getSharedQueue,
  setSharedQueue,
  normalizeTikTokItem,
  mergeQueue,
  buildYtDlpCmd
} from "./store.js";

let mode = "login";
let queue = [];
let settings = null;

const userBadge = document.getElementById("userBadge");
const logoutBtn = document.getElementById("logoutBtn");
const authView = document.getElementById("authView");
const appView = document.getElementById("appView");

const modeLogin = document.getElementById("modeLogin");
const modeSignup = document.getElementById("modeSignup");
const emailInput = document.getElementById("emailInput");
const passInput = document.getElementById("passInput");
const submitAuthBtn = document.getElementById("submitAuthBtn");
const googleAuthBtn = document.getElementById("googleAuthBtn");
const authMsg = document.getElementById("authMsg");

const outDirInput = document.getElementById("outDirInput");
const listPathInput = document.getElementById("listPathInput");
const pastePathBtn = document.getElementById("pastePathBtn");
const copyBatchCmdBtn = document.getElementById("copyBatchCmdBtn");
const urlInput = document.getElementById("urlInput");
const addUrlBtn = document.getElementById("addUrlBtn");
const exportTxtBtn = document.getElementById("exportTxtBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const cmdPreview = document.getElementById("cmdPreview");
const queueCount = document.getElementById("queueCount");
const queueList = document.getElementById("queueList");

function refreshCmd() {
  const cmd = buildYtDlpCmd(
    outDirInput.value || "tiktok",
    listPathInput.value,
    settings?.ytDlpExe
  );
  cmdPreview.textContent = cmd;
  return cmd;
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderQueue() {
  queueCount.textContent = String(queue.length);
  queueList.innerHTML = "";
  for (const item of queue) {
    const row = document.createElement("div");
    row.className = "item";

    const info = document.createElement("div");
    info.style.minWidth = "0";
    info.style.flex = "1";
    info.innerHTML = `
      <div><strong>${item.author}</strong> · ${item.id}</div>
      <div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.pageUrl}</div>
    `;

    const rmBtn = document.createElement("button");
    rmBtn.textContent = "Remove";
    rmBtn.onclick = async () => {
      queue = queue.filter((x) => x.pageUrl !== item.pageUrl);
      await setSharedQueue(queue);
      renderQueue();
    };

    row.append(info, rmBtn);
    queueList.appendChild(row);
  }
}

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

googleAuthBtn.onclick = async () => {
  const session = await googleAuth(emailInput.value || "user@gmail.com");
  authMsg.textContent = `Signed in as ${session.email}`;
  await init();
};

logoutBtn.onclick = async () => {
  await clearSession();
  await init();
};

outDirInput.oninput = async () => {
  settings = await saveSettings({ outDir: outDirInput.value });
  refreshCmd();
};

listPathInput.oninput = async () => {
  settings = await saveSettings({ batchFilePath: listPathInput.value });
  refreshCmd();
};

pastePathBtn.onclick = async () => {
  try {
    const text = (await navigator.clipboard.readText()).trim().replace(/^"+|"+$/g, "");
    if (!text) return;
    listPathInput.value = text;
    settings = await saveSettings({ batchFilePath: text });
    refreshCmd();
    cmdPreview.textContent = `${refreshCmd()}\n\n# Pasted file path.`;
  } catch {
    cmdPreview.textContent = `${refreshCmd()}\n\n# Clipboard blocked—paste with Ctrl+V.`;
  }
};

copyBatchCmdBtn.onclick = async () => {
  const cmd = refreshCmd();
  await navigator.clipboard.writeText(cmd);
  cmdPreview.textContent = `${cmd}\n\n# Copied to clipboard.`;
};

addUrlBtn.onclick = async () => {
  const item = normalizeTikTokItem(urlInput.value);
  if (!item) {
    cmdPreview.textContent = `${refreshCmd()}\n\n# Enter a valid tiktok.com video URL.`;
    return;
  }
  queue = mergeQueue(queue, [item]);
  await setSharedQueue(queue);
  urlInput.value = "";
  renderQueue();
};

exportTxtBtn.onclick = () => {
  downloadFile(queue.map((x) => x.pageUrl).join("\n"), "tiktok_urls.txt", "text/plain");
};

exportJsonBtn.onclick = () => {
  downloadFile(JSON.stringify(queue, null, 2), "tiktok_queue.json", "application/json");
};

async function init() {
  const session = await getSession();
  if (!session) {
    authView.classList.remove("hidden");
    appView.classList.add("hidden");
    logoutBtn.classList.add("hidden");
    userBadge.textContent = "Not signed in";
    return;
  }

  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  userBadge.textContent = `${session.email} (${session.provider})`;

  settings = await getSettings();
  outDirInput.value = settings.outDir;
  listPathInput.value = settings.batchFilePath;
  queue = await getSharedQueue();
  refreshCmd();
  renderQueue();
}

init();