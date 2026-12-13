
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: SHARED FOOTER
 * FILE: assets/js/footer.js
 * ============================================================
 *
 * PURPOSE:
 * Provides a centralized footer component for all JosJis
 * websites and applications.
 *
 * RESPONSIBILITIES:
 * 1. Load public information from the central configuration.
 * 2. Display official JosJis brand information.
 * 3. Display website navigation links.
 * 4. Display official community links.
 * 5. Display the official JJS token contract address.
 * 6. Display blockchain network information.
 * 7. Load shared layout styles from the main website.
 * 8. Prevent duplicate footer initialization.
 *
 * ARCHITECTURE:
 * - Independent from JosJis Core Modules.
 * - Uses the centralized public configuration.
 * - Supports applications hosted on separate domains.
 * - Exports a reusable renderFooter() function.
 *
 * CONFIGURATION SOURCE:
 * https://josjis.dev/config/app-config.json
 *
 * SHARED STYLE SOURCE:
 * https://josjis.dev/assets/css/shared-layout.css
 *
 * ============================================================
 */

// ============================================================
// 1. CENTRAL SETTINGS
// ============================================================

const CONFIG_URL =
    "https://josjis.dev/config/app-config.json";

const SHARED_STYLE_URL =
    "https://josjis.dev/assets/css/shared-layout.css";

const FOOTER_ID =
    "josjis-shared-footer";

const STYLE_ID =
    "josjis-shared-layout-style";

const CONFIG_CACHE_KEY =
    "josjisSharedConfigPromise";


// ============================================================
// 2. CONFIGURATION LOADER
// ============================================================

let configPromise = null;

/**
 * Load the centralized application configuration.
 *
 * The promise is reused to prevent duplicate requests
 * during the current page session.
 *
 * @returns {Promise<Object>}
 */
async function loadCentralConfig() {

    if (configPromise) {
        return configPromise;
    }

    configPromise = (async () => {

        const response = await fetch(CONFIG_URL, {
            method: "GET",
            cache: "no-cache",
            headers: {
                Accept: "application/json"
            }
        });

        if (!response.ok) {
            throw new Error(
                `Configuration request failed: ${response.status}`
            );
        }

        const config = await response.json();

        validateConfiguration(config);

        return config;

    })();

    try {

        return await configPromise;

    } catch (error) {

        configPromise = null;

        throw error;

    }
}


// ============================================================
// 3. CONFIGURATION VALIDATION
// ============================================================

/**
 * Validate required public configuration values.
 *
 * @param {Object} config
 * @returns {boolean}
 */
function validateConfiguration(config) {

    const requiredValues = [

        config?.app?.name,

        config?.app?.tagline,

        config?.app?.websiteUrl,

        config?.network?.name,

        config?.network?.explorer?.baseUrl,

        config?.contracts?.JJS_TOKEN,

        config?.social?.x,

        config?.social?.telegram,

        config?.social?.tiktok

    ];

    if (
        requiredValues.some(
            value =>
                typeof value !== "string" ||
                value.trim() === ""
        )
    ) {

        throw new Error(
            "Central application configuration is incomplete."
        );

    }

    validateHttpURL(config.app.websiteUrl);

    validateHttpURL(
        config.network.explorer.baseUrl
    );

    validateHttpURL(config.social.x);

    validateHttpURL(config.social.telegram);

    validateHttpURL(config.social.tiktok);

    if (
        !/^0x[a-fA-F0-9]{40}$/.test(
            config.contracts.JJS_TOKEN
        )
    ) {

        throw new Error(
            "Invalid JJS token contract address."
        );

    }

    return true;

}


// ============================================================
// 4. URL VALIDATION
// ============================================================

/**
 * Validate an HTTP or HTTPS URL.
 *
 * @param {string} value
 * @returns {URL}
 */
function validateHttpURL(value) {

    let url;

    try {

        url = new URL(value);

    } catch {

        throw new Error(
            "Invalid URL in central configuration."
        );

    }

    if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
    ) {

        throw new Error(
            "Only HTTP and HTTPS URLs are supported."
        );

    }

    return url;

}


// ============================================================
// 5. HTML ESCAPE HELPER
// ============================================================

/**
 * Escape HTML special characters.
 *
 * @param {*} value
 * @returns {string}
 */
function escapeHTML(value) {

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
// 6. WEBSITE URL HELPER
// ============================================================

/**
 * Generate absolute URLs for main website pages.
 *
 * @param {string} baseURL
 * @param {string} path
 * @returns {string}
 */
function createPageURL(baseURL, path = "") {

    const normalizedBaseURL =
        baseURL.endsWith("/")
            ? baseURL
            : `${baseURL}/`;

    return new URL(
        path,
        normalizedBaseURL
    ).href;

}


// ============================================================
// 7. SHARED STYLE LOADER
// ============================================================

/**
 * Load shared layout CSS from the main website.
 *
 * @returns {Promise<void>}
 */
async function loadSharedStyles() {

    const existingStyle =
        document.getElementById(STYLE_ID);

    if (existingStyle) {

        if (existingStyle.sheet) {
            return;
        }

        await new Promise((resolve, reject) => {

            existingStyle.addEventListener(
                "load",
                resolve,
                { once: true }
            );

            existingStyle.addEventListener(
                "error",
                () => reject(
                    new Error(
                        "Shared layout stylesheet failed to load."
                    )
                ),
                { once: true }
            );

        });

        return;

    }

    const stylesheet =
        document.createElement("link");

    stylesheet.id = STYLE_ID;

    stylesheet.rel = "stylesheet";

    stylesheet.href = SHARED_STYLE_URL;

    const loadingPromise =
        new Promise((resolve, reject) => {

            stylesheet.onload = resolve;

            stylesheet.onerror = () => {

                stylesheet.remove();

                reject(
                    new Error(
                        "Unable to load shared layout stylesheet."
                    )
                );

            };

        });

    document.head.appendChild(stylesheet);

    await loadingPromise;

}


// ============================================================
// 8. FOOTER HTML GENERATOR
// ============================================================

/**
 * Generate the shared footer markup.
 *
 * @param {Object} config
 * @returns {string}
 */
function generateFooterHTML(config) {

    const app = config.app;

    const network = config.network;

    const social = config.social;

    const contractAddress =
        config.contracts.JJS_TOKEN;

    const websiteURL =
        app.websiteUrl;

    const explorerURL =
        network.explorer.baseUrl;

    const pageURL = path =>
        createPageURL(websiteURL, path);

    const contractURL = createPageURL(
        explorerURL,
        `token/${encodeURIComponent(contractAddress)}`
    );

    const currentYear =
        new Date().getFullYear();

    return `

        <footer class="site-footer">

            <div class="footer-content">

                <!-- BRAND -->

                <div class="footer-brand">

                    <h3>
                        ${escapeHTML(app.name)}
                    </h3>

                    <p>
                        ${escapeHTML(app.tagline)}
                    </p>

                    <p class="footer-description">

                        A community-driven token built on Polygon,
                        focused on learning, transparency,
                        and ecosystem development.

                    </p>

                </div>


                <!-- QUICK LINKS -->

                <div class="footer-links">

                    <h4>Quick Links</h4>

                    <a href="${escapeHTML(pageURL(""))}">
                        Home
                    </a>

                    <a href="${escapeHTML(pageURL("about.html"))}">
                        About
                    </a>

                    <a href="${escapeHTML(pageURL("buy-jjs.html"))}">
                        How to Buy
                    </a>

                    <a href="${escapeHTML(pageURL("tokenomics.html"))}">
                        Tokenomics
                    </a>

                    <a href="${escapeHTML(pageURL("utility.html"))}">
                        Utility
                    </a>

                    <a href="${escapeHTML(pageURL("roadmap.html"))}">
                        Roadmap
                    </a>

                </div>


                <!-- ECOSYSTEM -->

                <div class="footer-links">

                    <h4>Ecosystem</h4>

                    <a href="${escapeHTML(pageURL("ecosystem.html"))}">
                        Ecosystem Overview
                    </a>

                    <a href="${escapeHTML(pageURL("liquidity/"))}">
                        Liquidity Center
                    </a>

                    <a href="${escapeHTML(pageURL("dashboard.html"))}">
                        Dashboard
                    </a>

                    <a href="${escapeHTML(pageURL("member.html"))}">
                        Member Area
                    </a>

                    <a href="${escapeHTML(pageURL("crypto-donations.html"))}">
                        Crypto Donations
                    </a>

                </div>


                <!-- COMMUNITY -->

                <div class="footer-social">

                    <h4>Community</h4>

                    <a
                        href="${escapeHTML(social.x)}"
                        target="_blank"
                        rel="noopener noreferrer">

                        X (Twitter)

                    </a>

                    <a
                        href="${escapeHTML(social.telegram)}"
                        target="_blank"
                        rel="noopener noreferrer">

                        Telegram

                    </a>

                    <a
                        href="${escapeHTML(social.tiktok)}"
                        target="_blank"
                        rel="noopener noreferrer">

                        TikTok

                    </a>

                    <a href="${escapeHTML(pageURL("contact.html"))}">
                        Contact
                    </a>

                </div>

            </div>


            <!-- OFFICIAL CONTRACT -->

            <div class="footer-contract">

                <h4>Official JJS Contract</h4>

                <p>
                    Network: ${escapeHTML(network.name)}
                </p>

                <div class="contract-address">

                    <a
                        href="${escapeHTML(contractURL)}"
                        target="_blank"
                        rel="noopener noreferrer">

                        ${escapeHTML(contractAddress)}

                    </a>

                </div>

                <p class="footer-contract-note">

                    Always verify the official contract address
                    before interacting with JJS.

                </p>

            </div>


            <!-- FOOTER BOTTOM -->

            <div class="footer-bottom">

                <p>

                    &copy; ${currentYear}

                    ${escapeHTML(app.name)}.

                    All rights reserved.

                </p>

                <p>
                    Built for the community.
                </p>

            </div>

        </footer>

    `;

}


// ============================================================
// 9. FOOTER RENDERER
// ============================================================

/**
 * Render the shared footer into a target container.
 *
 * @param {string|Element} target
 * @returns {Promise<Element>}
 */
export async function renderFooter(target = "body") {

    try {

        const existingFooter =
            document.getElementById(FOOTER_ID);

        if (existingFooter) {
            return existingFooter;
        }

        const container =
            typeof target === "string"
                ? document.querySelector(target)
                : target;

        if (
            !container ||
            !container.appendChild
        ) {

            throw new Error(
                "Footer target container was not found."
            );

        }

        const config =
            await loadCentralConfig();

        await loadSharedStyles();

        const wrapper =
            document.createElement("div");

        wrapper.id = FOOTER_ID;

        wrapper.innerHTML =
            generateFooterHTML(config);

        container.appendChild(wrapper);

        return wrapper;

    } catch (error) {

        console.error(
            "[JosJis Shared Footer] Initialization failed:",
            error
        );

        throw error;

    }

}


// ============================================================
// 10. AUTOMATIC INITIALIZATION
// ============================================================

/**
 * Automatically render the footer when the module
 * declares the data-josjis-footer attribute.
 *
 * Manual initialization remains available through
 * renderFooter().
 */
async function initializeAutomaticFooter() {

    const target =
        document.querySelector(
            "[data-josjis-footer]"
        );

    if (!target) {
        return;
    }

    await renderFooter(target);

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeAutomaticFooter,
        { once: true }
    );

} else {

    initializeAutomaticFooter();

}


// ============================================================
// 11. DEFAULT EXPORT
// ============================================================

export default {
    renderFooter
};
