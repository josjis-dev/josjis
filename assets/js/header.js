/**
 * ============================================================
 * Project: josjis
 * File: assets/js/header.js
 * Description: Integrates the shared website header.
 *
 * Responsibilities:
 * - Load shared configuration and header modules.
 * - Load the shared layout stylesheet.
 * - Mount the shared header on josjis.dev.
 *
 * Dependencies:
 * - https://code.josjis.dev/config/config-loader.js
 * - https://code.josjis.dev/components/header.js
 * - https://code.josjis.dev/css/shared-layout.css
 *
 * Public API:
 * - renderHeader()
 *
 * Architecture:
 * - ES Module
 * - Shared Component Integration
 * ============================================================
 */

/**
 * Shared header integration for josjis.dev.
 *
 * The header component and stylesheet are provided by josjis-code.
 */

const SHARED_HEADER_MODULE =
    "https://code.josjis.dev/components/header.js";

const SHARED_CONFIG_MODULE =
    "https://code.josjis.dev/config/config-loader.js";

const SHARED_STYLESHEET =
    "https://code.josjis.dev/css/shared-layout.css";

const HEADER_SELECTOR = "[data-josjis-header]";
const STYLE_ATTRIBUTE = "data-josjis-code-layout";

let initializationPromise = null;

async function loadSharedStylesheet() {
    const existing = document.querySelector(
        `link[${STYLE_ATTRIBUTE}]`
    );

    if (existing?.sheet) {
        return;
    }

    if (existing) {
        await new Promise((resolve, reject) => {
            existing.addEventListener("load", resolve, { once: true });
            existing.addEventListener(
                "error",
                () => reject(new Error("Unable to load josjis-code stylesheet.")),
                { once: true }
            );
        });
        return;
    }

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = SHARED_STYLESHEET;
    link.setAttribute(STYLE_ATTRIBUTE, "true");

    const loaded = new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = () => {
            link.remove();
            reject(new Error("Unable to load josjis-code stylesheet."));
        };
    });

    document.head.appendChild(link);
    await loaded;
}

export async function renderHeader(target = HEADER_SELECTOR) {
    const container = typeof target === "string"
        ? document.querySelector(target)
        : target;

    if (!container || typeof container.appendChild !== "function") {
        throw new Error("Header target element was not found.");
    }

    await loadSharedStylesheet();

    const [{ configReady }, { mountHeader }] = await Promise.all([
        import(SHARED_CONFIG_MODULE),
        import(SHARED_HEADER_MODULE)
    ]);

    await configReady;

    return mountHeader(container, {
        mode: "website",
        replace: true
    });
}

async function initializeHeader() {
    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        const target = document.querySelector(HEADER_SELECTOR);

        if (!target) {
            return null;
        }

        return renderHeader(target);
    })();

    try {
        return await initializationPromise;
    } catch (error) {
        initializationPromise = null;
        console.error("[josjis] Shared header initialization failed:", error);
        throw error;
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeHeader, {
        once: true
    });
} else {
    initializeHeader();
}

export default renderHeader;
