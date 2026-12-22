
import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

const FOOTER_ID = "josjis-shared-footer";
const SHARED_STYLE_ATTRIBUTE = "data-josjis-shared-layout";

let footerRenderPromise = null;

async function loadCentralConfig() {
    await configReady;

    const config = getConfig();

    validateConfiguration(config);

    const websiteURL = normalizeHttpURL(config.app.websiteUrl);
    const explorerURL = normalizeHttpURL(
        config.network.explorer.baseUrl
    );

    return {
        ...config,
        app: {
            ...config.app,
            websiteUrl: websiteURL.href
        },
        network: {
            ...config.network,
            explorer: {
                ...config.network.explorer,
                baseUrl: explorerURL.href
            }
        },
        sharedStyleURL: new URL(
            "assets/css/shared-layout.css",
            websiteURL
        ).href
    };
}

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

    if (
        !/^0x[a-fA-F0-9]{40}$/.test(
            config.contracts.JJS_TOKEN
        )
    ) {
        throw new Error("Invalid JJS token contract address.");
    }

    normalizeHttpURL(config.app.websiteUrl);
    normalizeHttpURL(config.network.explorer.baseUrl);
    normalizeHttpURL(config.social.x);
    normalizeHttpURL(config.social.telegram);
    normalizeHttpURL(config.social.tiktok);

    return true;
}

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

function createPageURL(baseURL, path = "") {
    const normalizedBaseURL = baseURL.endsWith("/")
        ? baseURL
        : `${baseURL}/`;

    return new URL(
        String(path).replace(/^\/+/, ""),
        normalizedBaseURL
    ).href;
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
            existingStyle.addEventListener("load", resolve, {
                once: true
            });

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
    stylesheet.setAttribute(SHARED_STYLE_ATTRIBUTE, "true");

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

function generateFooterHTML(config) {
    const app = config.app;
    const network = config.network;
    const social = config.social;

    const contractAddress = config.contracts.JJS_TOKEN;
    const websiteURL = app.websiteUrl;
    const explorerURL = network.explorer.baseUrl;

    const pageURL = path => createPageURL(websiteURL, path);

    const contractURL = createPageURL(
        explorerURL,
        `token/${encodeURIComponent(contractAddress)}`
    );

    const currentYear = new Date().getFullYear();

    return `
        <footer class="site-footer">
            <div class="footer-content">
                <div class="footer-brand">
                    <h3>${escapeHTML(app.name)}</h3>

                    <p>${escapeHTML(app.tagline)}</p>

                    <p class="footer-description">
                        A community-driven token built on Polygon,
                        focused on learning, transparency,
                        and ecosystem development.
                    </p>
                </div>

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

                    <a href="${escapeHTML(pageURL("txcard.html"))}">
                        TxCard
                    </a>
                </div>

                <div class="footer-links">
                    <h4>Ecosystem</h4>

                    <a href="${escapeHTML(pageURL("ecosystem.html"))}">
                        Ecosystem Overview
                    </a>

                    <a href="${escapeHTML(pageURL("liquidity/"))}">
                        Liquidity Center
                    </a>

                    <a href="${escapeHTML(pageURL("community-lp.html"))}">
                        Community LP
                    </a>

                    <a href="${escapeHTML(pageURL("community-builders.html"))}">
                        Community Builders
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

                <div class="footer-social">
                    <h4>Community</h4>

                    <a
                        href="${escapeHTML(social.x)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        X (Twitter)
                    </a>

                    <a
                        href="${escapeHTML(social.telegram)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Telegram
                    </a>

                    <a
                        href="${escapeHTML(social.tiktok)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        TikTok
                    </a>

                    <a href="${escapeHTML(pageURL("contact.html"))}">
                        Contact
                    </a>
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

        if (!container || !container.appendChild) {
            throw new Error("Footer target container was not found.");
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
            "[josjis Shared Footer] Initialization failed:",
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
            "JosJis automatic footer initialization failed:",
            error
        );
    }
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

export default {
    renderFooter
};
