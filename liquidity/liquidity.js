
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: LIQUIDITY CENTER
 * FILE: liquidity.js
 * NETWORK: Polygon Mainnet
 * PROTOCOL: Uniswap V4
 * ============================================================
 *
 * PURPOSE:
 * Displays JosJis liquidity pool information and reserve data.
 *
 * RESPONSIBILITIES:
 * - Load centralized liquidity configuration.
 * - Synchronize the expected Pool ID with the HTML.
 * - Verify the expected Uniswap V4 Pool ID.
 * - Retrieve on-chain pool reserve information.
 * - Calculate approximate JJS price and total liquidity.
 * - Display reserve audit diagnostics.
 * - Support Pool ID and Reserve Audit copying.
 * - Refresh pool information automatically.
 *
 * ARCHITECTURE:
 * - Central Configuration Loader manages dependencies.
 * - RPC Manager handles blockchain read requests.
 * - Contract Registry provides contract configuration and ABIs.
 *
 * SECURITY:
 * All blockchain operations in this module are read-only.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION AND IMPORTS
// ============================================================

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

import {
    rpcRequest
} from "../assets/js/core/rpc-manager.js";

import {
    LIQUIDITY,
    CONTRACTS,
    ABIS
} from "../assets/js/core/contract-registry.js";

// Wait until the central configuration is loaded.
await configReady;

// Retrieve the application configuration.
const APP_CONFIG = getConfig();

// Validate the centralized Ethers dependency.
if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency is missing from the central configuration."
    );
}

// Load Ethers from the centralized dependency source.
const {
    Contract,
    formatUnits,
    AbiCoder,
    keccak256
} = await import(APP_CONFIG.dependencies.ethers.source);


// ============================================================
// 2. INITIALIZATION
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {

    // ========================================================
    // 3. HTML ELEMENTS
    // ========================================================

    const ELEMENTS = {

        year: document.getElementById("year"),

        copyButton:
            document.getElementById("copyPoolId"),

        poolId:
            document.getElementById("poolId"),

        totalLiquidity:
            document.getElementById("totalLiquidity"),

        volume24h:
            document.getElementById("volume24h"),

        jjsReserve:
            document.getElementById("jjsReserve"),

        usdtReserve:
            document.getElementById("usdtReserve"),

        lastUpdated:
            document.getElementById("lastUpdated")

    };


    // ========================================================
    // 4. CENTRALIZED POOL ID
    // ========================================================

    const EXPECTED_POOL_ID =
        LIQUIDITY.EXPECTED_POOL_ID;

    if (
        typeof EXPECTED_POOL_ID !== "string" ||
        !/^0x[0-9a-fA-F]{64}$/.test(EXPECTED_POOL_ID)
    ) {
        throw new Error(
            "Invalid Pool ID in the central configuration."
        );
    }

    // Synchronize the HTML Pool ID with Contract Registry.
    if (ELEMENTS.poolId) {

        ELEMENTS.poolId.textContent =
            EXPECTED_POOL_ID;

    }


    // ========================================================
    // 5. TOKEN PRECISION
    // ========================================================

    const JJS_DECIMALS = CONTRACTS.JJS.decimals;

    const USDT_DECIMALS = CONTRACTS.USDT0.decimals;

    const Q96 = 2n ** 96n;

    let isLoading = false;


    // ========================================================
    // 6. FOOTER YEAR
    // ========================================================

    if (ELEMENTS.year) {

        ELEMENTS.year.textContent =
            new Date().getFullYear();

    }


    // ========================================================
    // 7. CREATE RESERVE AUDIT PANEL
    // ========================================================

    const auditPanel = document.createElement("section");

    auditPanel.id = "josjisReserveAudit";

    auditPanel.style.cssText = `
        margin: 24px 0;
        padding: 18px;
        background: #111827;
        color: #e5e7eb;
        border: 1px solid #374151;
        border-radius: 12px;
        width: 100%;
        box-sizing: border-box;
        overflow: hidden;
    `;


    // ========================================================
    // 8. CREATE AUDIT HEADER
    // ========================================================

    const auditHeader = document.createElement("div");

    auditHeader.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 8px;
    `;


    const auditTitle = document.createElement("h3");

    auditTitle.textContent = "JOSJIS RESERVE AUDIT";

    auditTitle.style.cssText = `
        margin: 0;
        font-size: 17px;
        color: #facc15;
    `;


    // ========================================================
    // 9. CREATE AUDIT COPY BUTTON
    // ========================================================

    const copyAuditButton = document.createElement("button");

    copyAuditButton.type = "button";

    copyAuditButton.textContent = "Copy Audit";

    copyAuditButton.style.cssText = `
        padding: 8px 14px;
        border: 1px solid #4b5563;
        border-radius: 7px;
        background: #1f2937;
        color: #f9fafb;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
    `;


    auditHeader.appendChild(auditTitle);

    auditHeader.appendChild(copyAuditButton);


    // ========================================================
    // 10. AUDIT DESCRIPTION
    // ========================================================

    const auditDescription = document.createElement("p");

    auditDescription.textContent =
        "Detailed on-chain reserve diagnostics. Values are read-only.";

    auditDescription.style.cssText = `
        margin: 0 0 14px;
        font-size: 12px;
        color: #9ca3af;
    `;


    // ========================================================
    // 11. AUDIT CONTENT
    // ========================================================

    const auditContent = document.createElement("pre");

    auditContent.id = "josjisAuditContent";

    auditContent.textContent =
        "Waiting for blockchain data...";

    auditContent.style.cssText = `
        margin: 0;
        padding: 14px;
        background: #030712;
        border-radius: 8px;
        color: #d1d5db;
        font-size: 12px;
        line-height: 1.7;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        word-break: break-word;
        font-family: monospace;
        overflow-x: auto;
    `;


    auditPanel.appendChild(auditHeader);

    auditPanel.appendChild(auditDescription);

    auditPanel.appendChild(auditContent);


    if (ELEMENTS.lastUpdated?.parentElement) {

        ELEMENTS.lastUpdated.parentElement.insertAdjacentElement(
            "afterend",
            auditPanel
        );

    } else {

        document.body.appendChild(auditPanel);

    }


    // ========================================================
    // 12. CLIPBOARD HELPER
    // ========================================================

    async function copyText(text) {

        if (!text) {

            throw new Error("Nothing to copy.");

        }


        if (navigator.clipboard?.writeText) {

            try {

                await navigator.clipboard.writeText(text);

                return true;

            } catch (error) {

                console.warn(
                    "Clipboard API failed. Trying fallback.",
                    error
                );

            }

        }


        const textarea = document.createElement("textarea");

        textarea.value = text;

        textarea.setAttribute("readonly", "");

        textarea.style.position = "fixed";

        textarea.style.left = "-9999px";

        textarea.style.top = "0";

        document.body.appendChild(textarea);

        textarea.select();

        textarea.setSelectionRange(
            0,
            textarea.value.length
        );


        let copied = false;

        try {

            copied = document.execCommand("copy");

        } finally {

            document.body.removeChild(textarea);

        }


        if (!copied) {

            throw new Error("Clipboard copy failed.");

        }


        return true;

    }


    // ========================================================
    // 13. COPY BUTTON FEEDBACK
    // ========================================================

    async function handleCopy(button, text, originalText) {

        if (!button) return;

        try {

            await copyText(text);

            button.textContent = "Copied!";

            button.style.background = "#14532d";

            button.style.borderColor = "#16a34a";

        } catch (error) {

            console.error("COPY ERROR:", error);

            button.textContent = "Copy Failed";

            button.style.background = "#7f1d1d";

            button.style.borderColor = "#dc2626";

        }


        setTimeout(() => {

            button.textContent = originalText;

            button.style.background = "#1f2937";

            button.style.borderColor = "#4b5563";

        }, 2000);

    }


    // ========================================================
    // 14. UPDATE AUDIT PANEL
    // ========================================================

    function displayReserveAudit(data) {

        auditContent.textContent =
            Object.entries(data)

                .map(([key, value]) => {

                    return key + ": " + String(value);

                })

                .join("\n");

    }


    // ========================================================
    // 15. COPY POOL ID
    // ========================================================

    if (ELEMENTS.copyButton && ELEMENTS.poolId) {

        const originalText =
            ELEMENTS.copyButton.textContent;


        ELEMENTS.copyButton.addEventListener(
            "click",
            async () => {

                await handleCopy(
                    ELEMENTS.copyButton,
                    EXPECTED_POOL_ID,
                    originalText
                );

            }
        );

    }


    // ========================================================
    // 16. COPY RESERVE AUDIT
    // ========================================================

    copyAuditButton.addEventListener(
        "click",
        async () => {

            const auditText =
                auditContent.textContent.trim();

            await handleCopy(
                copyAuditButton,
                auditText,
                "Copy Audit"
            );

        }
    );


    // ========================================================
    // 17. NUMBER FORMATTING
    // ========================================================

    function formatNumber(value, decimals = 4) {

        if (!Number.isFinite(value)) {

            return "—";

        }

        return new Intl.NumberFormat("en-US", {

            maximumFractionDigits: decimals

        }).format(value);

    }


    // ========================================================
    // 18. PRECISION-SAFE TOKEN FORMATTING
    // ========================================================

    function formatTokenAmount(rawValue, maxFraction = 18) {

        const parts = String(rawValue).split(".");

        const integerPart = parts[0] || "0";

        const fractionPart = parts[1] || "";

        const formattedInteger =
            BigInt(integerPart).toLocaleString("en-US");

        const formattedFraction =
            fractionPart
                .slice(0, maxFraction)
                .replace(/0+$/, "");


        return formattedFraction

            ? formattedInteger + "." + formattedFraction

            : formattedInteger;

    }


    // ========================================================
    // 19. USD FORMATTING
    // ========================================================

    function formatUSD(value) {

        if (!Number.isFinite(value)) {

            return "—";

        }

        return "$" + new Intl.NumberFormat("en-US", {

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }).format(value);

    }


    // ========================================================
    // 20. STATUS MANAGEMENT
    // ========================================================

    function setStatus(message) {

        if (ELEMENTS.lastUpdated) {

            ELEMENTS.lastUpdated.textContent = message;

        }

    }


    // ========================================================
    // 21. POOL ID VERIFICATION
    // ========================================================

    function verifyPoolId() {

        const poolKey = LIQUIDITY.POOL_KEY;

        const encodedPoolKey =
            AbiCoder.defaultAbiCoder().encode(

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


        const calculatedPoolId =
            keccak256(encodedPoolKey);


        const isMatch =
            calculatedPoolId.toLowerCase() ===
            EXPECTED_POOL_ID.toLowerCase();


        console.log("JOSJIS POOL ID VERIFICATION", {

            expectedPoolId: EXPECTED_POOL_ID,

            calculatedPoolId,

            isMatch

        });


        if (!isMatch) {

            throw new Error(

                "Pool ID mismatch! Expected: " +
                EXPECTED_POOL_ID +
                " | Calculated: " +
                calculatedPoolId

            );

        }


        return calculatedPoolId;

    }


    // ========================================================
    // 22. FETCH POOL DATA
    // ========================================================

    async function fetchPoolData() {

        if (isLoading) return;

        isLoading = true;


        try {

            setStatus(
                "Verifying Uniswap V4 Pool ID..."
            );


            auditContent.textContent =
                "Fetching on-chain reserve data...";


            // =================================================
            // 23. VERIFY POOL ID
            // =================================================

            const verifiedPoolId =
                verifyPoolId();


            // =================================================
            // 24. CENTRALIZED RPC REQUEST
            // =================================================

            setStatus(
                "Pool ID verified. Connecting to Polygon..."
            );


            const result = await rpcRequest(
                async (provider) => {

                    const network =
                        await provider.getNetwork();


                    if (
                        Number(network.chainId) !==
                        LIQUIDITY.NETWORK_CHAIN_ID
                    ) {

                        throw new Error(
                            "Wrong network. Polygon required."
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

                }
            );


            // =================================================
            // 25. VALIDATE RESERVE LENS RESULT
            // =================================================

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

            const missingFields = requiredFields.filter(
                field => result?.[field] === undefined ||
                    result?.[field] === null
            );

            if (missingFields.length > 0) {

                throw new Error(
                    "Reserve Lens returned incomplete data: " +
                    missingFields.join(", ")
                );

            }


            // =================================================
            // 26. READ CORE RESERVES
            // =================================================

            const rawJJS =
                result.coreAmount0;

            const rawUSDT =
                result.coreAmount1;


            const jjsAmountRaw =
                formatUnits(
                    rawJJS,
                    JJS_DECIMALS
                );


            const usdtAmountRaw =
                formatUnits(
                    rawUSDT,
                    USDT_DECIMALS
                );


            const jjsAmount =
                Number(jjsAmountRaw);

            const usdtAmount =
                Number(usdtAmountRaw);


            // =================================================
            // 27. CALCULATE CURRENT PRICE
            // =================================================

            const sqrtPriceX96 =
                result.sqrtPriceX96;


            const sqrtRatio =
                Number(sqrtPriceX96) / Number(Q96);


            const priceRaw =
                sqrtRatio * sqrtRatio;


            // Currency0 = JJS
            // Currency1 = USDT0
            // Human price = raw price * 10^(JJS decimals - USDT decimals)

            const jjsPriceUSDT =
                priceRaw * Math.pow(
                    10,
                    JJS_DECIMALS - USDT_DECIMALS
                );


            // =================================================
            // 28. CALCULATE TOTAL LIQUIDITY
            // =================================================

            const jjsValueUSD =
                jjsAmount * jjsPriceUSDT;


            const totalLiquidity =
                jjsValueUSD + usdtAmount;


            // =================================================
            // 29. DISPLAY JJS RESERVE
            // =================================================

            if (ELEMENTS.jjsReserve) {

                ELEMENTS.jjsReserve.textContent =
                    formatTokenAmount(
                        jjsAmountRaw,
                        JJS_DECIMALS
                    ) + " JJS";

            }


            // =================================================
            // 30. DISPLAY USDT RESERVE
            // =================================================

            if (ELEMENTS.usdtReserve) {

                ELEMENTS.usdtReserve.textContent =
                    formatTokenAmount(
                        usdtAmountRaw,
                        USDT_DECIMALS
                    ) + " USDT0";

            }


            // =================================================
            // 31. DISPLAY TOTAL LIQUIDITY
            // =================================================

            if (ELEMENTS.totalLiquidity) {

                ELEMENTS.totalLiquidity.textContent =
                    formatUSD(totalLiquidity);

            }


            // =================================================
            // 32. VOLUME 24H
            // =================================================

            if (ELEMENTS.volume24h) {

                ELEMENTS.volume24h.textContent = "—";

            }


            // =================================================
            // 33. UPDATE STATUS
            // =================================================

            const blockNumber =
                result.blockNumber.toString();


            const approximate =
                result.hasCustomAccounting;


            setStatus(

                "On-chain data updated: " +

                new Date().toLocaleTimeString() +

                " | Block: " + blockNumber +

                " | Pool ID verified" +

                (
                    approximate
                        ? " | Custom accounting: inspect reserve audit"
                        : ""
                ) +

                " | 24H volume unavailable via RPC-only mode."

            );


            // =================================================
            // 34. VISIBLE RESERVE AUDIT
            // =================================================

            const reserveAudit = {

                verifiedPoolId,

                blockNumber,

                coreAmount0_JJS:
                    jjsAmountRaw,

                coreAmount1_USDT0:
                    usdtAmountRaw,

                hookReserves0_JJS:
                    formatUnits(
                        result.hookReserves0,
                        JJS_DECIMALS
                    ),

                hookReserves1_USDT0:
                    formatUnits(
                        result.hookReserves1,
                        USDT_DECIMALS
                    ),

                hookEffective0_JJS:
                    formatUnits(
                        result.hookEffective0,
                        JJS_DECIMALS
                    ),

                hookEffective1_USDT0:
                    formatUnits(
                        result.hookEffective1,
                        USDT_DECIMALS
                    ),

                hasCustomAccounting:
                    result.hasCustomAccounting,

                hookPermissions:
                    result.hookPermissions.toString(),

                statsProvider:
                    result.statsProvider,

                statsStatus:
                    result.statsStatus.toString(),

                sqrtPriceX96:
                    sqrtPriceX96.toString(),

                tick:
                    result.tick.toString(),

                activeLiquidity:
                    result.activeLiquidity.toString(),

                jjsReserve:
                    jjsAmountRaw,

                usdtReserve:
                    usdtAmountRaw,

                jjsPriceUSDT,

                totalLiquidityUSD:
                    totalLiquidity

            };


            displayReserveAudit(reserveAudit);


            console.log(
                "JOSJIS RESERVE AUDIT",
                reserveAudit
            );


            console.log("JOSJIS POOL DATA", {

                verifiedPoolId,

                blockNumber,

                jjsReserve: jjsAmountRaw,

                usdtReserve: usdtAmountRaw,

                jjsPriceUSDT,

                totalLiquidityUSD: totalLiquidity,

                hasCustomAccounting: approximate

            });


        } catch (error) {

            console.error(
                "JOSJIS LIQUIDITY ERROR:",
                error
            );


            setStatus(

                "Blockchain data unavailable: " +

                (
                    error.shortMessage ||
                    error.message ||
                    "Unknown error"
                )

            );


            auditContent.textContent =
                "AUDIT ERROR\n\n" +
                (
                    error.shortMessage ||
                    error.message ||
                    "Unknown error"
                );

        } finally {

            isLoading = false;

        }

    }


    // ========================================================
    // 35. INITIALIZE
    // ========================================================

    await fetchPoolData();


    // ========================================================
    // 36. AUTOMATIC REFRESH
    // ========================================================

    setInterval(

        fetchPoolData,

        LIQUIDITY.REFRESH_INTERVAL

    );

});
