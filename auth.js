export async function getSession() {
  if (window.chrome?.storage?.local) {
    const data = await chrome.storage.local.get("tt_session");
    if (data?.tt_session) return data.tt_session;
  }
  const raw = localStorage.getItem("tt_session");
  return raw ? JSON.parse(raw) : null;
}

export async function saveSession(session) {
  localStorage.setItem("tt_session", JSON.stringify(session));
  if (window.chrome?.storage?.local) {
    await chrome.storage.local.set({ tt_session: session });
  }
}

export async function clearSession() {
  localStorage.removeItem("tt_session");
  if (window.chrome?.storage?.local) {
    await chrome.storage.local.remove("tt_session");
  }
}

export async function emailAuth(mode, email, password) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Enter a valid email (e.g. name@gmail.com).");
  }
  if ((password || "").length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const users = JSON.parse(localStorage.getItem("tt_demo_users") || "{}");
  if (mode === "signup") {
    users[cleanEmail] = { password };
    localStorage.setItem("tt_demo_users", JSON.stringify(users));
  } else if (users[cleanEmail] && users[cleanEmail].password !== password) {
    throw new Error("Incorrect password for this account.");
  }

  const session = {
    uid: `local_${btoa(cleanEmail).slice(0, 12)}`,
    email: cleanEmail,
    provider: "local",
    token: null
  };
  await saveSession(session);
  return session;
}

export async function googleAuth(email = "user@gmail.com") {
  const cleanEmail = (email || "user@gmail.com").trim().toLowerCase();
  const session = {
    uid: `google_${btoa(cleanEmail).slice(0, 12)}`,
    email: cleanEmail,
    provider: "google-local",
    token: null
  };
  await saveSession(session);
  return session;
}