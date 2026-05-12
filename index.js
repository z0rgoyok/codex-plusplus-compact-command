/**
 * Compact Command
 *
 * Adds typed /compact support by delegating to Codex Desktop's native
 * Compact slash-menu action. The native action owns the actual compaction
 * flow; this tweak only bridges text submission to that UI command.
 */

const STYLE_ID = "codexpp-compact-command-style";
const ROOT_ATTR = "data-codexpp-compact-command";

/** @type {import("@codex-plusplus/sdk").Tweak} */
module.exports = {
  start(api) {
    if (api.process === "main") return;
    startRenderer(this, api);
  },

  stop() {
    const state = this._state;
    if (!state) return;
    document.removeEventListener("keydown", state.onKeyDown, true);
    document.removeEventListener("beforeinput", state.onBeforeInput, true);
    document.removeEventListener("submit", state.onSubmit, true);
    document.removeEventListener("click", state.onClick, true);
    state.style?.remove();
    this._state = null;
  },
};

function startRenderer(self, api) {
  const state = {
    api,
    style: installStyle(),
    onKeyDown: null,
    onBeforeInput: null,
    onSubmit: null,
    onClick: null,
  };
  self._state = state;

  state.onKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    maybeRunCompactSubmit(state, event, findComposerInput());
  };

  state.onBeforeInput = (event) => {
    if (event.inputType !== "insertParagraph" && event.inputType !== "insertLineBreak") return;
    maybeRunCompactSubmit(state, event, findComposerInput());
  };

  state.onSubmit = (event) => {
    maybeRunCompactSubmit(state, event, findComposerInput(event.target));
  };

  state.onClick = (event) => {
    const button = event.target?.closest?.("button");
    if (!button || button.closest?.(`[${ROOT_ATTR}]`)) return;
    const input = findComposerInput();
    if (!input || !isCompactCommandText(getComposerText(input))) return;
    if (!looksLikeSendButton(button, input)) return;
    maybeRunCompactSubmit(state, event, input);
  };

  document.addEventListener("keydown", state.onKeyDown, true);
  document.addEventListener("beforeinput", state.onBeforeInput, true);
  document.addEventListener("submit", state.onSubmit, true);
  document.addEventListener("click", state.onClick, true);
}

function maybeRunCompactSubmit(state, event, input) {
  if (!input || (event.type !== "click" && event.type !== "submit" && !input.contains(event.target) && input !== event.target)) return false;
  const command = parseCompactCommand(getComposerText(input));
  if (!command.ok && !command.error) return false;

  event.preventDefault();
  event.stopImmediatePropagation();

  if (!command.ok) {
    showToast(command.error || "Invalid compact command.");
    return true;
  }

  void runCompactCommand(state, input);
  return true;
}

async function runCompactCommand(state, input) {
  try {
    clearComposer(input);
    const button = await findOrOpenNativeCompactButton(input);
    if (!button) {
      closeSlashOverlays();
      showToast("Compact command is unavailable in this view.");
      return;
    }
    button.click();
    closeSlashOverlays();
    window.setTimeout(closeSlashOverlays, 80);
    window.setTimeout(closeSlashOverlays, 250);
  } catch (error) {
    state.api.log.warn("[compact-command] failed", error);
    showToast(error?.message || "Compact command failed.");
  }
}

async function findOrOpenNativeCompactButton(input) {
  const existing = findNativeCompactButton();
  if (existing) return existing;

  setComposerText(input, "/compact");
  input.focus?.();
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    inputType: "insertText",
    data: "/compact",
  }));

  await delay(40);
  return findNativeCompactButton();
}

function findNativeCompactButton(root = document) {
  const buttons = Array.from(root.querySelectorAll?.("button") || [])
    .filter((button) => button instanceof HTMLElement && visible(button));
  return buttons.find((button) => {
    const title = compactText(button.textContent);
    const favoriteKey = compactText(button.getAttribute("data-codexpp-slash-favorite-key") || "");
    const label = compactText(`${button.getAttribute("aria-label") || ""} ${button.title || ""}`);
    return title.startsWith("compactcompactthisthread") ||
      favoriteKey.startsWith("general:compactcompactthisthread") ||
      label === "compact";
  }) || null;
}

function parseCompactCommand(text) {
  const raw = String(text || "").trim();
  if (!/^\/compact(?:\s|$)/i.test(raw)) return { ok: false };
  const rest = raw.replace(/^\/compact\b/i, "").trim();
  if (rest) return { ok: false, error: "Compact does not take arguments." };
  return { ok: true, action: "compact" };
}

function isCompactCommandText(text) {
  return parseCompactCommand(text).ok;
}

function looksLikeSendButton(button, input) {
  const form = input.closest?.("form");
  const label = compactText(`${button.getAttribute("aria-label") || ""} ${button.title || ""} ${button.textContent || ""}`);
  const footer = button.closest(".composer-footer");
  return button.type === "submit" ||
    (form && form.contains(button)) ||
    (footer && button === findComposerSendButton()) ||
    label.includes("send");
}

function findComposerInput(scope = document) {
  const root = scope instanceof Element ? scope : document;
  const nodes = Array.from(root.querySelectorAll?.([
    "textarea",
    "input[type='text']",
    "[contenteditable='true']",
    "[role='textbox']",
  ].join(",")) || []);
  const visibleNodes = nodes.filter((node) => node instanceof HTMLElement && visible(node));
  return visibleNodes.find((node) => {
    const label = compactText(`${node.getAttribute("aria-label") || ""} ${node.getAttribute("placeholder") || ""}`);
    return label.includes("message") ||
      label.includes("prompt") ||
      label.includes("ask") ||
      node.closest("[data-testid*='composer' i]") ||
      node.closest("[class*='composer' i]") ||
      node.tagName === "TEXTAREA";
  }) || visibleNodes[0] || null;
}

function findComposerSendButton() {
  const buttons = Array.from(document.querySelectorAll("button"))
    .filter((node) => node instanceof HTMLElement && visible(node));
  return buttons.find((button) =>
    button.closest(".composer-footer") &&
    String(button.className || "").includes("bg-token-foreground")
  ) || buttons
    .filter((button) => button.closest(".composer-footer"))
    .sort((a, b) => b.getBoundingClientRect().x - a.getBoundingClientRect().x)[0] || null;
}

function getComposerText(input) {
  if (input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement) return input.value;
  return input.textContent || "";
}

function setComposerText(input, text) {
  if (input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement) {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (input instanceof HTMLElement && input.isContentEditable) {
    input.focus();
    document.execCommand("selectAll", false);
    if (text) {
      document.execCommand("insertText", false, text);
    } else {
      document.execCommand("delete", false);
    }
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      inputType: text ? "insertText" : "deleteContentBackward",
      data: text || null,
    }));
    return true;
  }
  return false;
}

function clearComposer(input) {
  if (input) setComposerText(input, "");
}

function closeSlashOverlays() {
  document.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true,
  }));
  window.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true,
  }));
  document
    .querySelectorAll('[data-codexpp-slash-overlay="true"], [data-codexpp-slash-menu="true"]')
    .forEach((node) => {
      const overlay = node.closest?.('[data-composer-overlay-floating-ui="true"]');
      if (overlay instanceof HTMLElement) overlay.remove();
      else node.remove();
    });
}

function installStyle() {
  document.getElementById(STYLE_ID)?.remove();
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    [${ROOT_ATTR}="toast"] {
      font: inherit;
    }
  `;
  document.head.appendChild(style);
  return style;
}

function showToast(message) {
  const node = document.createElement("div");
  node.setAttribute(ROOT_ATTR, "toast");
  node.textContent = message;
  node.style.cssText = [
    "position:fixed",
    "left:50%",
    "bottom:24px",
    "z-index:2147483647",
    "transform:translateX(-50%)",
    "max-width:min(520px,calc(100vw - 32px))",
    "border:1px solid color-mix(in srgb,currentColor 14%,transparent)",
    "border-radius:8px",
    "background:var(--color-token-main-surface-primary,Canvas)",
    "color:var(--color-token-text-primary,CanvasText)",
    "box-shadow:0 12px 40px rgb(0 0 0 / 0.28)",
    "padding:10px 12px",
    "font-size:13px",
    "line-height:1.35",
    "pointer-events:none",
  ].join(";");
  document.body.appendChild(node);
  window.setTimeout(() => node.remove(), 2400);
}

function visible(node) {
  const rect = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
}

function compactText(text) {
  return String(text || "").replace(/\s+/g, "").trim().toLowerCase();
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

if (typeof module !== "undefined") {
  module.exports._internals = {
    parseCompactCommand,
    compactText,
    closeSlashOverlays,
  };
}
