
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
 * - Verify the expected Uniswap V4 Pool ID.
 * - Retrieve on-chain pool reserve information.
 * - Calculate approximate JJS price and total liquidity.
 * - Display reserve audit diagnostics.
 * - Support Pool ID copying.
 * - Refresh pool information automatically.
 *
 * ARCHITECTURE:
 * - RPC Manager handles blockchain read requests.
 * - Contract Registry provides contract configuration and ABIs.
 * - Application Config remains the primary configuration source.
 *
 * SECURITY:
 * All blockchain operations in this module are read-only.
 */

// ============================================================
// 1. IMPORTS
// ============================================================

import {
    Contract,
    formatUnits,
    AbiCoder,
    keccak256
} from "https://esm.sh/ethers@6.15.0";

import {
    rpcRequest
} from "../assets/js/core/rpc-manager.js";

import {
    LIQUIDITY,
    CONTRACTS,
    ABIS
} from "../assets/js/core/contract-registry.js";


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
    // 4. TOKEN PRECISION
    // ========================================================

    const JJS_DECIMALS = CONTRACTS.JJS.decimals;

    const USDT_DECIMALS = CONTRACTS.USDT0.decimals;

    const Q96 = 2n ** 96n;

    let isLoading = false;


    // ========================================================
    // 5. FOOTER YEAR
    // ========================================================

    if (ELEMENTS.year) {

        ELEMENTS.year.textContent =
            new Date().getFullYear();

    }


    // ========================================================
    // 6. CREATE VISIBLE RESERVE AUDIT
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


    const auditTitle = document.createElement("h3");

    auditTitle.textContent = "JOSJIS RESERVE AUDIT";

    auditTitle.style.cssText = `
        margin: 0 0 8px;
        font-size: 17px;
        color: #facc15;
    `;


    const auditDescription = document.createElement("p");

    auditDescription.textContent =
        "Detailed on-chain reserve diagnostics. Values are read-only.";

    auditDescription.style.cssText = `
        margin: 0 0 14px;
        font-size: 12px;
        color: #9ca3af;
    `;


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


    auditPanel.appendChild(auditTitle);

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
    // 7. UPDATE AUDIT PANEL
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
    // 8. POOL ID VERIFICATION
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
            LIQUIDITY.EXPECTED_POOL_ID.toLowerCase();


        console.log("JOSJIS POOL ID VERIFICATION", {

            expectedPoolId:
                LIQUIDITY.EXPECTED_POOL_ID,

            calculatedPoolId,

            isMatch

        });


        if (!isMatch) {

            throw new Error(

                "Pool ID mismatch! Expected: " +
                LIQUIDITY.EXPECTED_POOL_ID +
                " | Calculated: " +
                calculatedPoolId

            );

        }


        return calculatedPoolId;

    }


    // ========================================================
    // 9. COPY POOL ID
    // ========================================================

    if (ELEMENTS.copyButton && ELEMENTS.poolId) {

        const originalText =
            ELEMENTS.copyButton.textContent;


        ELEMENTS.copyButton.addEventListener(
            "click",
            async () => {

                const poolId =
                    ELEMENTS.poolId.textContent.trim();

                try {

                    if (navigator.clipboard?.writeText) {

                        await navigator.clipboard.writeText(
                            poolId
                        );

                    } else {

                        throw new Error(
                            "Clipboard API unavailable"
                        );

                    }

                    ELEMENTS.copyButton.textContent =
                        "Copied!";

                } catch (error) {

                    const textarea =
                        document.createElement("textarea");

                    textarea.value = poolId;

                    textarea.style.position = "fixed";

                    textarea.style.opacity = "0";

                    document.body.appendChild(textarea);

                    textarea.select();

                    const copied =
                        document.execCommand("copy");

                    document.body.removeChild(textarea);

                    ELEMENTS.copyButton.textContent =
                        copied ? "Copied!" : "Copy Failed";

                }


                setTimeout(() => {

                    ELEMENTS.copyButton.textContent =
                        originalText;

                }, 2000);

            }
        );

    }


    // ========================================================
    // 10. NUMBER FORMATTING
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
    // 11. PRECISION-SAFE TOKEN FORMATTING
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
    // 12. USD FORMATTING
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
    // 13. STATUS MANAGEMENT
    // ========================================================

    function setStatus(message) {

        if (ELEMENTS.lastUpdated) {

            ELEMENTS.lastUpdated.textContent = message;

        }

    }


    // ========================================================
    // 14. FETCH POOL DATA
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
            // 15. VERIFY POOL ID
            // =================================================

            const verifiedPoolId =
                verifyPoolId();


            // =================================================
            // 16. CENTRALIZED RPC REQUEST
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
            // 17. READ CORE RESERVES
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
            // 18. CALCULATE CURRENT PRICE
            // =================================================

            const sqrtPriceX96 =
                result.sqrtPriceX96;


            const sqrtRatio =
                Number(sqrtPriceX96) / Number(Q96);


            const priceRaw =
                sqrtRatio * sqrtRatio;


            const jjsPriceUSDT =
                priceRaw * Math.pow(
                    10,
                    JJS_DECIMALS - USDT_DECIMALS
                );


            // =================================================
            // 19. CALCULATE TOTAL LIQUIDITY
            // =================================================

            const jjsValueUSD =
                jjsAmount * jjsPriceUSDT;


            const totalLiquidity =
                jjsValueUSD + usdtAmount;


            // =================================================
            // 20. DISPLAY JJS RESERVE
            // =================================================

            if (ELEMENTS.jjsReserve) {

                ELEMENTS.jjsReserve.textContent =
                    formatTokenAmount(
                        jjsAmountRaw,
                        JJS_DECIMALS
                    ) + " JJS";

            }


            // =================================================
            // 21. DISPLAY USDT RESERVE
            // =================================================

            if (ELEMENTS.usdtReserve) {

                ELEMENTS.usdtReserve.textContent =
                    formatTokenAmount(
                        usdtAmountRaw,
                        USDT_DECIMALS
                    ) + " USDT0";

            }


            // =================================================
            // 22. DISPLAY TOTAL LIQUIDITY
            // =================================================

            if (ELEMENTS.totalLiquidity) {

                ELEMENTS.totalLiquidity.textContent =
                    formatUSD(totalLiquidity);

            }


            // =================================================
            // 23. VOLUME 24H
            // =================================================

            if (ELEMENTS.volume24h) {

                ELEMENTS.volume24h.textContent = "—";

            }


            // =================================================
            // 24. UPDATE STATUS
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
            // 25. VISIBLE RESERVE AUDIT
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
    // 26. INITIALIZE
    // ========================================================

    await fetchPoolData();


    // ========================================================
    // 27. AUTOMATIC REFRESH
    // ========================================================

    setInterval(

        fetchPoolData,

        LIQUIDITY.REFRESH_INTERVAL

    );

});
