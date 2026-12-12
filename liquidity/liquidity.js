
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: LIQUIDITY CENTER
 * FILE: liquidity/liquidity.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Loads and displays read-only Uniswap V4 liquidity data.
 *
 * RESPONSIBILITIES:
 * - Load centralized application configuration.
 * - Load Core RPC Manager and Contract Registry.
 * - Verify the configured Pool ID.
 * - Read pool data through the Reserve Lens contract.
 * - Display liquidity statistics and reserve diagnostics.
 * - Handle initialization and RPC errors visibly.
 * - Refresh pool data using the configured interval.
 *
 * SECURITY:
 * - Read-only blockchain access.
 * - No wallet connection required.
 * - No transaction signing or execution.
 * ============================================================
 */

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

/**
 * Initialize the page after the document is ready.
 */
function runWhenReady(callback) {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", callback, {
            once: true
        });
    } else {
        callback();
    }
}

/**
 * Safely convert an error into readable text.
 */
function getErrorMessage(error) {
    if (error instanceof Error) {
        return error.message;
    }

    return String(error || "Unknown initialization error.");
}

/**
 * Display an initialization error without hiding the cause.
 */
function displayInitializationError(error) {
    const message = getErrorMessage(error);

    const poolIdElement = document.getElementById("poolId");
    const lastUpdatedElement = document.getElementById("lastUpdated");
    const auditElement = document.getElementById("josjisAuditContent");

    if (poolIdElement) {
        poolIdElement.textContent = "Initialization failed";
    }

    if (lastUpdatedElement) {
        lastUpdatedElement.textContent = `Initialization error: ${message}`;
    }

    if (auditElement) {
        auditElement.textContent =
            "LIQUIDITY INITIALIZATION ERROR\n\n" + message;
    }

    console.error("[JosJis Liquidity] Initialization failed:", error);
}

/**
 * Initialize the Liquidity Center.
 */
async function initializeLiquidity() {
    let refreshTimer = null;

    try {
        // ----------------------------------------------------
        // 1. Load centralized application configuration
        // ----------------------------------------------------

        await configReady;

        const APP_CONFIG = getConfig();

        if (!APP_CONFIG) {
            throw new Error("Application configuration is unavailable.");
        }

        if (!APP_CONFIG.dependencies?.ethers?.source) {
            throw new Error("Ethers.js source is missing from application configuration.");
        }

        // ----------------------------------------------------
        // 2. Load Core modules dynamically
        // ----------------------------------------------------

        const [
            rpcModule,
            registryModule,
            ethersModule
        ] = await Promise.all([
            import("../assets/js/core/rpc-manager.js"),
            import("../assets/js/core/contract-registry.js"),
            import(APP_CONFIG.dependencies.ethers.source)
        ]);

        const {
            rpcRequest
        } = rpcModule;

        const {
            LIQUIDITY,
            CONTRACTS,
            ABIS
        } = registryModule;

        const {
            Contract,
            AbiCoder,
            keccak256,
            formatUnits
        } = ethersModule;

        if (typeof rpcRequest !== "function") {
            throw new Error("Core RPC Manager is unavailable.");
        }

        if (!LIQUIDITY?.POOL_KEY || !LIQUIDITY?.EXPECTED_POOL_ID) {
            throw new Error("Liquidity configuration is incomplete.");
        }

        if (!LIQUIDITY.RESERVES_LENS || !LIQUIDITY.POOL_MANAGER) {
            throw new Error("Reserve Lens configuration is incomplete.");
        }

        if (!ABIS?.UNISWAP_V4_RESERVES_LENS) {
            throw new Error("Reserve Lens ABI is unavailable.");
        }

        if (!CONTRACTS?.JJS?.decimals || !CONTRACTS?.USDT0?.decimals) {
            throw new Error("Token decimal configuration is invalid.");
        }

        // ----------------------------------------------------
        // 3. Locate page elements
        // ----------------------------------------------------

        const elements = {
            year: document.getElementById("year"),
            copyPoolId: document.getElementById("copyPoolId"),
            poolId: document.getElementById("poolId"),
            totalLiquidity: document.getElementById("totalLiquidity"),
            volume24h: document.getElementById("volume24h"),
            jjsReserve: document.getElementById("jjsReserve"),
            usdtReserve: document.getElementById("usdtReserve"),
            lastUpdated: document.getElementById("lastUpdated")
        };

        if (!elements.poolId) {
            throw new Error('Required HTML element "#poolId" was not found.');
        }

        if (!elements.lastUpdated) {
            throw new Error('Required HTML element "#lastUpdated" was not found.');
        }

        // ----------------------------------------------------
        // 4. Initialize page information
        // ----------------------------------------------------

        if (elements.year) {
            elements.year.textContent = new Date().getFullYear();
        }

        const expectedPoolId = LIQUIDITY.EXPECTED_POOL_ID;

        elements.poolId.textContent = expectedPoolId;

        elements.lastUpdated.textContent =
            "Connecting to Polygon blockchain...";

        const jjsDecimals = Number(CONTRACTS.JJS.decimals);
        const usdtDecimals = Number(CONTRACTS.USDT0.decimals);

        // ----------------------------------------------------
        // 5. Create reserve audit panel
        // ----------------------------------------------------

        let auditSection = document.getElementById("josjisReserveAudit");
        let auditContent = document.getElementById("josjisAuditContent");

        if (!auditSection) {
            auditSection = document.createElement("section");
            auditSection.id = "josjisReserveAudit";

            auditSection.innerHTML = `
                <div class="audit-header">
                    <h3>JOSJIS RESERVE AUDIT</h3>
                    <p>
                        Detailed on-chain reserve diagnostics.
                        Values are read-only.
                    </p>
                </div>
                <pre id="josjisAuditContent">Waiting for blockchain data...</pre>
            `;

            const parent =
                elements.lastUpdated.closest("section") ||
                elements.lastUpdated.parentElement ||
                document.body;

            parent.appendChild(auditSection);

            auditContent = auditSection.querySelector("#josjisAuditContent");
        }

        if (!auditContent) {
            auditContent = document.getElementById("josjisAuditContent");
        }

        /**
         * Display structured reserve audit information.
         */
        function displayReserveAudit(data) {
            if (!auditContent) return;

            auditContent.textContent = Object.entries(data)
                .map(([key, value]) => {
                    return `${key}: ${String(value)}`;
                })
                .join("\n");
        }

        // ----------------------------------------------------
        // 6. Clipboard functionality
        // ----------------------------------------------------

        async function copyText(text) {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                return true;
            }

            const textArea = document.createElement("textarea");

            textArea.value = text;
            textArea.style.position = "fixed";
            textArea.style.opacity = "0";

            document.body.appendChild(textArea);

            textArea.select();

            const successful = document.execCommand("copy");

            textArea.remove();

            if (!successful) {
                throw new Error("Clipboard copy operation failed.");
            }

            return true;
        }

        if (elements.copyPoolId) {
            elements.copyPoolId.addEventListener("click", async () => {
                try {
                    await copyText(expectedPoolId);

                    const originalText =
                        elements.copyPoolId.textContent;

                    elements.copyPoolId.textContent = "Copied!";

                    setTimeout(() => {
                        elements.copyPoolId.textContent = originalText;
                    }, 1500);

                } catch (error) {
                    console.error(
                        "[JosJis Liquidity] Clipboard error:",
                        error
                    );

                    elements.lastUpdated.textContent =
                        `Copy failed: ${getErrorMessage(error)}`;
                }
            });
        }

        // ----------------------------------------------------
        // 7. Number formatting helpers
        // ----------------------------------------------------

        function formatNumber(value, maximumFractionDigits = 2) {
            const number = Number(value);

            if (!Number.isFinite(number)) {
                return "—";
            }

            return new Intl.NumberFormat("en-US", {
                minimumFractionDigits: 0,
                maximumFractionDigits
            }).format(number);
        }

        function formatTokenAmount(value, decimals, maximumFractionDigits = 4) {
            try {
                const formatted = formatUnits(value, decimals);
                return formatNumber(formatted, maximumFractionDigits);
            } catch (error) {
                console.error(
                    "[JosJis Liquidity] Token formatting error:",
                    error
                );

                return "—";
            }
        }

        function formatUSD(value) {
            const number = Number(value);

            if (!Number.isFinite(number)) {
                return "—";
            }

            return "$" + formatNumber(number, 2);
        }

        // ----------------------------------------------------
        // 8. Verify Pool ID
        // ----------------------------------------------------

        function verifyPoolId() {
            const poolKey = LIQUIDITY.POOL_KEY;

            const encoded = AbiCoder.defaultAbiCoder().encode(
                [
                    "address",
                    "address",
                    "uint24",
                    "int24",
                    "address"
                ],
                [
                    poolKey.currency0,
                    poolKey.currency1,
                    poolKey.fee,
                    poolKey.tickSpacing,
                    poolKey.hooks
                ]
            );

            const calculatedPoolId = keccak256(encoded);

            return {
                calculatedPoolId,
                expectedPoolId,
                isValid:
                    calculatedPoolId.toLowerCase() ===
                    expectedPoolId.toLowerCase()
            };
        }

        const poolVerification = verifyPoolId();

        if (!poolVerification.isValid) {
            throw new Error(
                "Pool ID verification failed. Check the centralized Pool Key configuration."
            );
        }

        elements.poolId.textContent = expectedPoolId;

        // ----------------------------------------------------
        // 9. Fetch on-chain pool data
        // ----------------------------------------------------

        async function fetchPoolData() {
            try {
                elements.lastUpdated.textContent =
                    "Fetching on-chain reserve data...";

                const poolData = await rpcRequest(async (provider) => {
                    const network = await provider.getNetwork();

                    if (
                        Number(network.chainId) !==
                        Number(LIQUIDITY.NETWORK_CHAIN_ID)
                    ) {
                        throw new Error(
                            "Wrong network. Polygon Mainnet is required."
                        );
                    }

                    const lens = new Contract(
                        LIQUIDITY.RESERVES_LENS,
                        ABIS.UNISWAP_V4_RESERVES_LENS,
                        provider
                    );

                    return await lens[
                        "getPoolTVL(address,(address,address,uint24,int24,address))"
                    ](
                        LIQUIDITY.POOL_MANAGER,
                        LIQUIDITY.POOL_KEY
                    );
                });

                // ------------------------------------------------
                // 10. Validate Reserve Lens response
                // ------------------------------------------------

                const requiredFields = [
                    "coreAmount0",
                    "coreAmount1",
                    "hookReserves0",
                    "hookReserves1",
                    "hookEffective0",
                    "hookEffective1",
                    "sqrtPriceX96",
                    "tick",
                    "activeLiquidity",
                    "blockNumber",
                    "statsProvider",
                    "hookPermissions",
                    "hasCustomAccounting",
                    "statsStatus"
                ];

                for (const field of requiredFields) {
                    if (poolData[field] === undefined) {
                        throw new Error(
                            `Reserve Lens response is missing field: ${field}`
                        );
                    }
                }

                // ------------------------------------------------
                // 11. Calculate reserves
                // ------------------------------------------------

                const coreAmount0 = BigInt(poolData.coreAmount0);
                const coreAmount1 = BigInt(poolData.coreAmount1);

                const hookReserves0 = BigInt(poolData.hookReserves0);
                const hookReserves1 = BigInt(poolData.hookReserves1);

                const hookEffective0 = BigInt(poolData.hookEffective0);
                const hookEffective1 = BigInt(poolData.hookEffective1);

                const jjsRaw = coreAmount0 + hookEffective0;
                const usdtRaw = coreAmount1 + hookEffective1;

                const jjsAmount = Number(
                    formatUnits(jjsRaw, jjsDecimals)
                );

                const usdtAmount = Number(
                    formatUnits(usdtRaw, usdtDecimals)
                );

                // ------------------------------------------------
                // 12. Calculate token price
                // ------------------------------------------------

                const sqrtPriceX96 = BigInt(poolData.sqrtPriceX96);

                const sqrtRatio =
                    Number(sqrtPriceX96) /
                    Number(2n ** 96n);

                const priceRaw = sqrtRatio * sqrtRatio;

                const jjsPriceUSDT =
                    priceRaw * Math.pow(10, jjsDecimals - usdtDecimals);

                const totalLiquidityUSD =
                    (jjsAmount * jjsPriceUSDT) + usdtAmount;

                // ------------------------------------------------
                // 13. Update dashboard
                // ------------------------------------------------

                if (elements.totalLiquidity) {
                    elements.totalLiquidity.textContent =
                        formatUSD(totalLiquidityUSD);
                }

                if (elements.jjsReserve) {
                    elements.jjsReserve.textContent =
                        formatTokenAmount(
                            jjsRaw,
                            jjsDecimals
                        );
                }

                if (elements.usdtReserve) {
                    elements.usdtReserve.textContent =
                        formatTokenAmount(
                            usdtRaw,
                            usdtDecimals
                        );
                }

                if (elements.volume24h) {
                    elements.volume24h.textContent = "—";
                }

                // ------------------------------------------------
                // 14. Update reserve audit
                // ------------------------------------------------

                const auditData = {
                    verifiedPoolId: expectedPoolId,
                    calculatedPoolId:
                        poolVerification.calculatedPoolId,

                    blockNumber: poolData.blockNumber,

                    coreAmount0_JJS:
                        formatTokenAmount(
                            coreAmount0,
                            jjsDecimals
                        ),

                    coreAmount1_USDT0:
                        formatTokenAmount(
                            coreAmount1,
                            usdtDecimals
                        ),

                    hookReserves0_JJS:
                        formatTokenAmount(
                            hookReserves0,
                            jjsDecimals
                        ),

                    hookReserves1_USDT0:
                        formatTokenAmount(
                            hookReserves1,
                            usdtDecimals
                        ),

                    hookEffective0_JJS:
                        formatTokenAmount(
                            hookEffective0,
                            jjsDecimals
                        ),

                    hookEffective1_USDT0:
                        formatTokenAmount(
                            hookEffective1,
                            usdtDecimals
                        ),

                    hasCustomAccounting:
                        poolData.hasCustomAccounting,

                    hookPermissions:
                        poolData.hookPermissions,

                    statsProvider:
                        poolData.statsProvider,

                    statsStatus:
                        poolData.statsStatus,

                    sqrtPriceX96:
                        String(sqrtPriceX96),

                    tick:
                        String(poolData.tick),

                    activeLiquidity:
                        String(poolData.activeLiquidity),

                    jjsReserve:
                        formatTokenAmount(
                            jjsRaw,
                            jjsDecimals
                        ),

                    usdtReserve:
                        formatTokenAmount(
                            usdtRaw,
                            usdtDecimals
                        ),

                    jjsPriceUSDT:
                        formatNumber(jjsPriceUSDT, 12),

                    totalLiquidityUSD:
                        formatUSD(totalLiquidityUSD),

                    network: "Polygon Mainnet",
                    readOnly: true
                };

                displayReserveAudit(auditData);

                // ------------------------------------------------
                // 15. Update status
                // ------------------------------------------------

                const updatedAt = new Date().toLocaleString("en-US");

                elements.lastUpdated.textContent =
                    `Last updated: ${updatedAt} | Block: ${poolData.blockNumber}`;

                console.info(
                    "[JosJis Liquidity] Pool data updated.",
                    auditData
                );

            } catch (error) {
                console.error(
                    "[JosJis Liquidity] Pool data request failed:",
                    error
                );

                const message = getErrorMessage(error);

                elements.lastUpdated.textContent =
                    `Unable to fetch pool data: ${message}`;

                displayReserveAudit({
                    status: "AUDIT ERROR",
                    error: message,
                    expectedPoolId,
                    network: "Polygon Mainnet",
                    readOnly: true
                });
            }
        }

        // ----------------------------------------------------
        // 16. Initial data request and automatic refresh
        // ----------------------------------------------------

        await fetchPoolData();

        const refreshInterval = Number(
            LIQUIDITY.REFRESH_INTERVAL
        );

        if (
            Number.isFinite(refreshInterval) &&
            refreshInterval > 0
        ) {
            refreshTimer = setInterval(
                fetchPoolData,
                refreshInterval
            );
        } else {
            throw new Error(
                "Invalid Liquidity Center refresh interval."
            );
        }

        console.info(
            "[JosJis Liquidity] Initialization completed."
        );

    } catch (error) {
        if (refreshTimer) {
            clearInterval(refreshTimer);
        }

        displayInitializationError(error);
    }
}

// ------------------------------------------------------------
// Start application
// ------------------------------------------------------------

runWhenReady(() => {
    initializeLiquidity().catch(displayInitializationError);
});
