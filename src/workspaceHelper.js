const { normalizeRoutePath } = require("./routeStore");

/**
 * Normalizes command arguments (single Uri, array of Uris, or string paths)
 * into deduplicated normalized filesystem path strings.
 * @param {unknown} primaryArg
 * @param {unknown} [multiArg]
 * @returns {string[]}
 */
function extractTargetPaths(primaryArg, multiArg) {
  const rawItems = [];
  if (Array.isArray(multiArg) && multiArg.length > 0) {
    rawItems.push(...multiArg);
  } else if (Array.isArray(primaryArg)) {
    rawItems.push(...primaryArg);
  } else if (primaryArg !== undefined && primaryArg !== null) {
    rawItems.push(primaryArg);
  }

  const seen = new Set();
  const result = [];
  for (const item of rawItems) {
    let rawPath = "";
    if (typeof item === "string") {
      rawPath = item;
    } else if (item && typeof item === "object") {
      if (typeof item.fsPath === "string") {
        rawPath = item.fsPath;
      } else if (item.uri && typeof item.uri.fsPath === "string") {
        rawPath = item.uri.fsPath;
      }
    }
    const normalized = normalizeRoutePath(rawPath);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}

/**
 * Computes the safest atomic operation to remove one or more folders
 * from VS Code's current workspaceFolders list.
 * @param {Array<{uri: {fsPath: string}, name?: string, index?: number}>} currentFolders
 * @param {string[]} targetPaths
 * @returns {{
 *   action: "none" | "closeAll" | "removeOne" | "replaceRemaining",
 *   index?: number,
 *   totalCount?: number,
 *   remainingFolders?: Array<any>,
 *   removedCount: number
 * }}
 */
function planFolderRemoval(currentFolders, targetPaths) {
  if (!Array.isArray(currentFolders) || currentFolders.length === 0) {
    return { action: "none", removedCount: 0 };
  }

  const targetKeys = new Set(
    (Array.isArray(targetPaths) ? targetPaths : [])
      .map((p) => normalizeRoutePath(p).toLowerCase())
      .filter(Boolean)
  );

  if (targetKeys.size === 0) {
    return { action: "none", removedCount: 0 };
  }

  const matchedIndices = [];
  const remainingFolders = [];

  for (let i = 0; i < currentFolders.length; i++) {
    const folder = currentFolders[i];
    const folderPath = normalizeRoutePath(folder?.uri?.fsPath || "").toLowerCase();
    if (folderPath && targetKeys.has(folderPath)) {
      matchedIndices.push(i);
    } else {
      remainingFolders.push(folder);
    }
  }

  if (matchedIndices.length === 0) {
    return { action: "none", removedCount: 0 };
  }

  if (remainingFolders.length === 0) {
    return {
      action: "closeAll",
      totalCount: currentFolders.length,
      removedCount: matchedIndices.length
    };
  }

  if (matchedIndices.length === 1) {
    return {
      action: "removeOne",
      index: matchedIndices[0],
      removedCount: 1
    };
  }

  return {
    action: "replaceRemaining",
    totalCount: currentFolders.length,
    remainingFolders,
    removedCount: matchedIndices.length
  };
}

module.exports = {
  extractTargetPaths,
  planFolderRemoval
};
