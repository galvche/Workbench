(function () {
  const vscode = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : null;

  // --- Interactive Antigravity particle mesh ---
  const canvas = document.getElementById("meshCanvas");
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let centerX = 0;
  let centerY = 0;
  let pulseTime = 0;
  let particles = [];
  let ripples = [];

  const mouse = {
    x: -9999,
    y: -9999,
    targetX: -9999,
    targetY: -9999,
    vx: 0,
    vy: 0,
    speed: 0,
    active: false,
    strength: 0
  };

  function updatePointer(clientX, clientY) {
    if (!mouse.active) {
      mouse.x = clientX;
      mouse.y = clientY;
    }
    mouse.targetX = clientX;
    mouse.targetY = clientY;
    mouse.active = true;
  }

  document.addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY), { passive: true });
  document.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY), { passive: true });
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches && e.touches[0]) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  document.addEventListener("mouseleave", () => {
    mouse.active = false;
  });

  document.addEventListener("mousedown", (e) => {
    ripples.push({
      x: e.clientX,
      y: e.clientY,
      radius: 10,
      alpha: 1
    });
  });

  function distToSegment(px, py, ax, ay, bx, by) {
    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;
    const len2 = vx * vx + vy * vy;
    let proj = len2 > 0 ? (wx * vx + wy * vy) / len2 : 0;
    proj = Math.max(0, Math.min(1, proj));
    return Math.hypot(px - (ax + proj * vx), py - (ay + proj * vy));
  }

  function computeAntigravityField(nx, ny) {
    const apexY = -0.56;
    const legSpread = 0.66;
    const archY = apexY + Math.pow(Math.abs(nx) / legSpread, 1.65) * 1.16;
    const inVerticalBounds = ny >= apexY - 0.08 && ny <= 0.60;
    const distArch = inVerticalBounds
      ? Math.abs(ny - archY)
      : Math.hypot(Math.max(0, Math.abs(nx) - legSpread), ny - 0.60);

    const maxBridgeX = 0.42;
    const clampedX = Math.max(-maxBridgeX, Math.min(maxBridgeX, nx));
    const bridgeY = 0.14 - Math.cos((clampedX / maxBridgeX) * Math.PI * 0.5) * 0.16;
    const distBridge = Math.hypot(nx - clampedX, ny - bridgeY);

    const radial = Math.hypot(nx, ny);
    const outerRing = Math.abs(radial - 0.78);
    const axisDist = Math.min(Math.abs(nx), Math.abs(ny));
    const diag1 = distToSegment(nx, ny, -0.85, -0.85, 0.85, 0.85);
    const diag2 = distToSegment(nx, ny, -0.85, 0.85, 0.85, -0.85);

    const wArch = Math.exp(-Math.pow(distArch / 0.062, 2)) * 1.0;
    const wBridge = Math.exp(-Math.pow(distBridge / 0.056, 2)) * 0.95;
    const wOuterRing = Math.exp(-Math.pow(outerRing / 0.032, 2)) * 0.42;
    const wAxes = Math.exp(-Math.pow(axisDist / 0.016, 2)) * 0.48;
    const wDiags = Math.exp(-Math.pow(Math.min(diag1, diag2) / 0.018, 2)) * 0.22;

    const isLowerHollow =
      ny > bridgeY + 0.09 &&
      Math.abs(nx) < legSpread * Math.pow(Math.max(0, (ny - apexY) / 1.16), 1 / 1.65) - 0.09;
    const hollowMask = isLowerHollow ? 0.12 : 1.0;

    const vignette = Math.max(0, 1 - Math.pow(radial / 1.28, 2.2));
    const structure = Math.min(1, Math.max(wArch, wBridge, wOuterRing, wAxes, wDiags)) * vignette * hollowMask;
    const isCoreLogo = Math.max(wArch, wBridge) > 0.30;

    return { structure, isCoreLogo };
  }

  function buildGrid() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    particles = [];
    const spacing = width < 640 ? 17 : 19;
    const cols = Math.ceil(width / spacing) + 2;
    const rows = Math.ceil(height / spacing) + 2;

    centerX = width * 0.5;
    centerY = height * 0.45;
    const scale = Math.min(width, height) * 0.55;
    const repeatStep = scale * 2.15;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * spacing;
        const y = r * spacing;

        const nxCenter = (x - centerX) / scale;
        const ny = (y - centerY) / scale;
        const distFromCenter = Math.hypot(x - centerX, y - centerY);

        const centerField = computeAntigravityField(nxCenter, ny);

        const nxLeft = (x - (centerX - repeatStep)) / scale;
        const nxRight = (x - (centerX + repeatStep)) / scale;
        const sideEnergy =
          Math.max(
            computeAntigravityField(nxLeft, ny).structure,
            computeAntigravityField(nxRight, ny).structure
          ) * 0.42;

        const baseEnergy = Math.max(centerField.structure, sideEnergy);

        particles.push({
          ox: x,
          oy: y,
          x: x,
          y: y,
          vx: 0,
          vy: 0,
          distFromCenter,
          baseEnergy,
          isCore: centerField.isCoreLogo
        });
      }
    }
  }

  function renderMesh() {
    ctx.clearRect(0, 0, width, height);

    pulseTime += 0.022;
    const maxRadius = Math.max(width, height) * 0.72;
    const wavePos = ((pulseTime * 95) % (maxRadius + 240)) - 60;
    const waveBand = 135;

    if (mouse.active) {
      mouse.strength += (1 - mouse.strength) * 0.14;
      const prevX = mouse.x;
      const prevY = mouse.y;
      mouse.x += (mouse.targetX - mouse.x) * 0.24;
      mouse.y += (mouse.targetY - mouse.y) * 0.24;
      mouse.vx = mouse.x - prevX;
      mouse.vy = mouse.y - prevY;
      mouse.speed = Math.min(40, Math.hypot(mouse.vx, mouse.vy));
    } else {
      mouse.strength *= 0.92;
      mouse.speed *= 0.88;
    }

    for (let r = ripples.length - 1; r >= 0; r--) {
      ripples[r].radius += 14;
      ripples[r].alpha *= 0.93;
      if (ripples[r].alpha < 0.02) ripples.splice(r, 1);
    }

    if (mouse.strength > 0.01) {
      const glowRadius = 230 + mouse.speed * 2.2;
      const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, glowRadius);
      grad.addColorStop(0, `rgba(138, 180, 248, ${(0.2 * mouse.strength).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(102, 157, 246, ${(0.07 * mouse.strength).toFixed(3)})`);
      grad.addColorStop(1, "rgba(138, 180, 248, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    const interactRadius = 200;
    const interactRadiusSq = interactRadius * interactRadius;
    const activeCursorNodes = [];

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      const radialDelta = Math.abs(p.distFromCenter - wavePos);
      const radialPulse =
        radialDelta < waveBand ? Math.pow(Math.cos((radialDelta / waveBand) * Math.PI * 0.5), 2) : 0;

      const ux = p.distFromCenter > 1 ? (p.ox - centerX) / p.distFromCenter : 0;
      const uy = p.distFromCenter > 1 ? (p.oy - centerY) / p.distFromCenter : 0;

      let targetX = p.ox + ux * radialPulse * 3.2;
      let targetY = p.oy + uy * radialPulse * 3.2;
      let hoverEnergy = 0;

      if (mouse.strength > 0.01) {
        const dx = p.ox - mouse.x;
        const dy = p.oy - mouse.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < interactRadiusSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const norm = 1 - dist / interactRadius;
          const falloff = norm * norm * mouse.strength;

          const pushForce = falloff * (26 + mouse.speed * 0.85);
          targetX += (dx / dist) * pushForce + mouse.vx * falloff * 0.6;
          targetY += (dy / dist) * pushForce + mouse.vy * falloff * 0.6 - falloff * 12;

          hoverEnergy = falloff;
        }
      }

      for (let r = 0; r < ripples.length; r++) {
        const rip = ripples[r];
        const rdx = p.ox - rip.x;
        const rdy = p.oy - rip.y;
        const rdist = Math.hypot(rdx, rdy);
        const band = Math.abs(rdist - rip.radius);
        if (band < 45 && rdist > 1) {
          const wavePush = (1 - band / 45) * rip.alpha * 22;
          targetX += (rdx / rdist) * wavePush;
          targetY += (rdy / rdist) * wavePush;
          hoverEnergy = Math.max(hoverEnergy, (1 - band / 45) * rip.alpha);
        }
      }

      p.vx += (targetX - p.x) * 0.16;
      p.vy += (targetY - p.y) * 0.16;
      p.vx *= 0.76;
      p.vy *= 0.76;
      p.x += p.vx;
      p.y += p.vy;

      const pulseBoost = radialPulse * (p.isCore ? 0.34 : 0.22);
      const baseVis = Math.max(0.05, p.baseEnergy + pulseBoost);
      const totalEnergy = Math.min(1, baseVis + hoverEnergy * 0.95);

      if (hoverEnergy > 0.22) {
        activeCursorNodes.push({ x: p.x, y: p.y, energy: hoverEnergy });
      }

      const radius = 0.95 + totalEnergy * 2.05;
      const alpha = 0.09 + totalEnergy * 0.78;

      if (hoverEnergy > 0.25 || radialPulse > 0.55) {
        ctx.fillStyle = `rgba(210, 230, 255, ${alpha.toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(138, 180, 248, ${alpha.toFixed(3)})`;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (activeCursorNodes.length > 1) {
      ctx.lineWidth = 1;
      for (let i = 0; i < activeCursorNodes.length; i++) {
        const a = activeCursorNodes[i];
        for (let j = i + 1; j < activeCursorNodes.length; j++) {
          const b = activeCursorNodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 45) {
            const lineAlpha = (1 - d / 45) * Math.min(a.energy, b.energy) * 0.55;
            ctx.strokeStyle = `rgba(174, 203, 250, ${lineAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }

    requestAnimationFrame(renderMesh);
  }

  window.addEventListener("resize", buildGrid);
  buildGrid();
  requestAnimationFrame(renderMesh);

  // --- Image offline fallbacks (CSP-safe without inline event attributes) ---
  const heroEmblem = document.getElementById("heroEmblem");
  const heroEmblemFallback = document.getElementById("heroEmblemFallback");
  if (heroEmblem && heroEmblemFallback) {
    heroEmblem.addEventListener("error", () => {
      heroEmblem.style.display = "none";
      heroEmblemFallback.style.display = "block";
    });
  }
  const brandLogo = document.getElementById("brandLogo");
  if (brandLogo) {
    brandLogo.addEventListener("error", () => {
      brandLogo.style.display = "none";
    });
  }

  // --- Workspace launcher state & VS Code bridge ---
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
    }, 2200);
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
    routeCounter.textContent = `${savedPaths.length} ${savedPaths.length === 1 ? "favorito" : "favoritos"}`;
    routesList.innerHTML = "";

    if (savedPaths.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "Todavía no tienes rutas guardadas. Pulsa «Nueva ruta favorita» para añadir una carpeta real.";
      routesList.appendChild(empty);
      return;
    }

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "No hay rutas que coincidan. Pulsa Enter para abrir la ruta escrita directamente.";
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
      row.title = `Abrir ${item.path} en el Explorer de VS Code`;

      const explorerBtnTitle = item.inExplorer
        ? "Quitar del Explorer actual"
        : "Añadir al Explorer (mantener carpetas abiertas)";
      const explorerBtnSvg = item.inExplorer
        ? '<path d="M5 12h14" />'
        : '<path d="M12 5v14M5 12h14" />';

      row.innerHTML = `
        <div class="route-left">
          <div class="route-icon-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="m8.5 9.5 2.5 2.5-2.5 2.5M12.5 14.5h3.5" />
            </svg>
          </div>
          <div class="route-meta">
            <div class="route-title-row">
              <div class="route-title"></div>
              ${item.inExplorer ? '<span class="route-badge-open">Explorer</span>' : ""}
              ${item.exists === false ? '<span class="route-badge-missing">No existe</span>' : ""}
            </div>
            <div class="route-path"></div>
          </div>
        </div>
        <div class="route-right">
          <button type="button" class="icon-btn ${item.inExplorer ? "active" : ""}" title="${explorerBtnTitle}" aria-label="${explorerBtnTitle}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              ${explorerBtnSvg}
            </svg>
          </button>
          <button type="button" class="icon-btn" title="Abrir en nueva ventana" aria-label="Abrir en nueva ventana">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </button>
          <button type="button" class="icon-btn" title="Copiar ruta" aria-label="Copiar ruta">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
          </button>
          <button type="button" class="icon-btn danger" title="Eliminar favorito" aria-label="Eliminar favorito">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      `;

      row.querySelector(".route-title").textContent = item.name;
      row.querySelector(".route-path").textContent = item.path;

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

      const [toggleExplorerBtn, newWinBtn, copyBtn, delBtn] = row.querySelectorAll(".icon-btn");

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

      copyBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        postMessage({ type: "copyPath", path: item.path });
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

  document.getElementById("btnOpenDirect").addEventListener("click", (e) => {
    const val = searchInput.value.trim();
    if (!val) return;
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

  document.getElementById("btnFocusSearch").addEventListener("click", () => {
    postMessage({ type: "browseFolder" });
  });

  document.getElementById("btnBrowseFolder").addEventListener("click", () => {
    postMessage({ type: "browseFolder" });
  });

  const btnApplyTheme = document.getElementById("btnApplyTheme");
  if (btnApplyTheme) {
    btnApplyTheme.addEventListener("click", () => {
      postMessage({ type: "applyTheme" });
    });
  }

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

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      searchInput.focus();
    }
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
        if (msg.path) {
          inputPath.value = msg.path;
        }
        if (!inputName.value.trim() && msg.suggestedName) {
          inputName.value = msg.suggestedName;
        }
        inputName.focus();
        break;
      case "toast":
        if (msg.message) {
          showToast(msg.message);
        }
        break;
    }
  });

  render();
  postMessage({ type: "ready" });
})();
