const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vscode = require("vscode");
const { RouteStore, normalizeRoutePath, extractFolderName } = require("./routeStore");
const { extractTargetPaths, planFolderRemoval } = require("./workspaceHelper");
const { getWebviewHtml, getSidebarHtml } = require("./webviewContent");
const { evaluateStartupPolicy } = require("./startupPolicy");

const VIEW_TYPE = "antigravityWorkspaceLauncher";
const SIDEBAR_VIEW_ID = "antigravityLauncher.sidebarView";
const THEME_NAME = "Google Antigravity Dark";
const SKIP_STARTUP_KEY = "antigravityLauncher.skipStartupUntil";
const THEME_PROMPTED_KEY = "antigravityLauncher.themePrompted";
const SKIP_STARTUP_WINDOW_MS = 20_000;

/**
 * Expands leading "~" to the user's home directory and normalizes separators.
 * @param {string} rawPath
 * @returns {string}
 */
function resolveUserPath(rawPath) {
  const trimmed = typeof rawPath === "string" ? rawPath.trim() : "";
  if (!trimmed) {
    return "";
  }
  if (trimmed === "~" || trimmed.startsWith("~/") || trimmed.startsWith("~\\")) {
    return normalizeRoutePath(path.join(os.homedir(), trimmed.slice(1)));
  }
  return normalizeRoutePath(trimmed);
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  const storageFile = path.join(context.globalStorageUri.fsPath, "routes.json");
  const store = new RouteStore(storageFile);
  /** @type {vscode.WebviewPanel | undefined} */
  let currentPanel;
  /** @type {vscode.WebviewView | undefined} */
  let currentSidebarView;

  function getOpenExplorerPaths() {
    const folders = vscode.workspace.workspaceFolders;
    if (!Array.isArray(folders)) return [];
    return folders.map((f) => normalizeRoutePath(f.uri.fsPath));
  }

  async function getAnnotatedRoutes() {
    const routes = await store.load();
    return store.annotateExistence(routes, getOpenExplorerPaths());
  }

  function getActiveWebviews() {
    const views = [];
    if (currentPanel) views.push(currentPanel.webview);
    if (currentSidebarView) views.push(currentSidebarView.webview);
    return views;
  }

  async function broadcastRoutes() {
    const webviews = getActiveWebviews();
    if (webviews.length === 0) return;
    const routes = await getAnnotatedRoutes();
    await Promise.all(
      webviews.map((webview) =>
        webview.postMessage({
          type: "routesUpdated",
          routes
        })
      )
    );
  }

  async function broadcastToast(message) {
    const webviews = getActiveWebviews();
    await Promise.all(
      webviews.map((webview) =>
        webview.postMessage({
          type: "toast",
          message
        })
      )
    );
  }

  async function applyAntigravityTheme() {
    const workbenchConfig = vscode.workspace.getConfiguration("workbench");
    const currentTheme = workbenchConfig.get("colorTheme");
    await workbenchConfig.update("tree.renderIndentGuides", "always", vscode.ConfigurationTarget.Global);
    await workbenchConfig.update("tree.indent", 12, vscode.ConfigurationTarget.Global);

    if (currentTheme === THEME_NAME) {
      await broadcastToast("Estética Google Antigravity Dark actualizada");
      return;
    }
    await workbenchConfig.update("colorTheme", THEME_NAME, vscode.ConfigurationTarget.Global);
    await broadcastToast("Tema Google Antigravity Dark aplicado");
    vscode.window.showInformationMessage(`Tema aplicado a todo VS Code: ${THEME_NAME}`);
  }

  /**
   * Appends a single folder to the current VS Code Explorer (Multi-root Workspace)
   * without closing already-open folders.
   * @param {string} rawPath
   * @param {string} [displayName]
   */
  async function addFolderToExplorer(rawPath, displayName) {
    const resolvedPath = resolveUserPath(rawPath);
    if (!resolvedPath) return;

    let stat;
    try {
      stat = await fs.promises.stat(resolvedPath);
    } catch {
      await broadcastToast("La ruta no existe en el equipo");
      vscode.window.showWarningMessage(`La ruta no existe en el equipo: ${resolvedPath}`);
      return;
    }

    if (!stat.isDirectory()) {
      await openRouteInVsCode(resolvedPath, false);
      return;
    }

    const currentFolders = vscode.workspace.workspaceFolders || [];
    const alreadyOpen = currentFolders.some(
      (f) => normalizeRoutePath(f.uri.fsPath).toLowerCase() === resolvedPath.toLowerCase()
    );
    if (alreadyOpen) {
      await vscode.commands.executeCommand("workbench.view.explorer");
      await broadcastToast("Esta carpeta ya está en el Explorer");
      return;
    }

    if (currentFolders.length <= 1) {
      await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
    }

    const folderName = (displayName || "").trim() || extractFolderName(resolvedPath);
    const added = vscode.workspace.updateWorkspaceFolders(currentFolders.length, 0, {
      uri: vscode.Uri.file(resolvedPath),
      name: folderName
    });

    if (added) {
      await vscode.commands.executeCommand("workbench.view.explorer");
      await broadcastToast(`Añadida al Explorer: ${folderName}`);
      await broadcastRoutes();
    } else if (currentFolders.length === 0) {
      await openRouteInVsCode(resolvedPath, false);
    } else {
      await broadcastToast("No se pudo añadir la carpeta al Explorer");
    }
  }

  /**
   * Removes one or more folders from the current VS Code Explorer without deleting them from favorites.
   * Falls back to `workbench.action.closeFolder` when removing the last remaining folder.
   * @param {string | vscode.Uri | Array<string | vscode.Uri>} rawTargets
   */
  async function removeFoldersFromExplorer(rawTargets) {
    const resolvedPaths = extractTargetPaths(rawTargets)
      .map((p) => resolveUserPath(p))
      .filter(Boolean);
    const currentFolders = vscode.workspace.workspaceFolders || [];
    const plan = planFolderRemoval(currentFolders, resolvedPaths);

    if (plan.action === "none") {
      await broadcastToast("Esta carpeta no está abierta en el Explorer");
      return;
    }

    const removedToast =
      plan.removedCount === 1 ? "Carpeta quitada del Explorer" : "Carpetas quitadas del Explorer";
    const workspaceFile = vscode.workspace.workspaceFile;
    const isSavedWorkspaceFile = Boolean(workspaceFile && workspaceFile.scheme === "file");

    if (plan.action === "closeAll") {
      await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
      if (isSavedWorkspaceFile) {
        const cleared = vscode.workspace.updateWorkspaceFolders(0, plan.totalCount);
        if (cleared) {
          await broadcastToast(removedToast);
          await broadcastRoutes();
          return;
        }
      }
      await vscode.commands.executeCommand("workbench.action.closeFolder");
      return;
    }

    if (plan.action === "removeOne") {
      if (currentFolders.length <= 2) {
        await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
      }
      const removed = vscode.workspace.updateWorkspaceFolders(plan.index, 1);
      if (removed) {
        await broadcastToast(removedToast);
        await broadcastRoutes();
      } else {
        await broadcastToast("No se pudo quitar la carpeta del Explorer");
        await broadcastRoutes();
      }
      return;
    }

    if (plan.action === "replaceRemaining") {
      if (plan.remainingFolders.length <= 1) {
        await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
      }
      const entries = plan.remainingFolders.map((f) => ({
        uri: f.uri,
        name: f.name
      }));
      const updated = vscode.workspace.updateWorkspaceFolders(0, plan.totalCount, ...entries);
      if (updated) {
        await broadcastToast(removedToast);
        await broadcastRoutes();
      } else {
        await broadcastToast("No se pudieron quitar las carpetas del Explorer");
        await broadcastRoutes();
      }
    }
  }

  /**
   * Removes a single folder from the current VS Code Explorer without deleting it from favorites.
   * @param {string} rawPath
   */
  async function removeFolderFromExplorer(rawPath) {
    await removeFoldersFromExplorer(rawPath);
  }

  /**
   * Adds all existing favorite directory routes into the current Explorer at once.
   */
  async function openAllFoldersInExplorer() {
    const routes = await getAnnotatedRoutes();
    const toAdd = routes.filter((r) => r.exists && r.isDirectory && !r.inExplorer);

    if (toAdd.length === 0) {
      const hasOpen = routes.some((r) => r.inExplorer);
      await broadcastToast(
        hasOpen ? "Todas las carpetas válidas ya están en el Explorer" : "No hay carpetas válidas para abrir"
      );
      if (hasOpen) {
        await vscode.commands.executeCommand("workbench.view.explorer");
      }
      return;
    }

    const currentFolders = vscode.workspace.workspaceFolders || [];
    if (currentFolders.length <= 1) {
      await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
    }

    const entries = toAdd.map((r) => ({
      uri: vscode.Uri.file(r.path),
      name: r.name || extractFolderName(r.path)
    }));

    const ok = vscode.workspace.updateWorkspaceFolders(currentFolders.length, 0, ...entries);
    if (ok) {
      await vscode.commands.executeCommand("workbench.view.explorer");
      await broadcastToast(`${entries.length} ${entries.length === 1 ? "carpeta añadida" : "carpetas añadidas"} al Explorer`);
      await broadcastRoutes();
    }
  }

  /**
   * Opens a folder or file path inside VS Code.
   * Folders are opened directly in VS Code's Explorer via `vscode.openFolder`.
   * @param {string} rawPath
   * @param {boolean | undefined} requestedNewWindow
   */
  async function openRouteInVsCode(rawPath, requestedNewWindow) {
    const resolvedPath = resolveUserPath(rawPath);
    if (!resolvedPath) {
      return;
    }

    let stat;
    try {
      stat = await fs.promises.stat(resolvedPath);
    } catch {
      const msg = `La ruta no existe en el equipo: ${resolvedPath}`;
      await broadcastToast("La ruta no existe en el equipo");
      vscode.window.showWarningMessage(msg);
      return;
    }

    const config = vscode.workspace.getConfiguration("antigravityLauncher");
    const forceNewWindow =
      typeof requestedNewWindow === "boolean"
        ? requestedNewWindow
        : Boolean(config.get("openInNewWindowByDefault", false));

    const targetUri = vscode.Uri.file(resolvedPath);

    if (stat.isDirectory() || resolvedPath.toLowerCase().endsWith(".code-workspace")) {
      const alreadyOpenInCurrentWindow =
        !forceNewWindow &&
        Array.isArray(vscode.workspace.workspaceFolders) &&
        vscode.workspace.workspaceFolders.length === 1 &&
        normalizeRoutePath(vscode.workspace.workspaceFolders[0].uri.fsPath).toLowerCase() ===
          resolvedPath.toLowerCase();

      if (alreadyOpenInCurrentWindow) {
        await vscode.commands.executeCommand("workbench.view.explorer");
        await broadcastToast("Carpeta abierta en el Explorer");
        return;
      }

      if (!forceNewWindow) {
        await context.globalState.update(SKIP_STARTUP_KEY, Date.now() + SKIP_STARTUP_WINDOW_MS);
      }

      await vscode.commands.executeCommand("vscode.openFolder", targetUri, {
        forceNewWindow
      });
      return;
    }

    const document = await vscode.workspace.openTextDocument(targetUri);
    await vscode.window.showTextDocument(document, { preview: false });
    await vscode.commands.executeCommand("workbench.files.action.showActiveFileInExplorer");
  }

  /**
   * Wires shared webview message handlers for both the main panel and sidebar view.
   * @param {vscode.Webview} webview
   */
  function attachMessageHandler(webview) {
    return webview.onDidReceiveMessage(
      async (msg) => {
        if (!msg || typeof msg !== "object") return;

        switch (msg.type) {
          case "ready": {
            const routes = await getAnnotatedRoutes();
            await webview.postMessage({ type: "routesUpdated", routes });
            break;
          }
          case "openRoute": {
            await openRouteInVsCode(msg.path, msg.newWindow);
            break;
          }
          case "addToExplorer": {
            await addFolderToExplorer(msg.path, msg.name);
            break;
          }
          case "removeFromExplorer": {
            await removeFolderFromExplorer(msg.path);
            break;
          }
          case "openAllInExplorer": {
            await openAllFoldersInExplorer();
            break;
          }
          case "openFullLauncher": {
            openLauncherPanel();
            break;
          }
          case "applyTheme": {
            await applyAntigravityTheme();
            break;
          }
          case "addRoute": {
            try {
              const resolvedPath = resolveUserPath(msg.path);
              const { updated } = await store.add(msg.name, resolvedPath);
              await broadcastRoutes();
              const exists = fs.existsSync(resolvedPath);
              const toastMessage = exists
                ? updated
                  ? "Espacio actualizado"
                  : "Espacio guardado"
                : "Guardado (aviso: la ruta no existe aún)";
              await webview.postMessage({ type: "toast", message: toastMessage });
            } catch (err) {
              const message = err instanceof Error ? err.message : "No se pudo guardar la ruta";
              await webview.postMessage({ type: "toast", message });
            }
            break;
          }
          case "deleteRoute": {
            await store.remove(msg.path);
            await broadcastRoutes();
            await webview.postMessage({ type: "toast", message: "Favorito eliminado" });
            break;
          }
          case "copyPath": {
            if (typeof msg.path === "string" && msg.path) {
              await vscode.env.clipboard.writeText(msg.path);
              await webview.postMessage({
                type: "toast",
                message: "Ruta copiada al portapapeles"
              });
            }
            break;
          }
          case "browseFolder": {
            const selection = await vscode.window.showOpenDialog({
              canSelectFiles: false,
              canSelectFolders: true,
              canSelectMany: false,
              openLabel: "Seleccionar carpeta"
            });
            if (selection && selection[0]) {
              const pickedPath = normalizeRoutePath(selection[0].fsPath);
              await webview.postMessage({
                type: "folderPicked",
                path: pickedPath,
                suggestedName: extractFolderName(pickedPath)
              });
            }
            break;
          }
        }
      },
      null,
      context.subscriptions
    );
  }

  function openLauncherPanel() {
    if (currentPanel) {
      currentPanel.reveal(vscode.ViewColumn.Active);
      void broadcastRoutes();
      return;
    }

    const mediaRoot = vscode.Uri.joinPath(context.extensionUri, "media");
    const panel = vscode.window.createWebviewPanel(
      VIEW_TYPE,
      "Workspace Launcher",
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [mediaRoot]
      }
    );

    panel.iconPath = vscode.Uri.joinPath(mediaRoot, "icon.svg");

    const cssUri = panel.webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, "launcher.css")).toString();
    const scriptUri = panel.webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, "launcher.js")).toString();
    const commonScriptUri = panel.webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, "contextMenu.js")).toString();

    panel.webview.html = getWebviewHtml({
      cspSource: panel.webview.cspSource,
      cssUri,
      scriptUri,
      commonScriptUri
    });

    panel.onDidDispose(
      () => {
        currentPanel = undefined;
      },
      null,
      context.subscriptions
    );

    panel.onDidChangeViewState(
      (event) => {
        if (event.webviewPanel.visible) {
          void broadcastRoutes();
        }
      },
      null,
      context.subscriptions
    );

    attachMessageHandler(panel.webview);
    currentPanel = panel;
  }

  const sidebarProvider = {
    resolveWebviewView(webviewView) {
      const mediaRoot = vscode.Uri.joinPath(context.extensionUri, "media");
      webviewView.webview.options = {
        enableScripts: true,
        localResourceRoots: [mediaRoot]
      };

      const cssUri = webviewView.webview
        .asWebviewUri(vscode.Uri.joinPath(mediaRoot, "sidebar.css"))
        .toString();
      const scriptUri = webviewView.webview
        .asWebviewUri(vscode.Uri.joinPath(mediaRoot, "sidebar.js"))
        .toString();
      const commonScriptUri = webviewView.webview
        .asWebviewUri(vscode.Uri.joinPath(mediaRoot, "contextMenu.js"))
        .toString();

      webviewView.webview.html = getSidebarHtml({
        cspSource: webviewView.webview.cspSource,
        cssUri,
        scriptUri,
        commonScriptUri
      });

      currentSidebarView = webviewView;
      attachMessageHandler(webviewView.webview);

      webviewView.onDidDispose(
        () => {
          if (currentSidebarView === webviewView) {
            currentSidebarView = undefined;
          }
        },
        null,
        context.subscriptions
      );

      webviewView.onDidChangeVisibility(
        () => {
          if (webviewView.visible) {
            void broadcastRoutes();
          }
        },
        null,
        context.subscriptions
      );
    }
  };

  const sidebarRegistration = vscode.window.registerWebviewViewProvider(
    SIDEBAR_VIEW_ID,
    sidebarProvider,
    { webviewOptions: { retainContextWhenHidden: true } }
  );

  const openCmd = vscode.commands.registerCommand("antigravityLauncher.open", () => {
    openLauncherPanel();
  });

  const applyThemeCmd = vscode.commands.registerCommand("antigravityLauncher.applyTheme", async () => {
    await applyAntigravityTheme();
  });

  const openAllCmd = vscode.commands.registerCommand("antigravityLauncher.openAllInExplorer", async () => {
    await openAllFoldersInExplorer();
  });

  const workspaceFoldersSub = vscode.workspace.onDidChangeWorkspaceFolders(() => {
    void broadcastRoutes();
  });

  const addCurrentCmd = vscode.commands.registerCommand("antigravityLauncher.addCurrentFolder", async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
      vscode.window.showInformationMessage("No hay ninguna carpeta abierta en VS Code ahora mismo.");
      return;
    }

    const folderPath = normalizeRoutePath(folders[0].uri.fsPath);
    const defaultName = folders[0].name || extractFolderName(folderPath);
    const chosenName = await vscode.window.showInputBox({
      prompt: "Nombre para guardar esta carpeta en el Launcher",
      value: defaultName,
      ignoreFocusOut: true
    });

    if (chosenName === undefined) {
      return;
    }

    await store.add(chosenName, folderPath);
    await broadcastRoutes();
    vscode.window.showInformationMessage(`Carpeta guardada en Antigravity Launcher: ${chosenName || defaultName}`);
  });

  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.text = "$(rocket) Workspace Launcher";
  statusBarItem.tooltip = "Abrir Antigravity Workspace Launcher";
  statusBarItem.command = "antigravityLauncher.open";
  statusBarItem.show();

  const removeFromExplorerCmd = vscode.commands.registerCommand(
    "antigravityLauncher.removeFolderFromExplorer",
    async (resourceUri, selectedUris) => {
      const targetPaths = extractTargetPaths(resourceUri, selectedUris);
      if (targetPaths.length > 0) {
        await removeFoldersFromExplorer(targetPaths);
        return;
      }

      const folders = vscode.workspace.workspaceFolders || [];
      if (folders.length === 0) {
        vscode.window.showInformationMessage("No hay ninguna carpeta abierta en el Explorer.");
        return;
      }

      const items = folders.map((f) => ({
        label: f.name || extractFolderName(f.uri.fsPath),
        description: normalizeRoutePath(f.uri.fsPath),
        path: normalizeRoutePath(f.uri.fsPath)
      }));

      const picked = await vscode.window.showQuickPick(items, {
        placeHolder: "Selecciona las carpetas que quieres quitar del Explorer",
        canPickMany: true
      });
      if (!picked || picked.length === 0) return;

      await removeFoldersFromExplorer(picked.map((p) => p.path));
    }
  );

  const addFolderToFavoritesCmd = vscode.commands.registerCommand(
    "antigravityLauncher.addFolderToFavorites",
    async (resourceUri) => {
      const targetPaths = extractTargetPaths(resourceUri);
      const folderPath = targetPaths[0];
      if (!folderPath) {
        await vscode.commands.executeCommand("antigravityLauncher.addCurrentFolder");
        return;
      }
      const defaultName = extractFolderName(folderPath);
      const chosenName = await vscode.window.showInputBox({
        prompt: "Nombre para guardar esta carpeta en el Launcher",
        value: defaultName,
        ignoreFocusOut: true
      });
      if (chosenName === undefined) return;

      await store.add(chosenName, folderPath);
      await broadcastRoutes();
      await broadcastToast(`Carpeta guardada: ${chosenName || defaultName}`);
      vscode.window.showInformationMessage(`Carpeta guardada en Antigravity Launcher: ${chosenName || defaultName}`);
    }
  );

  context.subscriptions.push(
    sidebarRegistration,
    openCmd,
    applyThemeCmd,
    openAllCmd,
    addCurrentCmd,
    removeFromExplorerCmd,
    addFolderToFavoritesCmd,
    workspaceFoldersSub,
    statusBarItem
  );

  const config = vscode.workspace.getConfiguration("antigravityLauncher");
  const mode = config.get("openOnStartup", "always");
  const skipUntil = context.globalState.get(SKIP_STARTUP_KEY, 0);
  const hasWorkspaceFolders = Boolean(
    vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0
  );

  const decision = evaluateStartupPolicy({
    mode,
    hasWorkspaceFolders,
    skipUntil
  });

  if (decision.clearSkipFlag) {
    void context.globalState.update(SKIP_STARTUP_KEY, 0);
  }

  if (decision.shouldOpen) {
    openLauncherPanel();
  }

  const currentColorTheme = vscode.workspace.getConfiguration("workbench").get("colorTheme");
  const alreadyPromptedTheme = Boolean(context.globalState.get(THEME_PROMPTED_KEY, false));
  if (!alreadyPromptedTheme && currentColorTheme !== THEME_NAME) {
    void context.globalState.update(THEME_PROMPTED_KEY, true);
    void vscode.window
      .showInformationMessage(
        `¿Quieres aplicar el tema "${THEME_NAME}" al resto de paneles de VS Code?`,
        "Aplicar tema",
        "Ahora no"
      )
      .then((choice) => {
        if (choice === "Aplicar tema") {
          void applyAntigravityTheme();
        }
      });
  }
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  resolveUserPath
};
