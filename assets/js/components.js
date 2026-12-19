
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: SHARED COMPONENTS
 * FILE: assets/js/components.js
 * ============================================================
 *
 * PURPOSE:
 * Provides reusable interface components across the josjis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Render the official JJS contract address.
 * - Copy the JJS contract address to the clipboard.
 * - Display temporary notification messages.
 * - Display reusable modal dialogs.
 * - Render reusable information cards.
 * - Escape HTML content before inserting dynamic text.
 *
 * ARCHITECTURE:
 * - Uses the centralized Core public entry point.
 * - Retrieves contract information through the Registry namespace.
 * - Exposes component functions through the global window object.
 *
 * IMPORTANT:
 * - Never hardcode contract addresses.
 * - Preserve existing global function names.
 */

// ============================================================
// 1. IMPORT CENTRALIZED CORE
// ============================================================

import { Registry } from "./core/index.js";

const CONTRACTS = Registry.CONTRACTS;

const JJS_CONTRACT = CONTRACTS?.JJS?.address ?? "";

const IS_VALID_JJS_CONTRACT =
    typeof JJS_CONTRACT === "string" &&
    /^0x[a-fA-F0-9]{40}$/.test(JJS_CONTRACT);

const ALERT_DURATION = 4000;


// ============================================================
// 2. CONTRACT ADDRESS COMPONENT
// ============================================================

/**
 * Render the official JJS contract address.
 *
 * @param {string} targetId - Target container element ID.
 */
function renderContract(targetId) {

    const target = document.getElementById(targetId);

    if (!target) return;

    target.replaceChildren();

    const container = document.createElement("div");
    container.className = "jjs-contract-component";

    const address = document.createElement("span");
    address.className = "jjs-contract-address";

    address.textContent = IS_VALID_JJS_CONTRACT
        ? JJS_CONTRACT
        : "Contract address unavailable";

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "Copy Address";
    button.disabled = !IS_VALID_JJS_CONTRACT;
    button.addEventListener("click", copyJJSContract);

    container.append(address, button);
    target.appendChild(container);

}


/**
 * Copy the official JJS contract address to the clipboard.
 *
 * @returns {Promise<boolean>} Clipboard operation status.
 */
async function copyJJSContract() {

    if (!IS_VALID_JJS_CONTRACT) {

        showJJSAlert(
            "JJS contract address is unavailable.",
            "error"
        );

        return false;

    }

    try {

        if (
            !navigator.clipboard ||
            typeof navigator.clipboard.writeText !== "function"
        ) {
            throw new Error(
                "Clipboard API is unavailable."
            );
        }

        await navigator.clipboard.writeText(JJS_CONTRACT);

        showJJSAlert(
            "Contract address copied successfully!",
            "success"
        );

        return true;

    } catch (error) {

        console.error(
            "[josjis Components] Clipboard operation failed:",
            error
        );

        showJJSAlert(
            "Unable to copy contract address.",
            "error"
        );

        return false;

    }

}


// ============================================================
// 3. ALERT COMPONENT
// ============================================================

/**
 * Display a temporary notification message.
 *
 * @param {string} message - Notification message.
 * @param {string} type - Notification type.
 */
function showJJSAlert(message, type = "info") {

    let alertBox = document.getElementById("jjsAlert");

    if (!alertBox) {

        alertBox = document.createElement("div");

        alertBox.id = "jjsAlert";
        alertBox.className = "jjs-alert";

        document.body.appendChild(alertBox);

    }

    const allowedTypes = [
        "info",
        "success",
        "error",
        "warning"
    ];

    const alertType = allowedTypes.includes(type)
        ? type
        : "info";

    alertBox.textContent = String(message ?? "");
    alertBox.className = `jjs-alert ${alertType}`;
    alertBox.style.display = "block";

    clearTimeout(alertBox.hideTimer);

    alertBox.hideTimer = setTimeout(() => {

        alertBox.style.display = "none";

    }, ALERT_DURATION);

}


// ============================================================
// 4. MODAL COMPONENT
// ============================================================

/**
 * Display a modal dialog.
 *
 * @param {string} title - Modal title.
 * @param {string} message - Modal message.
 */
function showJJSModal(title, message) {

    let modal = document.getElementById("jjsModal");

    if (!modal) {

        modal = document.createElement("div");

        modal.id = "jjsModal";
        modal.className = "jjs-modal";

        document.body.appendChild(modal);

    }

    const content = document.createElement("div");
    content.className = "jjs-modal-content";

    const heading = document.createElement("h2");
    heading.textContent = String(title ?? "");

    const paragraph = document.createElement("p");
    paragraph.textContent = String(message ?? "");

    const closeButton = document.createElement("button");

    closeButton.type = "button";
    closeButton.textContent = "Close";
    closeButton.addEventListener("click", closeJJSModal);

    content.append(
        heading,
        paragraph,
        closeButton
    );

    modal.replaceChildren(content);
    modal.style.display = "flex";

}


/**
 * Close the active modal dialog.
 */
function closeJJSModal() {

    const modal = document.getElementById("jjsModal");

    if (modal) {
        modal.style.display = "none";
    }

}


// ============================================================
// 5. INFORMATION CARD COMPONENT
// ============================================================

/**
 * Render a reusable information card.
 *
 * @param {string} targetId - Target container element ID.
 * @param {string} title - Card title.
 * @param {string} value - Main card value.
 * @param {string} description - Optional card description.
 */
function renderJJSInfoCard(
    targetId,
    title,
    value,
    description = ""
) {

    const target = document.getElementById(targetId);

    if (!target) return;

    const card = document.createElement("div");
    card.className = "jjs-info-card";

    const heading = document.createElement("h3");
    heading.textContent = String(title ?? "");

    const mainValue = document.createElement("div");
    mainValue.className = "jjs-info-value";
    mainValue.textContent = String(value ?? "");

    const paragraph = document.createElement("p");
    paragraph.textContent = String(description ?? "");

    card.append(
        heading,
        mainValue,
        paragraph
    );

    target.replaceChildren(card);

}


// ============================================================
// 6. HTML ESCAPE HELPER
// ============================================================

/**
 * Escape special HTML characters to prevent HTML injection.
 *
 * @param {*} value - Value to escape.
 * @returns {string} Escaped HTML string.
 */
function escapeJJSHTML(value) {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );

}


// ============================================================
// 7. GLOBAL COMPONENT REGISTRATION
// ============================================================

/**
 * Expose component functions globally.
 *
 * Preserves compatibility with existing HTML
 * inline event handlers and classic scripts.
 */
Object.assign(window, {

    renderContract,
    copyJJSContract,

    showJJSAlert,

    showJJSModal,
    closeJJSModal,

    renderJJSInfoCard,

    escapeJJSHTML

});


// ============================================================
// 8. COMPONENT INITIALIZATION
// ============================================================

console.info(
    "[josjis Components] Shared components initialized."
);
