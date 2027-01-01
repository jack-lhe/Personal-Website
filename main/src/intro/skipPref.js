// The visitor's "skip intro" choice. Storage can be blocked, in which case the
// choice simply lasts for the current visit (held in Root's state).
const KEY = "jh-skip-intro";

export function getSkip() {
  try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; }
}

export function setSkip(value) {
  try {
    if (value) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch (e) { /* storage blocked */ }
}
