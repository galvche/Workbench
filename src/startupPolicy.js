/**
 * Determines whether the launcher webview should open automatically on startup.
 * @param {object} params
 * @param {"always"|"empty"|"never"} params.mode Configured startup mode.
 * @param {boolean} params.hasWorkspaceFolders Whether VS Code already has open workspace folders.
 * @param {number} params.skipUntil Timestamp (ms) until which auto-open is suppressed.
 * @param {number} [params.now] Current timestamp (ms).
 * @returns {{ shouldOpen: boolean, clearSkipFlag: boolean }}
 */
function evaluateStartupPolicy({ mode, hasWorkspaceFolders, skipUntil, now = Date.now() }) {
  if (skipUntil && now < skipUntil) {
    return { shouldOpen: false, clearSkipFlag: true };
  }

  const clearSkipFlag = Boolean(skipUntil);

  if (mode === "never") {
    return { shouldOpen: false, clearSkipFlag };
  }

  if (mode === "empty") {
    return { shouldOpen: !hasWorkspaceFolders, clearSkipFlag };
  }

  return { shouldOpen: true, clearSkipFlag };
}

module.exports = {
  evaluateStartupPolicy
};
