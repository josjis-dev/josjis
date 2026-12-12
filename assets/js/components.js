/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: SHARED COMPONENTS
 * FILE: assets/js/components.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides reusable interface components across the JosJis website.
 *
 * RESPONSIBILITIES:
 * 1. Render the official JJS contract address.
 * 2. Copy the JJS contract address to the clipboard.
 * 3. Display temporary notification messages.
 * 4. Display reusable modal dialogs.
 * 5. Render reusable information cards.
 * 6. Escape HTML content before inserting dynamic text.
 *
 * ARCHITECTURE:
 * - Uses the centralized Core Contract Registry.
 * - Retrieves the JJS contract address from contract-registry.js.
 * - Exposes component functions through the global window object.
 *
 * IMPORTANT:
 * - Do not hardcode contract addresses in this file.
 * - Manage official contract information through config/config-loader.js.
 * - Keep global function names available for existing HTML calls.
 */

// ============================================================
// 1. IMPORT CENTRALIZED CONFIGURATION
// ============================================================

import { CONTRACTS } from "./core/contract-registry.js";

/**
 * Official JJS token contract address.
 */
const JJS_CONTRACT = CONTRACTS.JJS?.address;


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

    target.innerHTML = `
        <div class="jjs-contract-component">

            <span class="jjs-contract-address">
                ${escapeJJSHTML(JJS_CONTRACT)}
            </span>

            <button
                type="button"
                onclick="copyJJSContract()">
                Copy Address
            </button>

        </div>
    `;

}


/**
 * Copy the official JJS contract address to the clipboard.
 */
async function copyJJSContract() {

    try {

        await navigator.clipboard.writeText(JJS_CONTRACT);

        showJJSAlert(
            "Contract address copied successfully!",
            "success"
        );

    } catch (error) {

        console.error(
            "[JosJis Components] Clipboard operation failed:",
            error
        );

        showJJSAlert(
            "Unable to copy contract address.",
            "error"
        );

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

    alertBox.textContent = message;
    alertBox.className = "jjs-alert " + type;

    alertBox.style.display = "block";

    clearTimeout(alertBox.hideTimer);

    alertBox.hideTimer = setTimeout(() => {

        alertBox.style.display = "none";

    }, 4000);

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

    modal.innerHTML = `
        <div class="jjs-modal-content">

            <h2>${escapeJJSHTML(title)}</h2>

            <p>${escapeJJSHTML(message)}</p>

            <button
                type="button"
                onclick="closeJJSModal()">
                Close
            </button>

        </div>
    `;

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

    target.innerHTML = `
        <div class="jjs-info-card">

            <h3>${escapeJJSHTML(title)}</h3>

            <div class="jjs-info-value">
                ${escapeJJSHTML(value)}
            </div>

            <p>
                ${escapeJJSHTML(description)}
            </p>

        </div>
    `;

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

    return String(value).replace(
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
 * This preserves compatibility with existing HTML
 * inline event handlers and other classic scripts.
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

console.log("JosJis shared components loaded.");
