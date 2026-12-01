const crypto = require("node:crypto");

/**
 * Generates a cryptographic nonce for Content Security Policy script tags.
 * @returns {string}
 */
function createNonce() {
  return crypto.randomBytes(16).toString("base64");
}

/**
 * Builds the HTML document rendered inside the VS Code Webview panel.
 * @param {object} params
 * @param {string} params.cspSource Webview CSP source (`webview.cspSource`)
 * @param {string} params.cssUri Webview URI to `media/launcher.css`
 * @param {string} params.scriptUri Webview URI to `media/launcher.js`
 * @param {string} [params.nonce] Optional nonce for testing
 * @returns {string}
 */
function getWebviewHtml({ cspSource, cssUri, scriptUri, commonScriptUri, nonce = createNonce() }) {
  const commonScriptTag = commonScriptUri
    ? `<script nonce="${nonce}" src="${commonScriptUri}"></script>\n  `
    : "";
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource}; script-src 'nonce-${nonce}';" />
  <title>Google Antigravity — Workspace Launcher</title>
  <link rel="stylesheet" href="${cssUri}" />
</head>
<body>
  <canvas id="meshCanvas" aria-hidden="true"></canvas>

  <header class="topbar">
    <div class="topbar-left">
      <a class="brand-logo-link" href="#" aria-label="Inicio">
        <img id="brandLogo" class="brand-logo-img"
          src="https://image.contactad.airbus.com/lib/fe2d1171756404747c1678/m/1/b15e88ad-55ee-4742-82da-51e49d055c4b.png"
          alt="Airbus" />
      </a>
    </div>
    <div class="topbar-right tabular">
      <button id="btnApplyTheme" class="topbar-theme-btn" type="button" title="Aplicar estética Google Antigravity Dark a los paneles de VS Code">
        Tema VS Code
      </button>
      <span id="routeCounter">0 favoritos</span>
      <span class="kbd-hint">Ctrl + K</span>
    </div>
  </header>

  <main class="stage">
    <div class="hero-emblem-wrap">
      <img id="heroEmblem" class="hero-emblem"
        src="https://antigravity.google/assets/image/brand/antigravity-icon__one-color.png"
        alt="Logotipo Google Antigravity" />
      <svg id="heroEmblemFallback" class="hero-emblem-fallback" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 20 12 4l8 16" />
        <path d="M7.5 14.5c2.8-1.8 6.2-1.8 9 0" />
      </svg>
    </div>

    <h1 class="hero-title">Google Antigravity</h1>
    <p class="hero-subtitle">
      Navegador local de espacios de trabajo y acceso directo al Explorer de tu equipo
    </p>

    <div class="search-pill">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.35-4.35" />
      </svg>
      <input id="searchInput" type="text"
        placeholder="Buscar ruta favorita o escribir path directo (ej. C:/Proyectos/...) y pulsar Enter"
        aria-label="Buscar o abrir ruta" />
      <button id="btnOpenDirect" class="pill-action" type="button">
        <span>Abrir</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 17 17 7M7 7h10v10" />
        </svg>
      </button>
    </div>

    <div class="cta-row">
      <button id="btnToggleAdd" class="btn-pill-primary" type="button">
        <span>Nueva ruta favorita</span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button id="btnFocusSearch" class="btn-pill-dark" type="button">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="m8 10 3 2-3 2M12 14h4" />
        </svg>
        <span>Explorar rutas</span>
      </button>
    </div>

    <form id="addDrawer" class="add-drawer">
      <input id="inputName" class="drawer-input" type="text" placeholder="Nombre del proyecto" required />
      <div class="path-input-group">
        <input id="inputPath" class="drawer-input mono" type="text" placeholder="C:/Ruta/De/Tu/Carpeta" required />
        <button id="btnBrowseFolder" class="drawer-browse-btn" type="button" title="Elegir carpeta del equipo"
          aria-label="Elegir carpeta del equipo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
          </svg>
        </button>
      </div>
      <button class="btn-pill-primary" type="submit">Guardar</button>
    </form>

    <section class="routes-panel" aria-label="Rutas favoritas guardadas">
      <div class="routes-header">
        <span>ESPACIOS GUARDADOS</span>
        <button id="btnOpenAllExplorer" class="header-action-btn" type="button"
          title="Cargar todas las carpetas válidas en el Explorer a la vez">
          Abrir todas en Explorer
        </button>
      </div>
      <div id="routesList"></div>
    </section>
  </main>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  ${commonScriptTag}<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

/**
 * Builds the HTML document rendered inside the VS Code Sidebar WebviewView.
 * @param {object} params
 * @param {string} params.cspSource
 * @param {string} params.cssUri
 * @param {string} params.scriptUri
 * @param {string} [params.commonScriptUri]
 * @param {string} [params.nonce]
 * @returns {string}
 */
function getSidebarHtml({ cspSource, cssUri, scriptUri, commonScriptUri, nonce = createNonce() }) {
  const commonScriptTag = commonScriptUri
    ? `<script nonce="${nonce}" src="${commonScriptUri}"></script>\n  `
    : "";
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource}; script-src 'nonce-${nonce}';" />
  <title>Antigravity Sidebar</title>
  <link rel="stylesheet" href="${cssUri}" />
</head>
<body>
  <header class="sidebar-brand">
    <div class="brand-title-wrap">
      <svg class="brand-emblem" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 20 12 4l8 16" />
        <path d="M7.5 14.5c2.8-1.8 6.2-1.8 9 0" />
      </svg>
      <span class="brand-title">Google Antigravity</span>
    </div>
    <span id="routeCounter" class="brand-count">0</span>
  </header>

  <div class="search-pill">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
      stroke-linejoin="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.35-4.35" />
    </svg>
    <input id="searchInput" type="text" placeholder="Buscar o pegar ruta..." aria-label="Buscar o abrir ruta" />
  </div>

  <div class="actions-grid">
    <button id="btnToggleAdd" class="btn-pill primary" type="button">+ Añadir ruta</button>
    <button id="btnOpenFull" class="btn-pill dark" type="button">Abrir Launcher</button>
    <button id="btnApplyTheme" class="btn-pill dark full" type="button">Aplicar estética Antigravity a VS Code</button>
  </div>

  <form id="addDrawer" class="add-drawer">
    <input id="inputName" class="drawer-input" type="text" placeholder="Nombre del proyecto" required />
    <div class="path-row">
      <input id="inputPath" class="drawer-input mono" type="text" placeholder="C:/Ruta/Carpeta" required />
      <button id="btnBrowseFolder" class="browse-btn" type="button" title="Elegir carpeta" aria-label="Elegir carpeta">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
        </svg>
      </button>
    </div>
    <button class="btn-pill primary" type="submit">Guardar favorito</button>
  </form>

  <section class="routes-panel" aria-label="Espacios guardados">
    <div class="routes-header">
      <span>ESPACIOS GUARDADOS</span>
      <button id="btnOpenAllExplorer" class="header-action-btn" type="button"
        title="Cargar todas las carpetas válidas en el Explorer a la vez">
        Abrir todas
      </button>
    </div>
    <div id="routesList"></div>
  </section>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  ${commonScriptTag}<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

module.exports = {
  getWebviewHtml,
  getSidebarHtml,
  createNonce
};
