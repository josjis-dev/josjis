
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: SHARED FOOTER
 * FILE: assets/js/components/footer.js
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
 * - Uses the centralized application configuration.
 * - Retrieves the JJS contract address from app-config.js.
 * - Keeps footer content in one reusable component.
 *
 * IMPORTANT:
 * - Do not hardcode contract addresses in this file.
 * - Update official contract information through app-config.js.
 * - Keep external links secure with noopener and noreferrer.
 */

// ============================================================
// 1. INITIALIZE FOOTER
// ============================================================

/**
 * Loads the centralized configuration and inserts the footer.
 *
 * Dynamic import allows this file to work without requiring
 * the script tag to use type="module".
 */
async function initializeFooter() {

    try {

        // Load the centralized contract configuration.
        const { CONTRACT_ADDRESSES } = await import(
            "../config/app-config.js"
        );

        // Retrieve the official JJS token contract address.
        const jjsContractAddress = CONTRACT_ADDRESSES.JJS_TOKEN;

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
                        Network: Polygon
                    </p>

                    <div class="contract-address">

                        <a
                            href="https://polygonscan.com/token/${jjsContractAddress}"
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


        // ====================================================
        // 2. INSERT FOOTER
        // ====================================================

        document.body.insertAdjacentHTML(
            "beforeend",
            footerHTML
        );

    } catch (error) {

        // Report configuration or footer initialization errors.
        console.error(
            "[JosJis Footer] Initialization failed:",
            error
        );

    }

}


// ============================================================
// 3. DOCUMENT INITIALIZATION
// ============================================================

/**
 * Initialize the footer after the document is ready.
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
