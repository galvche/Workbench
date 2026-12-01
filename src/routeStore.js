const fs = require("node:fs");
const path = require("node:path");

/**
 * Normalizes a user-supplied folder or file path for consistent storage and comparison.
 * Converts backslashes to forward slashes and trims trailing slashes (preserving root paths like "C:/" or "/").
 * @param {string} rawPath
 * @returns {string}
 */
function normalizeRoutePath(rawPath) {
  if (typeof rawPath !== "string") {
    return "";
  }
  let cleaned = rawPath.trim().replace(/^["']|["']$/g, "");
  if (!cleaned) {
    return "";
  }
  cleaned = cleaned.replace(/\\/g, "/");

  // Preserve Windows drive root (e.g. "C:/") or POSIX root ("/")
  if (/^[a-zA-Z]:\/+$/.test(cleaned)) {
    return cleaned.slice(0, 2) + "/";
  }
  if (/^\/+$/.test(cleaned)) {
    return "/";
  }
  if (/^[a-zA-Z]:$/.test(cleaned)) {
    return cleaned + "/";
  }

  return cleaned.replace(/\/+$/, "");
}

/**
 * Derives a readable default name from a folder or file path.
 * @param {string} routePath
 * @returns {string}
 */
function extractFolderName(routePath) {
  const normalized = normalizeRoutePath(routePath);
  if (!normalized) {
    return "";
  }
  if (/^[a-zA-Z]:\/$/.test(normalized)) {
    return `Unidad ${normalized[0].toUpperCase()}`;
  }
  if (normalized === "/") {
    return "Raíz";
  }
  const base = path.posix.basename(normalized);
  return base || normalized;
}

/**
 * Persists saved workspace routes as a JSON file on disk.
 */
class RouteStore {
  /**
   * @param {string} filePath Absolute path to the JSON storage file.
   */
  constructor(filePath) {
    this.filePath = filePath;
  }

  /**
   * Loads saved routes from disk. Returns an empty array if no file exists yet.
   * @returns {Promise<Array<{name: string, path: string}>>}
   */
  async load() {
    try {
      const raw = await fs.promises.readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return this._dedupeAndSanitize(parsed);
    } catch (err) {
      if (err && err.code === "ENOENT") {
        return [];
      }
      return [];
    }
  }

  /**
   * Writes the route list to disk, creating parent directories if needed.
   * @param {Array<{name: string, path: string}>} routes
   * @returns {Promise<Array<{name: string, path: string}>>}
   */
  async save(routes) {
    const sanitized = this._dedupeAndSanitize(routes);
    await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.promises.writeFile(this.filePath, JSON.stringify(sanitized, null, 2), "utf8");
    return sanitized;
  }

  /**
   * Adds or updates a route by normalized path.
   * @param {string} name
   * @param {string} rawPath
   * @returns {Promise<{routes: Array<{name: string, path: string}>, updated: boolean}>}
   */
  async add(name, rawPath) {
    const normalizedPath = normalizeRoutePath(rawPath);
    if (!normalizedPath) {
      throw new Error("La ruta no puede estar vacía.");
    }
    const cleanName = (name || "").trim() || extractFolderName(normalizedPath);
    const routes = await this.load();
    const key = normalizedPath.toLowerCase();
    const existingIdx = routes.findIndex((r) => r.path.toLowerCase() === key);

    let updated = false;
    if (existingIdx >= 0) {
      routes[existingIdx] = { name: cleanName, path: normalizedPath };
      updated = true;
    } else {
      routes.push({ name: cleanName, path: normalizedPath });
    }

    const saved = await this.save(routes);
    return { routes: saved, updated };
  }

  /**
   * Removes a route matching the given path (case-insensitive on Windows-style paths).
   * @param {string} rawPath
   * @returns {Promise<Array<{name: string, path: string}>>}
   */
  async remove(rawPath) {
    const normalizedPath = normalizeRoutePath(rawPath);
    const routes = await this.load();
    const key = normalizedPath.toLowerCase();
    const filtered = routes.filter((r) => r.path.toLowerCase() !== key);
    return this.save(filtered);
  }

  /**
   * Annotates routes with filesystem existence and active Explorer membership information.
   * @param {Array<{name: string, path: string}>} routes
   * @param {Array<string>} [openExplorerPaths]
   * @returns {Array<{name: string, path: string, exists: boolean, isDirectory: boolean, inExplorer: boolean}>}
   */
  annotateExistence(routes, openExplorerPaths = []) {
    const openSet = new Set(
      openExplorerPaths
        .map((p) => normalizeRoutePath(p).toLowerCase())
        .filter(Boolean)
    );

    return routes.map((route) => {
      const inExplorer = openSet.has(route.path.toLowerCase());
      try {
        const stat = fs.statSync(route.path);
        return {
          ...route,
          exists: true,
          isDirectory: stat.isDirectory(),
          inExplorer
        };
      } catch {
        return {
          ...route,
          exists: false,
          isDirectory: false,
          inExplorer
        };
      }
    });
  }

  /**
   * @param {Array<any>} items
   * @returns {Array<{name: string, path: string}>}
   */
  _dedupeAndSanitize(items) {
    const seen = new Set();
    const result = [];
    for (const item of items) {
      if (!item || typeof item.path !== "string") {
        continue;
      }
      const normalizedPath = normalizeRoutePath(item.path);
      if (!normalizedPath) {
        continue;
      }
      const key = normalizedPath.toLowerCase();
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const name = typeof item.name === "string" && item.name.trim()
        ? item.name.trim()
        : extractFolderName(normalizedPath);
      result.push({ name, path: normalizedPath });
    }
    return result;
  }
}

module.exports = {
  RouteStore,
  normalizeRoutePath,
  extractFolderName
};
