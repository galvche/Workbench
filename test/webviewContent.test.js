const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { getWebviewHtml, getSidebarHtml } = require("../src/webviewContent");
const { evaluateStartupPolicy } = require("../src/startupPolicy");

describe("getWebviewHtml", () => {
  it("embeds CSP nonce, stylesheets, scripts, and expected launcher DOM elements", () => {
    const html = getWebviewHtml({
      cspSource: "vscode-webview://unit-test",
      cssUri: "vscode-webview://unit-test/media/launcher.css",
      scriptUri: "vscode-webview://unit-test/media/launcher.js",
      nonce: "test-nonce-123"
    });

    assert.match(html, /script-src 'nonce-test-nonce-123'/);
    assert.match(html, /<link rel="stylesheet" href="vscode-webview:\/\/unit-test\/media\/launcher\.css"/);
    assert.match(html, /<script nonce="test-nonce-123" src="vscode-webview:\/\/unit-test\/media\/launcher\.js"><\/script>/);
    assert.match(html, /id="meshCanvas"/);
    assert.match(html, /id="searchInput"/);
    assert.match(html, /id="btnBrowseFolder"/);
    assert.match(html, /id="btnApplyTheme"/);
    assert.match(html, /id="btnOpenAllExplorer"/);
    assert.match(html, /id="routesList"/);
  });

  it("includes optional commonScriptUri with the same CSP nonce", () => {
    const html = getWebviewHtml({
      cspSource: "vscode-webview://unit-test",
      cssUri: "vscode-webview://unit-test/media/launcher.css",
      scriptUri: "vscode-webview://unit-test/media/launcher.js",
      commonScriptUri: "vscode-webview://unit-test/media/contextMenu.js",
      nonce: "test-nonce-123"
    });

    assert.match(
      html,
      /<script nonce="test-nonce-123" src="vscode-webview:\/\/unit-test\/media\/contextMenu\.js"><\/script>/
    );
  });
});

describe("getSidebarHtml", () => {
  it("builds sidebar webview HTML with CSP nonce and theme/launcher buttons", () => {
    const html = getSidebarHtml({
      cspSource: "vscode-webview://unit-test",
      cssUri: "vscode-webview://unit-test/media/sidebar.css",
      scriptUri: "vscode-webview://unit-test/media/sidebar.js",
      nonce: "sidebar-nonce-456"
    });

    assert.match(html, /script-src 'nonce-sidebar-nonce-456'/);
    assert.match(html, /href="vscode-webview:\/\/unit-test\/media\/sidebar\.css"/);
    assert.match(html, /src="vscode-webview:\/\/unit-test\/media\/sidebar\.js"/);
    assert.match(html, /id="btnOpenFull"/);
    assert.match(html, /id="btnApplyTheme"/);
    assert.match(html, /id="btnOpenAllExplorer"/);
    assert.match(html, /id="routesList"/);
  });

  it("includes optional commonScriptUri with the same CSP nonce", () => {
    const html = getWebviewHtml({
      cspSource: "vscode-webview://unit-test",
      cssUri: "vscode-webview://unit-test/media/launcher.css",
      scriptUri: "vscode-webview://unit-test/media/launcher.js",
      commonScriptUri: "vscode-webview://unit-test/media/contextMenu.js",
      nonce: "test-nonce-123"
    });

    assert.match(
      html,
      /<script nonce="test-nonce-123" src="vscode-webview:\/\/unit-test\/media\/contextMenu\.js"><\/script>/
    );
  });
});

describe("Antigravity Dark theme JSON", () => {
  it("is valid JSON with matching palette colors for all panels", () => {
    const themePath = path.join(__dirname, "..", "themes", "antigravity-dark-color-theme.json");
    const theme = JSON.parse(fs.readFileSync(themePath, "utf8"));
    assert.equal(theme.name, "Google Antigravity Dark");
    assert.equal(theme.type, "dark");
    assert.equal(theme.colors["editor.background"], "#0f1012");
    assert.equal(theme.colors["sideBar.background"], "#0f1012");
    assert.equal(theme.colors["activityBar.background"], "#0f1012");
    assert.equal(theme.colors["panel.background"], "#0f1012");
    assert.equal(theme.colors["focusBorder"], "#8ab4f8");
    assert.ok(Array.isArray(theme.tokenColors) && theme.tokenColors.length > 0);
  });
});

describe("evaluateStartupPolicy", () => {
  it("suppresses startup auto-open briefly after launching a folder in the same window", () => {
    const res = evaluateStartupPolicy({
      mode: "always",
      hasWorkspaceFolders: true,
      skipUntil: 2000,
      now: 1500
    });
    assert.deepEqual(res, { shouldOpen: false, clearSkipFlag: true });
  });

  it("respects 'empty' mode based on workspaceFolders presence", () => {
    assert.deepEqual(
      evaluateStartupPolicy({ mode: "empty", hasWorkspaceFolders: false, skipUntil: 0, now: 1000 }),
      { shouldOpen: true, clearSkipFlag: false }
    );
    assert.deepEqual(
      evaluateStartupPolicy({ mode: "empty", hasWorkspaceFolders: true, skipUntil: 0, now: 1000 }),
      { shouldOpen: false, clearSkipFlag: false }
    );
  });

  it("never opens when mode is 'never'", () => {
    assert.deepEqual(
      evaluateStartupPolicy({ mode: "never", hasWorkspaceFolders: false, skipUntil: 0, now: 1000 }),
      { shouldOpen: false, clearSkipFlag: false }
    );
  });
});

describe("package.json contributions", () => {
  it("contributes Explorer context menu actions, launcher buttons, and welcome button", () => {
    const pkgPath = path.join(__dirname, "..", "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

    const commandIds = new Set(pkg.contributes.commands.map((c) => c.command));
    assert.ok(commandIds.has("antigravityLauncher.open"));
    assert.ok(commandIds.has("antigravityLauncher.removeFolderFromExplorer"));
    assert.ok(commandIds.has("antigravityLauncher.addFolderToFavorites"));

    const explorerCtx = pkg.contributes.menus["explorer/context"];
    assert.ok(
      explorerCtx.some(
        (m) => m.command === "antigravityLauncher.removeFolderFromExplorer" && m.when === "explorerResourceIsRoot"
      )
    );
    assert.ok(
      explorerCtx.some(
        (m) => m.command === "antigravityLauncher.addFolderToFavorites" && m.when === "explorerResourceIsFolder"
      )
    );

    const viewTitle = pkg.contributes.menus["view/title"];
    assert.ok(
      viewTitle.some(
        (m) =>
          m.command === "antigravityLauncher.open" &&
          m.when.includes("workbench.explorer.fileView")
      )
    );

    const editorTitle = pkg.contributes.menus["editor/title"];
    assert.ok(editorTitle.some((m) => m.command === "antigravityLauncher.open"));

    assert.ok(
      pkg.contributes.viewsWelcome.some(
        (w) => w.view === "explorer" && w.contents.includes("command:antigravityLauncher.open")
      )
    );
  });
});
