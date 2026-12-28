
/**
 * ============================================================
 * Project: josjis
 * File: assets/js/footer.js
 * Description: Centralized footer component for the
 *              JosJis ecosystem.
 *
 * Responsibilities:
 * - Load central application configuration.
 * - Generate ecosystem and service links.
 * - Display official JJS contract information.
 * - Load the shared layout stylesheet.
 *
 * Dependencies:
 * - config/config-loader.js
 * - assets/css/shared-layout.css
 *
 * Public API:
 * - renderFooter()
 *
 * Architecture:
 * - ES Module
 * - Shared Interface Component
 * ============================================================
 */

// ------------------------------------------------------------
// Imports
// ------------------------------------------------------------

import {
    configReady,
    getConfig
} from "../.https://code.josjis.dev/config/config-loader.js";

// ------------------------------------------------------------
// Constants
// ------------------------------------------------------------

const FOOTER_ID = "josjis-shared-footer";
const SHARED_STYLE_ATTRIBUTE = "data-josjis-shared-layout";

const FOOTER_DESCRIPTION =
    "A community-driven ecosystem focused on learning, transparency, and development.";

const WEBSITE_LINKS = Object.freeze([
    { label: "Home", path: "/" },
    { label: "About", path: "/about.html" },
    { label: "How to Buy", path: "/buy-jjs.html" },
    { label: "Tokenomics", path: "/tokenomics.html" },
    { label: "Ecosystem Overview", path: "/ecosystem.html" },
    { label: "TxCard", path: "/txcard.html" },
    { label: "Crypto Donations", path: "/crypto-donations.html" }
]);

const COMMUNITY_LINKS = Object.freeze([
    { label: "Community LP", path: "/community-lp.html" },
    { label: "Community Builders", path: "/community-builders.html" },
    { label: "Contact", path: "/contact.html" }
]);

const ERROR_MESSAGES = Object.freeze({
    INVALID_CONFIG: "Central application configuration is incomplete.",
    INVALID_URL: "Invalid URL in central configuration.",
    INVALID_PROTOCOL: "Only HTTP and HTTPS URLs are supported.",
    INVALID_TARGET: "Footer target container was not found.",
    STYLE_LOAD_FAILED: "Unable to load shared layout stylesheet."
});

// ------------------------------------------------------------
// Private State
// ------------------------------------------------------------

let footerRenderPromise = null;

// ------------------------------------------------------------
// Private Functions
// ------------------------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function normalizeHttpURL(value) {
    let url;

    try {
        url = new URL(value);
    } catch {
        throw new Error(ERROR_MESSAGES.INVALID_URL);
    }

    if (!["https:", "http:"].includes(url.protocol)) {
        throw new Error(ERROR_MESSAGES.INVALID_PROTOCOL);
    }

    if (url.username || url.password) {
        throw new Error(ERROR_MESSAGES.INVALID_URL);
    }

    return url;
}

function validateConfiguration(config) {
    const app = config?.app;
    const network = config?.network;
    const contracts = config?.contracts;
    const social = config?.social;

    const requiredValues = [
        app?.name,
        app?.tagline,
        app?.websiteUrl,
        app?.appUrl,
        app?.stakingUrl,
        app?.liquidityUrl,
        network?.name,
        network?.explorer?.tokenUrl,
        contracts?.JJS_TOKEN,
        social?.x,
        social?.telegram,
        social?.tiktok
    ];

    if (
        requiredValues.some(
            value =>
                typeof value !== "string" ||
                value.trim() === ""
        )
    ) {
        throw new Error(ERROR_MESSAGES.INVALID_CONFIG);
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(contracts.JJS_TOKEN)) {
        throw new Error("Invalid JJS token contract address.");
    }

    const urls = {
        website: normalizeHttpURL(app.websiteUrl),
        app: normalizeHttpURL(app.appUrl),
        staking: normalizeHttpURL(app.stakingUrl),
        liquidity: normalizeHttpURL(app.liquidityUrl),
        tokenExplorer: normalizeHttpURL(network.explorer.tokenUrl),
        x: normalizeHttpURL(social.x),
        telegram: normalizeHttpURL(social.telegram),
        tiktok: normalizeHttpURL(social.tiktok)
    };

    return {
        app,
        network,
        contracts,
        social,
        urls
    };
}

function createPageURL(baseURL, path = "") {
    const normalizedBaseURL = baseURL.href.endsWith("/")
        ? baseURL.href
        : `${baseURL.href}/`;

    return new URL(
        String(path).replace(/^\/+/, ""),
        normalizedBaseURL
    ).href;
}

async function loadCentralConfig() {
    await configReady;

    const config = getConfig();
    const validated = validateConfiguration(config);

    return {
        ...validated,
        sharedStyleURL: new URL(
            "assets/css/shared-layout.css",
            validated.urls.website
        ).href
    };
}

async function loadSharedStyles(styleURL) {
    const existingStyle = document.querySelector(
        `link[${SHARED_STYLE_ATTRIBUTE}]`
    );

    if (existingStyle) {
        if (existingStyle.sheet) {
            return;
        }

        await new Promise((resolve, reject) => {
            existingStyle.addEventListener("load", resolve, { once: true });

            existingStyle.addEventListener(
                "error",
                () => reject(new Error(ERROR_MESSAGES.STYLE_LOAD_FAILED)),
                { once: true }
            );
        });

        return;
    }

    const stylesheet = document.createElement("link");

    stylesheet.rel = "stylesheet";
    stylesheet.href = styleURL;
    stylesheet.setAttribute(SHARED_STYLE_ATTRIBUTE, "true");

    const loadingPromise = new Promise((resolve, reject) => {
        stylesheet.onload = resolve;

        stylesheet.onerror = () => {
            stylesheet.remove();
            reject(new Error(ERROR_MESSAGES.STYLE_LOAD_FAILED));
        };
    });

    document.head.appendChild(stylesheet);

    await loadingPromise;
}

function createFooterLink(url, label) {
    return `
        <a href="${escapeHTML(url)}">
            ${escapeHTML(label)}
        </a>
    `;
}

function createExternalFooterLink(url, label) {
    return `
        <a href="${escapeHTML(url)}"
           target="_blank"
           rel="noopener noreferrer">
            ${escapeHTML(label)}
        </a>
    `;
}

function generateLinkGroup(title, links, baseURL) {
    const items = links.map(item => {
        const url = createPageURL(baseURL, item.path);

        return createFooterLink(url, item.label);
    }).join("");

    return `
        <div class="footer-links">
            <h4>${escapeHTML(title)}</h4>
            ${items}
        </div>
    `;
}

function generateFooterHTML(config) {
    const {
        app,
        network,
        contracts,
        social,
        urls
    } = config;

    const websiteLinks = generateLinkGroup(
        "Website",
        WEBSITE_LINKS,
        urls.website
    );

    const communityLinks = generateLinkGroup(
        "Community",
        COMMUNITY_LINKS,
        urls.website
    );

    const dashboardURL = createPageURL(
        urls.app,
        "dashboard.html"
    );

    const tokenContractURL = createPageURL(
        urls.tokenExplorer,
        encodeURIComponent(contracts.JJS_TOKEN)
    );

    const currentYear = new Date().getFullYear();

    return `
        <footer class="site-footer">

            <div class="footer-content">

                <div class="footer-brand">
                    <h3>${escapeHTML(app.name)}</h3>

                    <p>${escapeHTML(app.tagline)}</p>

                    <p class="footer-description">
                        ${escapeHTML(FOOTER_DESCRIPTION)}
                    </p>
                </div>

                ${websiteLinks}

                <div class="footer-links">
                    <h4>Ecosystem Services</h4>

                    ${createFooterLink(
                        urls.app.href,
                        "JosJis App"
                    )}

                    ${createFooterLink(
                        dashboardURL,
                        "Dashboard"
                    )}

                    ${createFooterLink(
                        urls.staking.href,
                        "Staking"
                    )}

                    ${createFooterLink(
                        urls.liquidity.href,
                        "Liquidity Center"
                    )}

                    ${createExternalFooterLink(
                        social.x,
                        "X (Twitter)"
                    )}

                    ${createExternalFooterLink(
                        social.telegram,
                        "Telegram"
                    )}

                    ${createExternalFooterLink(
                        social.tiktok,
                        "TikTok"
                    )}
                </div>

                ${communityLinks}

            </div>

            <div class="footer-contract">
                <h4>Official JJS Contract</h4>

                <p>
                    Network: ${escapeHTML(network.name)}
                </p>

                <div class="contract-address">
                    <a href="${escapeHTML(tokenContractURL)}"
                       target="_blank"
                       rel="noopener noreferrer">
                        ${escapeHTML(contracts.JJS_TOKEN)}
                    </a>
                </div>

                <p class="footer-contract-note">
                    Always verify the official contract address
                    before interacting with JJS.
                </p>
            </div>

            <div class="footer-bottom">
                <p>
                    &copy; ${currentYear}
                    ${escapeHTML(app.name)}.
                    All rights reserved.
                </p>

                <p>Built for the community.</p>
            </div>

        </footer>
    `;
}

// ------------------------------------------------------------
// Public Functions
// ------------------------------------------------------------

export async function renderFooter(target = "body") {
    const existingFooter = document.getElementById(FOOTER_ID);

    if (existingFooter) {
        return existingFooter;
    }

    if (footerRenderPromise) {
        return footerRenderPromise;
    }

    footerRenderPromise = (async () => {
        const container = typeof target === "string"
            ? document.querySelector(target)
            : target;

        if (
            !container ||
            typeof container.appendChild !== "function"
        ) {
            throw new Error(ERROR_MESSAGES.INVALID_TARGET);
        }

        const config = await loadCentralConfig();

        await loadSharedStyles(config.sharedStyleURL);

        const existingAfterLoad = document.getElementById(FOOTER_ID);

        if (existingAfterLoad) {
            return existingAfterLoad;
        }

        const wrapper = document.createElement("div");

        wrapper.id = FOOTER_ID;
        wrapper.innerHTML = generateFooterHTML(config);

        container.appendChild(wrapper);

        return wrapper;
    })();

    try {
        return await footerRenderPromise;
    } catch (error) {
        console.error(
            "[JosJis Shared Footer] Initialization failed:",
            error
        );

        throw error;
    } finally {
        footerRenderPromise = null;
    }
}

async function initializeAutomaticFooter() {
    const target = document.querySelector("[data-josjis-footer]");

    if (!target) {
        return;
    }

    try {
        await renderFooter(target);
    } catch (error) {
        console.error(
            "[JosJis Shared Footer] Automatic initialization failed:",
            error
        );
    }
}

// ------------------------------------------------------------
// Module Initialization
// ------------------------------------------------------------

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAutomaticFooter,
        { once: true }
    );
} else {
    initializeAutomaticFooter();
}

// ------------------------------------------------------------
// Module Exports
// ------------------------------------------------------------

export default {
    renderFooter
};
