
/**
 * @file assets/js/footer.js
 * @description Shared footer component for the JosJis ecosystem.
 *
 * @requires config/config-loader.js
 * @requires assets/css/shared-layout.css
 *
 * @exports renderFooter
 * @exports default
 */

// ============================================================
// Imports
// ============================================================

import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

// ============================================================
// Constants
// ============================================================

const FOOTER_ID = "josjis-shared-footer";
const SHARED_STYLE_ATTRIBUTE = "data-josjis-shared-layout";

const FOOTER_DESCRIPTION =
    "A community-driven ecosystem focused on learning, transparency, and development.";

const FOOTER_LINKS = {
    website: {
        home: "",
        about: "about.html",
        buy: "buy-jjs.html",
        tokenomics: "tokenomics.html",
        utility: "utility.html",
        roadmap: "roadmap.html",
        txcard: "txcard.html",
        ecosystem: "ecosystem.html",
        liquidity: "liquidity/",
        communityLP: "community-lp.html",
        communityBuilders: "community-builders.html",
        donations: "crypto-donations.html",
        contact: "contact.html"
    },
    app: {
        home: "",
        dashboard: "dashboard.html",
        member: "member/"
    }
};

// ============================================================
// Private State
// ============================================================

let footerRenderPromise = null;

// ============================================================
// Private Functions
// ============================================================

function normalizeHttpURL(value) {
    let url;

    try {
        url = new URL(value);
    } catch {
        throw new Error("Invalid URL in central configuration.");
    }

    if (!["https:", "http:"].includes(url.protocol)) {
        throw new Error("Only HTTP and HTTPS URLs are supported.");
    }

    if (url.username || url.password) {
        throw new Error("URL must not contain credentials.");
    }

    return url;
}

function validateConfiguration(config) {
    const requiredValues = [
        config?.app?.name,
        config?.app?.tagline,
        config?.app?.websiteUrl,
        config?.network?.name,
        config?.network?.explorer?.tokenUrl,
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

    if (
        !/^0x[a-fA-F0-9]{40}$/.test(
            config.contracts.JJS_TOKEN
        )
    ) {
        throw new Error("Invalid JJS token contract address.");
    }

    normalizeHttpURL(config.app.websiteUrl);
    normalizeHttpURL(config.network.explorer.tokenUrl);
    normalizeHttpURL(config.social.x);
    normalizeHttpURL(config.social.telegram);
    normalizeHttpURL(config.social.tiktok);

    return true;
}

function createSubdomainURL(baseURL, subdomain) {
    const url = new URL(baseURL);

    url.hostname = `${subdomain}.${url.hostname}`;
    url.pathname = "/";
    url.search = "";
    url.hash = "";

    return url.href;
}

function createPageURL(baseURL, path = "") {
    const normalizedBaseURL = baseURL.endsWith("/")
        ? baseURL
        : `${baseURL}/`;

    return new URL(
        String(path).replace(/^\/+/, ""),
        normalizedBaseURL
    ).href;
}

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

async function loadCentralConfig() {
    await configReady;

    const config = getConfig();

    validateConfiguration(config);

    const websiteURL = normalizeHttpURL(
        config.app.websiteUrl
    );

    const tokenExplorerURL = normalizeHttpURL(
        config.network.explorer.tokenUrl
    );

    return {
        app: config.app,
        network: config.network,
        social: config.social,
        contracts: config.contracts,

        urls: {
            website: websiteURL.href,
            app: createSubdomainURL(
                websiteURL.href,
                "app"
            ),
            staking: createSubdomainURL(
                websiteURL.href,
                "staking"
            ),
            liquidity: createPageURL(
                websiteURL.href,
                FOOTER_LINKS.website.liquidity
            ),
            tokenExplorer: tokenExplorerURL.href
        },

        sharedStyleURL: new URL(
            "assets/css/shared-layout.css",
            websiteURL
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

    const stylesheet = document.createElement("link");

    stylesheet.rel = "stylesheet";
    stylesheet.href = styleURL;

    stylesheet.setAttribute(
        SHARED_STYLE_ATTRIBUTE,
        "true"
    );

    const loadingPromise = new Promise((resolve, reject) => {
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

function createFooterLink(url, label) {
    return `
        <a href="${escapeHTML(url)}">
            ${escapeHTML(label)}
        </a>
    `;
}

function createExternalFooterLink(url, label) {
    return `
        <a
            href="${escapeHTML(url)}"
            target="_blank"
            rel="noopener noreferrer"
        >
            ${escapeHTML(label)}
        </a>
    `;
}

function generateFooterHTML(config) {
    const { app, network, social, contracts, urls } = config;

    const websitePage = path =>
        createPageURL(urls.website, path);

    const appPage = path =>
        createPageURL(urls.app, path);

    const contractAddress = contracts.JJS_TOKEN;

    const contractURL = createPageURL(
        urls.tokenExplorer,
        encodeURIComponent(contractAddress)
    );

    const currentYear = new Date().getFullYear();

    return `
        <footer class="site-footer">

            <div class="footer-content">

                <div class="footer-brand">
                    <h3>${escapeHTML(app.name)}</h3>

                    <p>
                        ${escapeHTML(app.tagline)}
                    </p>

                    <p class="footer-description">
                        ${escapeHTML(FOOTER_DESCRIPTION)}
                    </p>
                </div>

                <div class="footer-links">
                    <h4>Website</h4>

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.home),
                        "Home"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.about),
                        "About"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.buy),
                        "How to Buy"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.tokenomics),
                        "Tokenomics"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.utility),
                        "Utility"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.roadmap),
                        "Roadmap"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.txcard),
                        "TxCard"
                    )}
                </div>

                <div class="footer-links">
                    <h4>Ecosystem</h4>

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.ecosystem),
                        "Ecosystem Overview"
                    )}

                    ${createFooterLink(
                        urls.liquidity,
                        "Liquidity Center"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.communityLP),
                        "Community LP"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.communityBuilders),
                        "Community Builders"
                    )}

                    ${createExternalFooterLink(
                        urls.staking,
                        "Staking"
                    )}

                    ${createExternalFooterLink(
                        urls.app,
                        "JosJis App"
                    )}

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.donations),
                        "Crypto Donations"
                    )}
                </div>

                <div class="footer-links">
                    <h4>Member Services</h4>

                    ${createFooterLink(
                        appPage(FOOTER_LINKS.app.dashboard),
                        "Dashboard"
                    )}

                    ${createFooterLink(
                        appPage(FOOTER_LINKS.app.member),
                        "Member Area"
                    )}

                    ${createFooterLink(
                        appPage(""),
                        "My Assets"
                    )}

                    <h4>Community</h4>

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

                    ${createFooterLink(
                        websitePage(FOOTER_LINKS.website.contact),
                        "Contact"
                    )}
                </div>

            </div>

            <div class="footer-contract">

                <h4>Official JJS Contract</h4>

                <p>
                    Network: ${escapeHTML(network.name)}
                </p>

                <div class="contract-address">
                    <a
                        href="${escapeHTML(contractURL)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        ${escapeHTML(contractAddress)}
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

                <p>
                    Built for the community.
                </p>

            </div>

        </footer>
    `;
}

// ============================================================
// Public Functions
// ============================================================

export async function renderFooter(target = "body") {
    const existingFooter = document.getElementById(
        FOOTER_ID
    );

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
            throw new Error(
                "Footer target container was not found."
            );
        }

        const config = await loadCentralConfig();

        await loadSharedStyles(
            config.sharedStyleURL
        );

        const existingAfterLoad =
            document.getElementById(FOOTER_ID);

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
    const target = document.querySelector(
        "[data-josjis-footer]"
    );

    if (!target) {
        return;
    }

    try {
        await renderFooter(target);
    } catch (error) {
        console.error(
            "JosJis automatic footer initialization failed:",
            error
        );
    }
}

// ============================================================
// Module Initialization
// ============================================================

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
// Module Exports
// ============================================================

export default {
    renderFooter
};
