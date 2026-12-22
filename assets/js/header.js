
/**
 * ============================================================
 * Project: josjis
 * File: assets/js/header.js
 * Description: Provides the centralized responsive navigation
 *              header for the josjis ecosystem.
 *
 * Responsibilities:
 * - Load application settings from the central configuration.
 * - Detect the current website or application mode.
 * - Generate navigation menus for each application.
 * - Load the centralized layout stylesheet.
 * - Manage dropdown and responsive navigation interactions.
 * - Highlight the active navigation item.
 *
 * Dependencies:
 * - config/config-loader.js
 * - assets/css/shared-layout.css
 *
 * Public API:
 * - renderHeader()
 *
 * Architecture:
 * - ES Module
 * - Shared Interface Component
 * - Central Configuration Integrated
 * ============================================================
 */

// ------------------------------------------------------------
// Imports
// ------------------------------------------------------------

import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

// ------------------------------------------------------------
// Constants
// ------------------------------------------------------------

const HEADER_ID = "josjis-shared-header";
const HEADER_STYLE_ID = "josjis-shared-dropdown-style";
const HEADER_INIT_KEY = "__josjisSharedHeaderInitialized";
const SHARED_STYLE_ATTRIBUTE = "data-josjis-shared-layout";

const SUPPORTED_MODES = Object.freeze([
    "website",
    "app",
    "staking",
    "liquidity"
]);

const NAVIGATION = Object.freeze({
    website: [
        { label: "Home", path: "/" },
        { label: "How to Buy", path: "/buy-jjs.html" },
        { label: "About", path: "/about.html" },
        {
            label: "Token",
            children: [
                { label: "Tokenomics", path: "/tokenomics.html" },
                { label: "Utility", path: "/utility.html" }
            ]
        },
        {
            label: "Ecosystem",
            children: [
                { label: "Ecosystem Overview", path: "/ecosystem.html" },
                { label: "Liquidity Center", path: "/liquidity/" },
                { label: "Community LP", path: "/community-lp.html" },
                {
                    label: "Community Builders",
                    path: "/community-builders.html"
                }
            ]
        },
        { label: "Dashboard", destination: "app", path: "/dashboard.html" },
        { label: "TxCard", path: "/txcard.html" },
        { label: "Member Area", destination: "app", path: "/member/" },
        {
            label: "Community",
            children: [
                { label: "Donate", path: "/crypto-donations.html" },
                { label: "Roadmap", path: "/roadmap.html" },
                { label: "Contact", path: "/contact.html" }
            ]
        }
    ],

    app: [
        { label: "Home", destination: "app", path: "/" },
        { label: "Dashboard", destination: "app", path: "/dashboard.html" },
        { label: "Member Area", destination: "app", path: "/member/" },
        {
            label: "My Assets",
            destination: "app",
            path: "/member/my-assets/"
        },
        {
            label: "Services",
            children: [
                {
                    label: "Staking",
                    destination: "staking",
                    path: "/"
                },
                {
                    label: "Liquidity Center",
                    destination: "website",
                    path: "/liquidity/"
                }
            ]
        },
        {
            label: "Official Website",
            destination: "website",
            path: "/"
        }
    ],

    staking: [
        { label: "App Home", destination: "app", path: "/" },
        { label: "Dashboard", destination: "app", path: "/dashboard.html" },
        { label: "Member Area", destination: "app", path: "/member/" },
        { label: "Staking", destination: "staking", path: "/" },
        {
            label: "Liquidity",
            destination: "website",
            path: "/liquidity/"
        },
        {
            label: "Official Website",
            destination: "website",
            path: "/"
        }
    ],

    liquidity: [
        { label: "Website", destination: "website", path: "/" },
        { label: "Dashboard", destination: "app", path: "/dashboard.html" },
        { label: "Member Area", destination: "app", path: "/member/" },
        { label: "Staking", destination: "staking", path: "/" },
        {
            label: "Liquidity Center",
            destination: "website",
            path: "/liquidity/"
        }
    ]
});

const ERROR_MESSAGES = Object.freeze({
    INVALID_CONFIG: "Required header configuration is missing.",
    INVALID_MODE: "Unsupported header navigation mode.",
    INVALID_TARGET: "Header target element was not found.",
    INVALID_URL: "Invalid application URL in central configuration.",
    INVALID_PROTOCOL: "Unsupported application URL protocol.",
    STYLE_LOAD_FAILED: "Unable to load shared layout stylesheet."
});

// ------------------------------------------------------------
// Private State
// ------------------------------------------------------------

let headerRenderPromise = null;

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

function normalizePath(path) {
    if (!path || path === "/") {
        return "/";
    }

    return path.replace(/\/+$/, "") || "/";
}

function normalizeWebsiteURL(value) {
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

    url.search = "";
    url.hash = "";
    url.pathname = "/";

    return url;
}

function createApplicationURLs(websiteURL) {
    const baseHostname = websiteURL.hostname.replace(/^www\./, "");

    const appURL = new URL(websiteURL.href);
    appURL.hostname = `app.${baseHostname}`;

    const stakingURL = new URL(websiteURL.href);
    stakingURL.hostname = `staking.${baseHostname}`;

    return {
        websiteURL,
        appURL,
        stakingURL
    };
}

async function loadHeaderConfig() {
    await configReady;

    const config = getConfig();

    const appName = config?.app?.name;
    const websiteUrl = config?.app?.websiteUrl;

    if (
        typeof appName !== "string" ||
        !appName.trim() ||
        typeof websiteUrl !== "string" ||
        !websiteUrl.trim()
    ) {
        throw new Error(ERROR_MESSAGES.INVALID_CONFIG);
    }

    const websiteURL = normalizeWebsiteURL(websiteUrl);
    const applicationURLs = createApplicationURLs(websiteURL);

    return {
        appName: appName.trim(),
        ...applicationURLs,
        sharedStyleURL: new URL(
            "assets/css/shared-layout.css",
            websiteURL
        ).href
    };
}

function detectHeaderMode(target) {
    const explicitMode =
        target?.dataset?.josjisHeaderMode ||
        document.body?.dataset?.josjisHeaderMode;

    if (explicitMode) {
        if (!SUPPORTED_MODES.includes(explicitMode)) {
            throw new Error(ERROR_MESSAGES.INVALID_MODE);
        }

        return explicitMode;
    }

    const hostname = window.location.hostname.toLowerCase();
    const pathname = normalizePath(window.location.pathname);

    if (hostname.startsWith("app.")) {
        return "app";
    }

    if (hostname.startsWith("staking.")) {
        return "staking";
    }

    if (hostname.startsWith("liquidity.")) {
        return "liquidity";
    }

    if (pathname === "/liquidity") {
        return "liquidity";
    }

    return "website";
}

function getDestinationURL(item, config, mode) {
    const destination = item.destination || mode;

    const destinations = {
        website: config.websiteURL,
        app: config.appURL,
        staking: config.stakingURL
    };

    const baseURL = destinations[destination];

    if (!baseURL) {
        throw new Error(
            `Navigation destination is not configured: ${destination}`
        );
    }

    return new URL(
        String(item.path ?? "").replace(/^\/+/, ""),
        baseURL
    ).href;
}

function getNavigation(mode) {
    const navigation = NAVIGATION[mode];

    if (!navigation) {
        throw new Error(ERROR_MESSAGES.INVALID_MODE);
    }

    return navigation;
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
                    new Error(ERROR_MESSAGES.STYLE_LOAD_FAILED)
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
                new Error(ERROR_MESSAGES.STYLE_LOAD_FAILED)
            );
        };
    });

    document.head.appendChild(stylesheet);

    await loadingPromise;
}

function loadDropdownStyles() {
    if (document.getElementById(HEADER_STYLE_ID)) {
        return;
    }

    const style = document.createElement("style");

    style.id = HEADER_STYLE_ID;

    style.textContent = `
        #${HEADER_ID} .nav-dropdown {
            position: relative;
        }

        #${HEADER_ID} .nav-dropdown .dropdown-menu {
            display: none;
        }

        #${HEADER_ID} .nav-dropdown.open .dropdown-menu {
            display: block;
        }

        #${HEADER_ID} .dropdown-arrow {
            display: inline-block;
            font-size: 20px;
            margin-left: 5px;
            line-height: 1;
            transition: transform 0.25s ease;
        }

        #${HEADER_ID} .nav-dropdown.open .dropdown-arrow {
            transform: rotate(180deg);
        }

        #${HEADER_ID} .nav-dropdown.has-active > .dropdown-toggle {
            color: var(--josjis-primary, inherit);
        }
    `;

    document.head.appendChild(style);
}

function generateNavigationHTML(items, config, mode) {
    return items.map((item, index) => {
        if (item.path !== undefined) {
            const url = getDestinationURL(item, config, mode);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page-url="${escapeHTML(url)}"
                >
                    ${escapeHTML(item.label)}
                </a>
            `;
        }

        if (!Array.isArray(item.children)) {
            return "";
        }

        const submenuId = `josjis-submenu-${index}`;

        const submenuHTML = item.children.map(child => {
            const url = getDestinationURL(child, config, mode);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page-url="${escapeHTML(url)}"
                >
                    ${escapeHTML(child.label)}
                </a>
            `;
        }).join("");

        return `
            <div class="nav-dropdown">
                <button
                    class="dropdown-toggle"
                    type="button"
                    aria-expanded="false"
                    aria-controls="${submenuId}"
                >
                    ${escapeHTML(item.label)}
                    <span class="dropdown-arrow" aria-hidden="true">▾</span>
                </button>

                <div
                    class="dropdown-menu"
                    id="${submenuId}"
                >
                    ${submenuHTML}
                </div>
            </div>
        `;
    }).join("");
}

function generateHeaderHTML(config, mode) {
    const homeURL = getDestinationURL(
        {
            destination: mode === "website" ? "website" : mode,
            path: "/"
        },
        config,
        mode
    );

    const navigation = getNavigation(mode);

    return `
        <header
            class="site-header"
            data-header-mode="${escapeHTML(mode)}"
        >
            <a
                href="${escapeHTML(homeURL)}"
                class="logo"
                aria-label="${escapeHTML(config.appName)} Home"
            >
                ${escapeHTML(config.appName)}
            </a>

            <button
                class="menu-toggle"
                id="josjis-menu-toggle"
                type="button"
                aria-label="Toggle navigation"
                aria-expanded="false"
                aria-controls="josjis-main-nav"
            >
                <span></span>
                <span></span>
                <span></span>
            </button>

            <nav
                id="josjis-main-nav"
                class="main-nav"
                aria-label="Main navigation"
            >
                ${generateNavigationHTML(
                    navigation,
                    config,
                    mode
                )}
            </nav>
        </header>
    `;
}

function initializeActiveNavigation(header) {
    const currentURL = new URL(window.location.href);
    const navLinks = header.querySelectorAll(".main-nav a");

    navLinks.forEach(link => {
        const targetURL = new URL(link.dataset.pageUrl);

        if (
            targetURL.origin !== currentURL.origin ||
            normalizePath(targetURL.pathname) !==
                normalizePath(currentURL.pathname)
        ) {
            return;
        }

        link.classList.add("active");
        link.setAttribute("aria-current", "page");

        const dropdown = link.closest(".nav-dropdown");

        if (dropdown) {
            dropdown.classList.add("has-active");
        }
    });
}

function initializeHeaderInteractions(header) {
    const menuToggle = header.querySelector(".menu-toggle");
    const mainNav = header.querySelector(".main-nav");
    const dropdowns = header.querySelectorAll(".nav-dropdown");
    const navLinks = header.querySelectorAll(".main-nav a");

    if (!menuToggle || !mainNav) {
        return;
    }

    function closeAllDropdowns() {
        dropdowns.forEach(dropdown => {
            dropdown.classList.remove("open");

            const button = dropdown.querySelector(".dropdown-toggle");

            if (button) {
                button.setAttribute("aria-expanded", "false");
            }
        });
    }

    function closeMainMenu() {
        mainNav.classList.remove("open");
        menuToggle.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");

        closeAllDropdowns();
    }

    menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");

        menuToggle.classList.toggle("active", isOpen);
        menuToggle.setAttribute("aria-expanded", String(isOpen));

        if (!isOpen) {
            closeAllDropdowns();
        }
    });

    dropdowns.forEach(dropdown => {
        const button = dropdown.querySelector(".dropdown-toggle");

        if (!button) {
            return;
        }

        button.addEventListener("click", () => {
            const isCurrentlyOpen = dropdown.classList.contains("open");

            closeAllDropdowns();

            if (!isCurrentlyOpen) {
                dropdown.classList.add("open");
                button.setAttribute("aria-expanded", "true");
            }
        });
    });

    navLinks.forEach(link => {
        link.addEventListener("click", closeMainMenu);
    });

    document.addEventListener("click", event => {
        if (!header.contains(event.target)) {
            closeAllDropdowns();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMainMenu();
        }
    });
}

// ------------------------------------------------------------
// Public Functions
// ------------------------------------------------------------

export async function renderHeader(target = "body") {
    const existingHeader = document.getElementById(HEADER_ID);

    if (existingHeader) {
        return existingHeader.querySelector(".site-header");
    }

    if (headerRenderPromise) {
        return headerRenderPromise;
    }

    headerRenderPromise = (async () => {
        const container = typeof target === "string"
            ? document.querySelector(target)
            : target;

        if (
            !container ||
            typeof container.appendChild !== "function"
        ) {
            throw new Error(ERROR_MESSAGES.INVALID_TARGET);
        }

        const config = await loadHeaderConfig();
        const mode = detectHeaderMode(container);

        await loadSharedStyles(config.sharedStyleURL);

        loadDropdownStyles();

        const existingAfterLoad = document.getElementById(HEADER_ID);

        if (existingAfterLoad) {
            return existingAfterLoad.querySelector(".site-header");
        }

        const wrapper = document.createElement("div");

        wrapper.id = HEADER_ID;
        wrapper.innerHTML = generateHeaderHTML(config, mode);

        if (container === document.body) {
            container.insertBefore(wrapper, container.firstChild);
        } else {
            container.appendChild(wrapper);
        }

        const header = wrapper.querySelector(".site-header");

        initializeActiveNavigation(wrapper);
        initializeHeaderInteractions(wrapper);

        return header;
    })();

    try {
        return await headerRenderPromise;
    } finally {
        headerRenderPromise = null;
    }
}

// ------------------------------------------------------------
// Module Initialization
// ------------------------------------------------------------

async function initializeAutomaticHeader() {
    if (window[HEADER_INIT_KEY]) {
        return;
    }

    window[HEADER_INIT_KEY] = true;

    try {
        const target = document.querySelector("[data-josjis-header]");

        await renderHeader(target || "body");
    } catch (error) {
        window[HEADER_INIT_KEY] = false;

        console.error(
            "josjis shared header initialization failed:",
            error
        );
    }
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAutomaticHeader,
        { once: true }
    );
} else {
    initializeAutomaticHeader();
}

// ------------------------------------------------------------
// Module Exports
// ------------------------------------------------------------

export default renderHeader;
