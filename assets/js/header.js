
/* JOSJIS SHARED HEADER */

const CONFIG_URL = "https://josjis.dev/config/app-config.json";
const STYLE_URL = "https://josjis.dev/assets/css/shared-layout.css";

const HEADER_ID = "josjis-shared-header";
const HEADER_STYLE_ID = "josjis-shared-header-dropdown-style";
const HEADER_INIT_KEY = "__josjisSharedHeaderInitialized";

const NAVIGATION = [
    {
        label: "Home",
        path: "/"
    },
    {
        label: "How to Buy",
        path: "/buy-jjs.html"
    },
    {
        label: "About",
        path: "/about.html"
    },
    {
        label: "Token",
        children: [
            {
                label: "Tokenomics",
                path: "/tokenomics.html"
            },
            {
                label: "Utility",
                path: "/utility.html"
            }
        ]
    },
    {
        label: "Ecosystem",
        children: [
            {
                label: "Ecosystem Overview",
                path: "/ecosystem.html"
            },
            {
                label: "Liquidity Center",
                path: "/liquidity/"
            },
            {
                label: "Community LP",
                path: "/community-lp.html"
            },
            {
                label: "Community Builders",
                path: "/community-builders.html"
            }
        ]
    },
    {
        label: "Dashboard",
        path: "/dashboard.html"
    },
    {
        label: "TxCard",
        path: "/txcard.html"
    },
    {
        label: "Member Area",
        path: "/member.html"
    },
    {
        label: "Community",
        children: [
            {
                label: "Donate",
                path: "/crypto-donations.html"
            },
            {
                label: "Roadmap",
                path: "/roadmap.html"
            },
            {
                label: "Contact",
                path: "/contact.html"
            }
        ]
    }
];


// LOAD CENTRAL CONFIGURATION

async function loadHeaderConfig() {
    const response = await fetch(CONFIG_URL, {
        cache: "no-cache"
    });

    if (!response.ok) {
        throw new Error("Unable to load central configuration.");
    }

    const config = await response.json();

    const websiteUrl = config?.app?.websiteUrl;
    const appName = config?.app?.name;

    if (!websiteUrl || !appName) {
        throw new Error("Required header configuration is missing.");
    }

    const normalizedWebsiteUrl = websiteUrl.endsWith("/")
        ? websiteUrl
        : `${websiteUrl}/`;

    const parsedWebsiteUrl = new URL(normalizedWebsiteUrl);

    if (!["https:", "http:"].includes(parsedWebsiteUrl.protocol)) {
        throw new Error("Invalid website URL protocol.");
    }

    return {
        websiteUrl: normalizedWebsiteUrl,
        appName
    };
}


// HTML UTILITIES

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


function createPageURL(path, websiteUrl) {
    return new URL(
        path.replace(/^\/+/, ""),
        websiteUrl
    ).href;
}


function normalizePath(path) {
    if (!path || path === "/") {
        return "/";
    }

    return path.replace(/\/+$/, "");
}


// LOAD SHARED CSS

async function loadSharedStyles() {
    const existingStyle = document.querySelector(
        'link[data-josjis-shared-layout]'
    );

    if (existingStyle) {
        if (existingStyle.sheet) {
            return;
        }

        await new Promise((resolve, reject) => {
            existingStyle.addEventListener("load", resolve, { once: true });
            existingStyle.addEventListener("error", reject, { once: true });
        });

        return;
    }

    await new Promise((resolve, reject) => {
        const link = document.createElement("link");

        link.rel = "stylesheet";
        link.href = STYLE_URL;
        link.dataset.josjisSharedLayout = "true";

        link.onload = resolve;

        link.onerror = () => {
            reject(new Error("Unable to load shared layout stylesheet."));
        };

        document.head.appendChild(link);
    });
}


// DROPDOWN STYLES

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


// GENERATE NAVIGATION HTML

function generateNavigationHTML(items, websiteUrl) {
    return items.map((item, index) => {
        if (item.path) {
            const url = createPageURL(item.path, websiteUrl);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page="${escapeHTML(item.path)}"
                >
                    ${escapeHTML(item.label)}
                </a>
            `;
        }

        const submenuId = `josjis-submenu-${index}`;

        const submenuHTML = item.children.map(child => {
            const url = createPageURL(child.path, websiteUrl);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page="${escapeHTML(child.path)}"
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


// GENERATE HEADER HTML

function generateHeaderHTML(config) {
    const homeURL = createPageURL(
        "/",
        config.websiteUrl
    );

    return `
        <header class="site-header">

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
                    NAVIGATION,
                    config.websiteUrl
                )}
            </nav>

        </header>
    `;
}


// INITIALIZE ACTIVE PAGE

function initializeActiveNavigation(header) {
    const currentPath = normalizePath(
        window.location.pathname
    );

    const navLinks = header.querySelectorAll(
        ".main-nav a"
    );

    navLinks.forEach(link => {
        const targetPath = normalizePath(
            link.dataset.page
        );

        if (targetPath === currentPath) {
            link.classList.add("active");

            link.setAttribute(
                "aria-current",
                "page"
            );

            const dropdown = link.closest(
                ".nav-dropdown"
            );

            if (dropdown) {
                dropdown.classList.add("has-active");
            }
        }
    });
}


// INITIALIZE HEADER INTERACTIONS

function initializeHeaderInteractions(header) {
    const menuToggle = header.querySelector(
        ".menu-toggle"
    );

    const mainNav = header.querySelector(
        ".main-nav"
    );

    const dropdowns = header.querySelectorAll(
        ".nav-dropdown"
    );

    const navLinks = header.querySelectorAll(
        ".main-nav a"
    );

    if (!menuToggle || !mainNav) {
        return;
    }

    function closeAllDropdowns() {
        dropdowns.forEach(dropdown => {
            dropdown.classList.remove("open");

            const button = dropdown.querySelector(
                ".dropdown-toggle"
            );

            if (button) {
                button.setAttribute(
                    "aria-expanded",
                    "false"
                );
            }
        });
    }

    function closeMainMenu() {
        mainNav.classList.remove("open");

        menuToggle.classList.remove("active");

        menuToggle.setAttribute(
            "aria-expanded",
            "false"
        );

        closeAllDropdowns();
    }


    // MOBILE MAIN MENU

    menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");

        menuToggle.classList.toggle(
            "active",
            isOpen
        );

        menuToggle.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

        if (!isOpen) {
            closeAllDropdowns();
        }
    });


    // DROPDOWN MENUS

    dropdowns.forEach(dropdown => {
        const button = dropdown.querySelector(
            ".dropdown-toggle"
        );

        if (!button) {
            return;
        }

        button.addEventListener("click", () => {
            const isCurrentlyOpen = dropdown.classList.contains("open");

            closeAllDropdowns();

            if (!isCurrentlyOpen) {
                dropdown.classList.add("open");

                button.setAttribute(
                    "aria-expanded",
                    "true"
                );
            }
        });
    });


    // CLOSE MENUS AFTER NAVIGATION

    navLinks.forEach(link => {
        link.addEventListener("click", closeMainMenu);
    });


    // CLOSE DROPDOWNS WHEN CLICKING OUTSIDE

    document.addEventListener("click", event => {
        if (!header.contains(event.target)) {
            closeAllDropdowns();
        }
    });


    // CLOSE MENUS WITH ESCAPE KEY

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMainMenu();
        }
    });
}


// RENDER SHARED HEADER

export async function renderHeader(target = "body") {
    const existingHeader = document.getElementById(
        HEADER_ID
    );

    if (existingHeader) {
        return existingHeader.querySelector(".site-header");
    }

    const container = typeof target === "string"
        ? document.querySelector(target)
        : target;

    if (!container) {
        throw new Error("Header target element was not found.");
    }

    const config = await loadHeaderConfig();

    await loadSharedStyles();

    loadDropdownStyles();

    const wrapper = document.createElement("div");

    wrapper.id = HEADER_ID;

    wrapper.innerHTML = generateHeaderHTML(config);

    if (container === document.body) {
        container.insertBefore(
            wrapper,
            container.firstChild
        );
    } else {
        container.appendChild(wrapper);
    }

    const header = wrapper.querySelector(
        ".site-header"
    );

    initializeActiveNavigation(wrapper);
    initializeHeaderInteractions(wrapper);

    return header;
}


// AUTOMATIC INITIALIZATION

async function initializeAutomaticHeader() {
    if (window[HEADER_INIT_KEY]) {
        return;
    }

    window[HEADER_INIT_KEY] = true;

    try {
        const target = document.querySelector(
            "[data-josjis-header]"
        );

        await renderHeader(target || "body");

    } catch (error) {
        window[HEADER_INIT_KEY] = false;

        console.error(
            "JosJis shared header initialization failed:",
            error
        );
    }
}


// START HEADER

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAutomaticHeader,
        { once: true }
    );
} else {
    initializeAutomaticHeader();
}


// DEFAULT EXPORT

export default renderHeader;
