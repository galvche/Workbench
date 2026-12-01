(function () {
  const vscode = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : null;

  let savedPaths = [];
  const routesList = document.getElementById("routesList");
  const routeCounter = document.getElementById("routeCounter");
  const searchInput = document.getElementById("searchInput");
  const addDrawer = document.getElementById("addDrawer");
  const inputName = document.getElementById("inputName");
  const inputPath = document.getElementById("inputPath");
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2000);
  }

  function postMessage(payload) {
    if (vscode) {
      vscode.postMessage(payload);
    }
  }

  function openInVsCode(targetPath, newWindow) {
    if (!targetPath) return;
    postMessage({
      type: "openRoute",
      path: targetPath,
      newWindow: Boolean(newWindow)
    });
  }

  function getFilteredItems(filterText) {
    const q = filterText.trim().toLowerCase();
    return savedPaths.filter(
      (item) =>
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );
  }

  function render(filter = "") {
    const items = getFilteredItems(filter);
    routeCounter.textContent = `${savedPaths.length}`;
    routesList.innerHTML = "";

    if (savedPaths.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Sin rutas guardadas. Pulsa «Añadir» para guardar una carpeta.";
      routesList.appendChild(empty);
      return;
    }

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Sin coincidencias. Pulsa Enter si escribiste una ruta.";
      routesList.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("div");
      const classes = ["route-item"];
      if (item.exists === false) classes.push("missing");
      if (item.inExplorer) classes.push("in-explorer");
      row.className = classes.join(" ");
      row.setAttribute("role", "button");
      row.setAttribute("tabindex", "0");
      row.title = `Abrir ${item.path} en el Explorer`;

      const explorerBtnTitle = item.inExplorer
        ? "Quitar del Explorer actual"
        : "Añadir al Explorer (mantener carpetas abiertas)";
      const explorerBtnSvg = item.inExplorer
        ? '<path d="M5 12h14" />'
        : '<path d="M12 5v14M5 12h14" />';

      row.innerHTML = `
        <div class="route-left">
          <div class="route-icon">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
            </svg>
          </div>
          <div class="route-meta">
            <div class="route-title-row">
              <div class="route-title"></div>
              ${item.inExplorer ? '<span class="route-badge-open">Explorer</span>' : ""}
            </div>
            <div class="route-path"></div>
          </div>
        </div>
        <div class="route-right">
          <button type="button" class="icon-btn ${item.inExplorer ? "active" : ""}" title="${explorerBtnTitle}" aria-label="${explorerBtnTitle}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              ${explorerBtnSvg}
            </svg>
          </button>
          <button type="button" class="icon-btn" title="Nueva ventana" aria-label="Abrir en nueva ventana">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </button>
          <button type="button" class="icon-btn danger" title="Eliminar" aria-label="Eliminar favorito">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      `;

      row.querySelector(".route-title").textContent = item.name;
      row.querySelector(".route-path").textContent =
        item.exists === false ? `${item.path} (no existe)` : item.path;

      row.addEventListener("click", (e) => {
        if (e.target.closest(".icon-btn")) return;
        openInVsCode(item.path, e.ctrlKey || e.metaKey);
      });

      row.addEventListener("keydown", (e) => {
        if (e.target.closest(".icon-btn")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openInVsCode(item.path, e.ctrlKey || e.metaKey);
        }
      });

      const [toggleExplorerBtn, newWinBtn, delBtn] = row.querySelectorAll(".icon-btn");
      toggleExplorerBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (item.inExplorer) {
          postMessage({ type: "removeFromExplorer", path: item.path });
        } else {
          postMessage({ type: "addToExplorer", path: item.path, name: item.name });
        }
      });

      newWinBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openInVsCode(item.path, true);
      });

      delBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        postMessage({ type: "deleteRoute", path: item.path });
      });

      row.addEventListener("contextmenu", (e) => {
        if (typeof window.openRouteContextMenu !== "function") return;
        window.openRouteContextMenu(e, [
          item.inExplorer
            ? {
                label: "Quitar del Explorer",
                onClick: () => postMessage({ type: "removeFromExplorer", path: item.path })
              }
            : {
                label: "Añadir al Explorer",
                onClick: () => postMessage({ type: "addToExplorer", path: item.path, name: item.name })
              },
          {
            label: "Abrir en esta ventana",
            onClick: () => openInVsCode(item.path, false)
          },
          {
            label: "Abrir en nueva ventana",
            onClick: () => openInVsCode(item.path, true)
          },
          {
            label: "Copiar ruta",
            onClick: () => postMessage({ type: "copyPath", path: item.path })
          },
          { divider: true },
          {
            label: "Eliminar favorito",
            danger: true,
            onClick: () => postMessage({ type: "deleteRoute", path: item.path })
          }
        ]);
      });

      routesList.appendChild(row);
    });
  }

  searchInput.addEventListener("input", (e) => render(e.target.value));
  searchInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const val = e.target.value.trim();
    if (!val) return;
    e.preventDefault();
    if (val.includes("/") || val.includes("\\") || /^[a-zA-Z]:/.test(val)) {
      openInVsCode(val, e.ctrlKey || e.metaKey);
      return;
    }
    const matches = getFilteredItems(val);
    if (matches.length > 0) {
      openInVsCode(matches[0].path, e.ctrlKey || e.metaKey);
    }
  });

  document.getElementById("btnToggleAdd").addEventListener("click", () => {
    addDrawer.classList.toggle("open");
    if (addDrawer.classList.contains("open")) {
      inputName.focus();
    }
  });

  document.getElementById("btnOpenFull").addEventListener("click", () => {
    postMessage({ type: "openFullLauncher" });
  });

  document.getElementById("btnApplyTheme").addEventListener("click", () => {
    postMessage({ type: "applyTheme" });
  });

  document.getElementById("btnBrowseFolder").addEventListener("click", () => {
    postMessage({ type: "browseFolder" });
  });

  const btnOpenAllExplorer = document.getElementById("btnOpenAllExplorer");
  if (btnOpenAllExplorer) {
    btnOpenAllExplorer.addEventListener("click", () => {
      postMessage({ type: "openAllInExplorer" });
    });
  }

  addDrawer.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = inputName.value.trim();
    const routePath = inputPath.value.trim();
    if (!name || !routePath) return;
    postMessage({ type: "addRoute", name, path: routePath });
    inputName.value = "";
    inputPath.value = "";
    addDrawer.classList.remove("open");
  });

  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== "object") return;
    switch (msg.type) {
      case "routesUpdated":
        savedPaths = Array.isArray(msg.routes) ? msg.routes : [];
        render(searchInput.value);
        break;
      case "folderPicked":
        addDrawer.classList.add("open");
        if (msg.path) inputPath.value = msg.path;
        if (!inputName.value.trim() && msg.suggestedName) inputName.value = msg.suggestedName;
        inputName.focus();
        break;
      case "toast":
        if (msg.message) showToast(msg.message);
        break;
    }
  });

  render();
  postMessage({ type: "ready" });
})();
