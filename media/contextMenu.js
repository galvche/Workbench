(function () {
  let menuEl = null;

  function closeMenu() {
    if (menuEl) {
      menuEl.remove();
      menuEl = null;
    }
  }

  document.addEventListener("click", (e) => {
    if (menuEl && !menuEl.contains(e.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMenu();
    }
  });

  window.addEventListener("blur", closeMenu);
  window.addEventListener("resize", closeMenu);
  window.addEventListener("scroll", closeMenu, true);

  /**
   * Opens a themed context menu for a route row inside a VS Code webview.
   * @param {MouseEvent} event
   * @param {Array<{label?: string, danger?: boolean, divider?: boolean, onClick?: () => void}>} actions
   */
  window.openRouteContextMenu = function openRouteContextMenu(event, actions) {
    event.preventDefault();
    event.stopPropagation();
    closeMenu();

    menuEl = document.createElement("div");
    menuEl.className = "route-context-menu";
    menuEl.setAttribute("role", "menu");

    for (const action of actions) {
      if (action.divider) {
        const sep = document.createElement("div");
        sep.className = "route-context-divider";
        menuEl.appendChild(sep);
        continue;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = action.danger ? "route-context-item danger" : "route-context-item";
      btn.setAttribute("role", "menuitem");
      btn.textContent = action.label;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
        if (typeof action.onClick === "function") {
          action.onClick();
        }
      });
      menuEl.appendChild(btn);
    }

    menuEl.style.visibility = "hidden";
    document.body.appendChild(menuEl);

    const rect = menuEl.getBoundingClientRect();
    const pad = 8;
    const left = Math.max(pad, Math.min(event.clientX, window.innerWidth - rect.width - pad));
    const top = Math.max(pad, Math.min(event.clientY, window.innerHeight - rect.height - pad));

    menuEl.style.left = `${left}px`;
    menuEl.style.top = `${top}px`;
    menuEl.style.visibility = "visible";
  };
})();
