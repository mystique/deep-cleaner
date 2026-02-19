import { getCurrentWindow } from "@tauri-apps/api/window";
import "./style.css";

if (!("__TAURI_INTERNALS__" in window)) {
  console.warn("Tauri runtime is not detected. Launch with `npm run tauri dev`.");
}

const appWindow = getCurrentWindow();

const closeBtn = document.querySelector("#btn-close");
const minimizeBtn = document.querySelector("#btn-minimize");
const maximizeBtn = document.querySelector("#btn-maximize");
const titlebarDrag = document.querySelector("#titlebar-drag");
const leftTab1 = document.querySelector("#tab-left-1");
const leftTab2 = document.querySelector("#tab-left-2");
const leftPanel1 = document.querySelector("#tab-panel-1");
const leftPanel2 = document.querySelector("#tab-panel-2");
const treeNodes = document.querySelectorAll(".tree-node");
const resultList = document.querySelector("#result-list");
const scanBtn = document.querySelector("#btn-scan");
const cleanBtn = document.querySelector("#btn-clean");
const bottomExitBtn = document.querySelector("#btn-exit-bottom");
const taskProgress = document.querySelector("#task-progress");
const taskProgressBar = document.querySelector("#task-progress-bar");
const exitModal = document.querySelector("#exit-modal");
const exitModalConfirmBtn = document.querySelector("#exit-modal-confirm");
const exitModalCancelBtn = document.querySelector("#exit-modal-cancel");

const treeAnimationDuration = 180;
const tabAnimationDuration = 150;
let activeLeftTab = 1;
let isTabAnimating = false;
let suppressDragUntil = 0;

const getClosedHeight = (node) => {
  const wasOpen = node.open;
  node.open = false;
  const height = node.offsetHeight;
  node.open = wasOpen;
  return height;
};

const animateTreeNode = (node, expand) => {
  if (node.dataset.animating === "1") return;
  node.dataset.animating = "1";

  const startOpen = node.open;
  const closedHeight = getClosedHeight(node);
  const openHeight = (() => {
    const prev = node.open;
    node.open = true;
    const height = node.offsetHeight;
    node.open = prev;
    return height;
  })();

  const startHeight = `${expand ? closedHeight : openHeight}px`;
  const endHeight = `${expand ? openHeight : closedHeight}px`;

  node.open = true;
  node.style.overflow = "hidden";
  node.style.height = startHeight;

  const animation = node.animate(
    [{ height: startHeight }, { height: endHeight }],
    {
      duration: treeAnimationDuration,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)"
    }
  );

  animation.onfinish = () => {
    node.style.height = "";
    node.style.overflow = "";
    node.open = expand;
    delete node.dataset.animating;
  };

  animation.oncancel = () => {
    node.style.height = "";
    node.style.overflow = "";
    node.open = startOpen;
    delete node.dataset.animating;
  };
};

const showExitConfirmModal = () =>
  new Promise((resolve) => {
    if (!exitModal || !exitModalConfirmBtn || !exitModalCancelBtn) {
      resolve(false);
      return;
    }

    const cleanup = () => {
      exitModal.classList.add("hidden");
      exitModal.classList.remove("flex");
      exitModalConfirmBtn.removeEventListener("click", onConfirm);
      exitModalCancelBtn.removeEventListener("click", onCancel);
      window.removeEventListener("keydown", onEsc);
    };

    const onConfirm = () => {
      cleanup();
      resolve(true);
    };

    const onCancel = () => {
      cleanup();
      resolve(false);
    };

    const onEsc = (event) => {
      if (event.key === "Escape") onCancel();
    };

    exitModal.classList.remove("hidden");
    exitModal.classList.add("flex");
    exitModalConfirmBtn.addEventListener("click", onConfirm);
    exitModalCancelBtn.addEventListener("click", onCancel);
    window.addEventListener("keydown", onEsc);
  });

const requestExit = async () => {
  const confirmed = await showExitConfirmModal();
  if (!confirmed) return;
  try {
    await appWindow.close();
  } catch (error) {
    console.error("Close action failed:", error);
  }
};

const enableTreeAnimations = () => {
  treeNodes.forEach((node) => {
    const summary = node.querySelector("summary");
    const groupCheckbox = node.querySelector("summary input[type='checkbox']");
    const leafCheckboxes = node.querySelectorAll("ul input[type='checkbox']");
    if (!summary) return;

    const syncGroupCheckbox = () => {
      if (!groupCheckbox) return;
      const total = leafCheckboxes.length;
      const checked = Array.from(leafCheckboxes).filter((box) => box.checked).length;

      if (checked === 0) {
        groupCheckbox.checked = false;
        groupCheckbox.indeterminate = false;
        return;
      }

      if (checked === total) {
        groupCheckbox.checked = true;
        groupCheckbox.indeterminate = false;
        return;
      }

      groupCheckbox.checked = false;
      groupCheckbox.indeterminate = true;
    };

    groupCheckbox?.addEventListener("click", (event) => {
      event.stopPropagation();
    });

    groupCheckbox?.addEventListener("mousedown", (event) => {
      event.stopPropagation();
    });

    groupCheckbox?.addEventListener("change", () => {
      const targetChecked = groupCheckbox.checked;
      leafCheckboxes.forEach((box) => {
        box.checked = targetChecked;
      });
      syncGroupCheckbox();
    });

    leafCheckboxes.forEach((leaf) => {
      leaf.addEventListener("change", () => {
        syncGroupCheckbox();
      });
    });

    syncGroupCheckbox();

    summary.addEventListener("click", (event) => {
      event.preventDefault();
      const expand = !node.open;
      animateTreeNode(node, expand);
    });
  });
};

const enableResultListSelection = () => {
  if (!resultList) return;
  const rows = resultList.querySelectorAll(":scope > div");
  if (rows.length === 0) return;

  const setSelectedRow = (targetRow) => {
    rows.forEach((row) => {
      const active = row === targetRow;
      row.classList.toggle("is-selected", active);
      row.setAttribute("aria-selected", active ? "true" : "false");
    });
  };

  rows.forEach((row) => {
    row.setAttribute("role", "row");
    row.setAttribute("tabindex", "0");
    row.setAttribute("aria-selected", "false");
    row.addEventListener("click", () => setSelectedRow(row));
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setSelectedRow(row);
      }
    });
  });

  setSelectedRow(rows[0]);
};

const computeRowCleanState = (row, index) => {
  const text = row.textContent || "";
  const seed = Array.from(text).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + index * 17;
  return seed % 5 === 0 ? "fail" : "success";
};

const setupResultColumnsAndModes = () => {
  if (!resultList) return;
  let progressTimer = null;
  let progressHideTimer = null;

  const rows = Array.from(resultList.querySelectorAll(":scope > div"));
  rows.forEach((row, index) => {
    if (row.classList.contains("result-row")) return;
    row.classList.add("result-row");

    const checkCell = document.createElement("span");
    checkCell.className = "result-cell-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "result-row-check";
    checkbox.checked = index % 3 !== 0;
    checkbox.setAttribute("aria-label", "Select row");
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkCell.appendChild(checkbox);

    const statusCell = document.createElement("span");
    statusCell.className = "result-cell-status";
    const statusIcon = document.createElement("button");
    statusIcon.type = "button";
    statusIcon.className = "result-status-icon";
    statusIcon.disabled = true;
    statusIcon.innerHTML = "";
    statusCell.appendChild(statusIcon);

    row.prepend(checkCell);
    row.appendChild(statusCell);
  });

  const hydratedRows = Array.from(resultList.querySelectorAll(".result-row"));
  hydratedRows.forEach((row) => {
    const pathCell = row.querySelector(":scope > span:nth-child(2)");
    const categoryCell = row.querySelector(":scope > span:nth-child(3)");
    const sizeCell = row.querySelector(":scope > span:nth-child(4)");
    if (pathCell) pathCell.title = pathCell.textContent?.trim() || "";
    if (categoryCell) categoryCell.title = categoryCell.textContent?.trim() || "";
    if (sizeCell) sizeCell.title = sizeCell.textContent?.trim() || "";
  });

  const setScanMode = () => {
    resultList.classList.add("is-scan-mode");
    resultList.classList.remove("is-clean-mode");
    resultList.querySelectorAll(".result-status-icon").forEach((icon) => {
      icon.classList.remove("is-success", "is-fail");
      icon.innerHTML = "";
      icon.removeAttribute("title");
    });
  };

  const setCleanMode = () => {
    resultList.classList.remove("is-scan-mode");
    resultList.classList.add("is-clean-mode");
    const rowsWithStatus = Array.from(resultList.querySelectorAll(".result-row"));
    rowsWithStatus.forEach((row, index) => {
      const icon = row.querySelector(".result-status-icon");
      if (!icon) return;
      const state = computeRowCleanState(row, index);
      const isSuccess = state === "success";
      icon.classList.toggle("is-success", isSuccess);
      icon.classList.toggle("is-fail", !isSuccess);
      icon.innerHTML = isSuccess
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="result-status-svg"><path d="M20 6 9 17l-5-5"></path></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="result-status-svg"><path d="m18 6-12 12"></path><path d="m6 6 12 12"></path></svg>';
      icon.title = isSuccess ? "Clean success" : "Clean failed";
    });
  };

  const resetProgressTimers = () => {
    if (progressTimer) clearInterval(progressTimer);
    if (progressHideTimer) clearTimeout(progressHideTimer);
    progressTimer = null;
    progressHideTimer = null;
  };

  const runProgress = (onComplete) => {
    if (!taskProgress || !taskProgressBar) {
      onComplete();
      return;
    }

    resetProgressTimers();
    taskProgress.classList.remove("hidden");
    let value = 0;
    taskProgressBar.style.width = "0%";

    progressTimer = setInterval(() => {
      value = Math.min(100, value + 5 + Math.random() * 9);
      taskProgressBar.style.width = `${value}%`;
      if (value >= 100) {
        if (progressTimer) clearInterval(progressTimer);
        progressTimer = null;
        onComplete();
        progressHideTimer = setTimeout(() => {
          taskProgress.classList.add("hidden");
          taskProgressBar.style.width = "0%";
        }, 420);
      }
    }, 55);
  };

  scanBtn?.addEventListener("click", () => {
    runProgress(setScanMode);
  });

  cleanBtn?.addEventListener("click", () => {
    runProgress(setCleanMode);
  });

  setScanMode();
  taskProgress?.classList.add("hidden");
};

const updateTabButtonStates = (isFirst) => {
  leftTab1?.classList.toggle("is-active", isFirst);
  leftTab1?.classList.toggle("text-slate-800", isFirst);
  leftTab1?.classList.toggle("text-slate-600", !isFirst);

  leftTab2?.classList.toggle("is-active", !isFirst);
  leftTab2?.classList.toggle("text-slate-800", !isFirst);
  leftTab2?.classList.toggle("text-slate-600", isFirst);
};

const animateElement = (element, keyframes, options) => {
  const animation = element.animate(keyframes, options);
  return animation.finished.catch(() => {});
};

const switchLeftTab = async (targetTab, { animated = true } = {}) => {
  if (isTabAnimating || targetTab === activeLeftTab) return;

  const isFirst = targetTab === 1;
  const fromPanel = isFirst ? leftPanel2 : leftPanel1;
  const toPanel = isFirst ? leftPanel1 : leftPanel2;
  const direction = isFirst ? -1 : 1;

  updateTabButtonStates(isFirst);
  activeLeftTab = targetTab;

  if (!fromPanel || !toPanel || !animated) {
    leftPanel1?.classList.toggle("hidden", !isFirst);
    leftPanel2?.classList.toggle("hidden", isFirst);
    return;
  }

  isTabAnimating = true;

  await animateElement(
    fromPanel,
    [
      { opacity: 1, transform: "translateX(0px)" },
      { opacity: 0, transform: `translateX(${direction * -6}px)` }
    ],
    {
      duration: tabAnimationDuration,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      fill: "forwards"
    }
  );

  fromPanel.classList.add("hidden");
  toPanel.classList.remove("hidden");
  toPanel.style.opacity = "0";
  toPanel.style.transform = `translateX(${direction * 6}px)`;

  await animateElement(
    toPanel,
    [
      { opacity: 0, transform: `translateX(${direction * 6}px)` },
      { opacity: 1, transform: "translateX(0px)" }
    ],
    {
      duration: tabAnimationDuration,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      fill: "forwards"
    }
  );

  fromPanel.style.opacity = "";
  fromPanel.style.transform = "";
  toPanel.style.opacity = "";
  toPanel.style.transform = "";
  isTabAnimating = false;
};

leftTab1?.addEventListener("click", () => {
  void switchLeftTab(1);
});

leftTab2?.addEventListener("click", () => {
  void switchLeftTab(2);
});

closeBtn?.addEventListener("click", async () => {
  await requestExit();
});

bottomExitBtn?.addEventListener("click", async () => {
  await requestExit();
});

minimizeBtn?.addEventListener("click", async () => {
  try {
    await appWindow.minimize();
  } catch (error) {
    console.error("Minimize action failed:", error);
  }
});

maximizeBtn?.addEventListener("click", async () => {
  try {
    await appWindow.toggleMaximize();
  } catch (error) {
    console.error("Maximize action failed:", error);
  }
});

titlebarDrag?.addEventListener("mousedown", async (event) => {
  if (event.button !== 0) return;
  if (Date.now() < suppressDragUntil) return;
  if (event.detail > 1) return;
  try {
    await appWindow.startDragging();
  } catch (error) {
    console.error("Drag action failed:", error);
  }
});

titlebarDrag?.addEventListener("dblclick", async (event) => {
  event.preventDefault();
  suppressDragUntil = Date.now() + 220;
  try {
    await appWindow.toggleMaximize();
  } catch (error) {
    console.error("Titlebar double-click action failed:", error);
  }
});

window.addEventListener("load", async () => {
  try {
    document.addEventListener("contextmenu", (event) => {
      event.preventDefault();
    });

    updateTabButtonStates(true);
    leftPanel1?.classList.remove("hidden");
    leftPanel2?.classList.add("hidden");
    enableTreeAnimations();
    setupResultColumnsAndModes();
    enableResultListSelection();
    requestAnimationFrame(async () => {
      await appWindow.show();
    });
  } catch (error) {
    console.error("Show window failed:", error);
  }
});
