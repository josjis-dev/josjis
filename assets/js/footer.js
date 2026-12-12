/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: SHARED FOOTER
 * FILE: assets/js/footer.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides the shared footer component across the JosJis website.
 *
 * RESPONSIBILITIES:
 * 1. Display centralized JosJis brand information.
 * 2. Provide navigation links to website pages.
 * 3. Display official community links.
 * 4. Display the official JJS token contract address.
 * 5. Insert the footer into the document.
 *
 * ARCHITECTURE:
 * - Uses the centralized application configuration.
 * - Uses the JosJis Core Contract Registry.
 * - Retrieves website and social links from config-loader.js.
 * - Retrieves the JJS contract address from CONTRACTS.
 * - Keeps footer content in one reusable component.
 *
 * IMPORTANT:
 * - Do not hardcode contract addresses or external URLs.
 * - Manage public information through app-config.json.
 * - Keep external links secure with noopener and noreferrer.
 *
 * DEPENDENCIES:
 * - config/config-loader.js
 * - assets/js/core/contract-registry.js
 *
 * ============================================================
 */

import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

import {
    CONTRACTS,
    NETWORK
} from "./core/contract-registry.js";

// ============================================================
// 1. INITIALIZE FOOTER
// ============================================================

/**
 * Loads centralized application, contract, and network
 * information and inserts the shared footer.
 */
async function initializeFooter() {
    try {
        // Wait until the centralized configuration is ready.
        await configReady;

        const config = getConfig();

        // Retrieve application information.
        const appName = config.app?.name;
        const tagline = config.app?.tagline;
        const websiteUrl = config.app?.websiteUrl;

        // Retrieve official social media links.
        const socialLinks = config.social;

        // Retrieve the official JJS token contract address.
        const jjsContractAddress = CONTRACTS.JJS?.address;

        // Retrieve the blockchain explorer information.
        const explorerUrl = NETWORK.EXPLORER;
        const networkName = NETWORK.NAME;

        // Validate required configuration.
        if (
            !appName ||
            !tagline ||
            !websiteUrl
        ) {
            throw new Error(
                "Application information is incomplete."
            );
        }

        if (
            !socialLinks?.x ||
            !socialLinks?.telegram ||
            !socialLinks?.tiktok
        ) {
            throw new Error(
                "Official social media links are incomplete."
            );
        }

        if (!jjsContractAddress) {
            throw new Error(
                "JJS token contract address is missing."
            );
        }

        if (!explorerUrl || !networkName) {
            throw new Error(
                "Blockchain network configuration is incomplete."
            );
        }

        // Normalize the website base URL.
        const siteUrl = websiteUrl.endsWith("/")
            ? websiteUrl
            : `${websiteUrl}/`;

        // Generate website navigation URLs.
        const pageUrl = (path = "") => {
            return new URL(path, siteUrl).href;
        };

        // Build the shared footer HTML.
        const footerHTML = `
            <footer class="site-footer">

                <div class="footer-content">

                    <!-- BRAND -->
                    <div class="footer-brand">
                        <h3>${escapeHTML(appName)}</h3>

                        <p>
                            ${escapeHTML(tagline)}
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

                        <a href="${pageUrl()}">Home</a>
                        <a href="${pageUrl("about.html")}">About</a>
                        <a href="${pageUrl("buy-jjs.html")}">How to Buy</a>
                        <a href="${pageUrl("tokenomics.html")}">Tokenomics</a>
                        <a href="${pageUrl("utility.html")}">Utility</a>
                        <a href="${pageUrl("roadmap.html")}">Roadmap</a>
                    </div>

                    <!-- ECOSYSTEM -->
                    <div class="footer-links">
                        <h4>Ecosystem</h4>

                        <a href="${pageUrl("ecosystem.html")}">
                            Ecosystem Overview
                        </a>

                        <a href="${pageUrl("liquidity/")}">
                            Liquidity Center
                        </a>

                        <a href="${pageUrl("dashboard.html")}">
                            Dashboard
                        </a>

                        <a href="${pageUrl("member.html")}">
                            Member Area
                        </a>

                        <a href="${pageUrl("crypto-donations.html")}">
                            Crypto Donations
                        </a>
                    </div>

                    <!-- COMMUNITY -->
                    <div class="footer-social">
                        <h4>Community</h4>

                        <a
                            href="${escapeHTML(socialLinks.x)}"
                            target="_blank"
                            rel="noopener noreferrer">
                            X (Twitter)
                        </a>

                        <a
                            href="${escapeHTML(socialLinks.telegram)}"
                            target="_blank"
                            rel="noopener noreferrer">
                            Telegram
                        </a>

                        <a
                            href="${escapeHTML(socialLinks.tiktok)}"
                            target="_blank"
                            rel="noopener noreferrer">
                            TikTok
                        </a>

                        <a href="${pageUrl("contact.html")}">
                            Contact
                        </a>
                    </div>

                </div>

                <!-- OFFICIAL CONTRACT -->
                <div class="footer-contract">
                    <h4>Official JJS Contract</h4>

                    <p>
                        Network: ${escapeHTML(networkName)}
                    </p>

                    <div class="contract-address">
                        <a
                            href="${escapeHTML(
                                `${explorerUrl}/token/${jjsContractAddress}`
                            )}"
                            target="_blank"
                            rel="noopener noreferrer">
                            ${escapeHTML(jjsContractAddress)}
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
                        &copy; ${new Date().getFullYear()}
                        ${escapeHTML(appName)}.
                        All rights reserved.
                    </p>

                    <p>
                        Built for the community.
                    </p>
                </div>

            </footer>
        `;

        // Insert the footer into the document.
        document.body.insertAdjacentHTML(
            "beforeend",
            footerHTML
        );

    } catch (error) {
        console.error(
            "[JosJis Footer] Initialization failed:",
            error
        );
    }
}

// ============================================================
// 2. HTML ESCAPE HELPER
// ============================================================

/**
 * Escape special HTML characters before rendering dynamic values.
 *
 * @param {*} value - Value to escape.
 * @returns {string} Escaped HTML string.
 */
function escapeHTML(value) {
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
// 3. DOCUMENT INITIALIZATION
// ============================================================

/**
 * Initializes the footer after the document is ready.
 */
if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeFooter,
        { once: true }
    );
} else {
    initializeFooter();
}
