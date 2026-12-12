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
 * 1. Display JosJis brand information.
 * 2. Provide navigation links to website pages.
 * 3. Display official community links.
 * 4. Display the official JJS token contract address.
 * 5. Insert the footer into the document.
 *
 * ARCHITECTURE:
 * - Uses the JosJis Core Contract Registry.
 * - Retrieves the JJS contract address from CONTRACTS.
 * - Retrieves the blockchain explorer URL from NETWORK.
 * - Keeps footer content in one reusable component.
 *
 * IMPORTANT:
 * - Do not hardcode contract addresses in this file.
 * - Update official contract information through the
 *   centralized application configuration.
 * - Keep external links secure with noopener and noreferrer.
 *
 * DEPENDENCIES:
 * - assets/js/core/contract-registry.js
 *
 * ============================================================
 */

import {
    CONTRACTS,
    NETWORK
} from "./core/contract-registry.js";

// ============================================================
// 1. INITIALIZE FOOTER
// ============================================================

/**
 * Loads centralized contract and network information
 * and inserts the shared footer into the document.
 */
async function initializeFooter() {
    try {
        // Retrieve the official JJS token contract address.
        const jjsContractAddress = CONTRACTS.JJS?.address;

        // Retrieve the blockchain explorer base URL.
        const explorerUrl = NETWORK.EXPLORER;

        if (!jjsContractAddress) {
            throw new Error(
                "JJS token contract address is missing."
            );
        }

        if (!explorerUrl) {
            throw new Error(
                "Blockchain explorer URL is missing."
            );
        }

        // Build the shared footer HTML.
        const footerHTML = `
            <footer class="site-footer">

                <div class="footer-content">

                    <!-- BRAND -->
                    <div class="footer-brand">
                        <h3>JosJis</h3>

                        <p>
                            One token. One community.
                            Many possibilities.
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

                        <a href="/josjis/">Home</a>
                        <a href="/josjis/about.html">About</a>
                        <a href="/josjis/buy-jjs.html">How to Buy</a>
                        <a href="/josjis/tokenomics.html">Tokenomics</a>
                        <a href="/josjis/utility.html">Utility</a>
                        <a href="/josjis/roadmap.html">Roadmap</a>
                    </div>

                    <!-- ECOSYSTEM -->
                    <div class="footer-links">
                        <h4>Ecosystem</h4>

                        <a href="/josjis/ecosystem.html">
                            Ecosystem Overview
                        </a>

                        <a href="/josjis/liquidity/">
                            Liquidity Center
                        </a>

                        <a href="/josjis/dashboard.html">
                            Dashboard
                        </a>

                        <a href="/josjis/member.html">
                            Member Area
                        </a>

                        <a href="/josjis/crypto-donations.html">
                            Crypto Donations
                        </a>
                    </div>

                    <!-- COMMUNITY -->
                    <div class="footer-social">
                        <h4>Community</h4>

                        <a
                            href="https://x.com/JosJisToken"
                            target="_blank"
                            rel="noopener noreferrer">
                            X (Twitter)
                        </a>

                        <a
                            href="https://t.me/josjis_token"
                            target="_blank"
                            rel="noopener noreferrer">
                            Telegram
                        </a>

                        <a
                            href="https://www.tiktok.com/@josjistoken"
                            target="_blank"
                            rel="noopener noreferrer">
                            TikTok
                        </a>

                        <a href="/josjis/contact.html">
                            Contact
                        </a>
                    </div>

                </div>

                <!-- OFFICIAL CONTRACT -->
                <div class="footer-contract">
                    <h4>Official JJS Contract</h4>

                    <p>
                        Network: ${NETWORK.NAME}
                    </p>

                    <div class="contract-address">
                        <a
                            href="${explorerUrl}/token/${jjsContractAddress}"
                            target="_blank"
                            rel="noopener noreferrer">
                            ${jjsContractAddress}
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
                        &copy; ${new Date().getFullYear()} JosJis.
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
// 2. DOCUMENT INITIALIZATION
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
