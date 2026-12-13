importScripts("settings.js", "segments.js");

// Save the effective defaults too, so future updates can change their defaults
// without changing an existing installation's preferences.
async function saveMissingDefaults() {
  const saved = await chrome.storage.local.get(Object.keys(focusDefaults));
  const missing = Object.entries(focusDefaults).filter(([key]) => !Object.hasOwn(saved, key));
  if (missing.length) await chrome.storage.local.set(Object.fromEntries(missing));
}
saveMissingDefaults();
