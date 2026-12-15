
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: LIQUIDITY CENTER
 * FILE: liquidity/liquidity.js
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

// ============================================================
// 1. APPLICATION STATE
// ============================================================

let refreshTimer = null;

let refreshInProgress = false;
let refreshQueued = false;

let pageActive = true;
let initialized = false;

let expectedPoolId = null;
let poolVerification = null;

let LIQUIDITY = null;
let CONTRACTS = null;
let ABIS = null;
let NETWORK = null;

let ethersTools = null;
let rpcRequest = null;

let elements = null;

// ============================================================
// 2. PAGE INITIALIZATION
// ============================================================

function runWhenReady(callback) {

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            callback,
            { once: true }
        );

    } else {

        callback();
    }
}

// ============================================================
// 3. ERROR HELPERS
// ============================================================

function getErrorMessage(error) {

    if (error instanceof Error) {
        return error.message;
    }

    return String(
        error || "Unknown initialization error."
    );
}

function displayInitializationError(error) {

    const message = getErrorMessage(error);

    const poolIdElement =
        document.getElementById("poolId");

    const lastUpdatedElement =
        document.getElementById("lastUpdated");

    const auditElement =
        document.getElementById("josjisAuditContent");

    if (poolIdElement) {
        poolIdElement.textContent =
            "Initialization failed";
    }

    const copyButton =
        document.getElementById("copyPoolId");

    if (copyButton) {
        copyButton.disabled = true;
    }

    if (lastUpdatedElement) {
        lastUpdatedElement.textContent =
            `Initialization error: ${message}`;
    }

    if (auditElement) {
        auditElement.textContent =
            "LIQUIDITY INITIALIZATION ERROR\n\n" + message;
    }

    console.error(
        "[JosJis Liquidity] Initialization failed:",
        error
    );
}

// ============================================================
// 4. HTML ELEMENTS
// ============================================================

function initializeElements() {

    elements = {

        networkName:
            document.getElementById("networkName"),

        poolNetwork:
            document.getElementById("poolNetwork"),

        feeTier:
            document.getElementById("feeTier"),

        copyPoolId:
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
            document.getElementById("lastUpdated"),

        auditContent:
            document.getElementById("josjisAuditContent")
    };

    const requiredElements = [
        elements.poolId,
        elements.lastUpdated,
        elements.auditContent
    ];

    if (requiredElements.some(element => !element)) {

        throw new Error(
            "Required Liquidity Center HTML elements are missing."
        );
    }
}

// ============================================================
// 5. CONFIGURATION
// ============================================================

async function loadConfiguration() {

    await configReady;

    const appConfig = getConfig();

    if (!appConfig) {
        throw new Error(
            "Application configuration is unavailable."
        );
    }

    if (!appConfig.dependencies?.ethers?.source) {
        throw new Error(
            "Ethers.js source is missing from application configuration."
        );
    }

    const [
        rpcModule,
        registryModule,
        ethersModule
    ] = await Promise.all([

        import("../assets/js/core/rpc-manager.js"),

        import("../assets/js/core/contract-registry.js"),

        import(appConfig.dependencies.ethers.source)
    ]);

    rpcRequest = rpcModule.rpcRequest;

    LIQUIDITY = registryModule.LIQUIDITY;
    CONTRACTS = registryModule.CONTRACTS;
    ABIS = registryModule.ABIS;
    NETWORK = registryModule.NETWORK;

    ethersTools = {

        Contract: ethersModule.Contract,

        AbiCoder: ethersModule.AbiCoder,

        keccak256: ethersModule.keccak256,

        formatUnits: ethersModule.formatUnits
    };

    if (typeof rpcRequest !== "function") {
        throw new Error(
            "Core RPC Manager is unavailable."
        );
    }

    if (
        !ethersTools.Contract ||
        !ethersTools.AbiCoder ||
        typeof ethersTools.keccak256 !== "function" ||
        typeof ethersTools.formatUnits !== "function"
    ) {
        throw new Error(
            "Required Ethers.js functions are unavailable."
        );
    }

    validateRegistryConfiguration();
}

// ============================================================
// 6. REGISTRY VALIDATION
// ============================================================

function validateRegistryConfiguration() {

    if (
        !LIQUIDITY?.POOL_KEY ||
        !LIQUIDITY?.EXPECTED_POOL_ID
    ) {
        throw new Error(
            "Liquidity Pool Key configuration is incomplete."
        );
    }

    if (
        !LIQUIDITY.RESERVES_LENS ||
        !LIQUIDITY.POOL_MANAGER
    ) {
        throw new Error(
            "Reserve Lens configuration is incomplete."
        );
    }

    if (!LIQUIDITY.NETWORK_CHAIN_ID) {
        throw new Error(
            "Liquidity network chain ID is missing."
        );
    }

    if (
        !ABIS?.UNISWAP_V4_RESERVES_LENS
    ) {
        throw new Error(
            "Reserve Lens ABI is unavailable."
        );
    }

    if (
        !CONTRACTS?.JJS ||
        !CONTRACTS?.USDT0
    ) {
        throw new Error(
            "JJS or USDT0 token configuration is unavailable."
        );
    }

    const jjsDecimals =
        Number(CONTRACTS.JJS.decimals);

    const usdtDecimals =
        Number(CONTRACTS.USDT0.decimals);

    if (
        !Number.isInteger(jjsDecimals) ||
        jjsDecimals < 0 ||
        !Number.isInteger(usdtDecimals) ||
        usdtDecimals < 0
    ) {
        throw new Error(
            "Token decimal configuration is invalid."
        );
    }

    if (
        !Number.isSafeInteger(
            Number(LIQUIDITY.NETWORK_CHAIN_ID)
        )
    ) {
        throw new Error(
            "Invalid Liquidity Center network chain ID."
        );
    }

    if (
        !/^0x[a-fA-F0-9]{64}$/.test(
            LIQUIDITY.EXPECTED_POOL_ID
        )
    ) {
        throw new Error(
            "Invalid expected Pool ID."
        );
    }

    const poolKey = LIQUIDITY.POOL_KEY;

    const validAddress = value => (
        typeof value === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(value)
    );

    if (
        !validAddress(poolKey.currency0) ||
        !validAddress(poolKey.currency1) ||
        !validAddress(poolKey.hooks) ||
        !validAddress(LIQUIDITY.POOL_MANAGER) ||
        !validAddress(LIQUIDITY.RESERVES_LENS)
    ) {
        throw new Error(
            "Invalid address in Liquidity Registry configuration."
        );
    }

    if (
        !Number.isInteger(Number(poolKey.fee)) ||
        !Number.isInteger(Number(poolKey.tickSpacing))
    ) {
        throw new Error(
            "Invalid Pool Key fee or tick spacing."
        );
    }

    const refreshInterval =
        Number(LIQUIDITY.REFRESH_INTERVAL);

    if (
        !Number.isFinite(refreshInterval) ||
        refreshInterval < 1000
    ) {
        throw new Error(
            "Invalid Liquidity Center refresh interval."
        );
    }
}

// ============================================================
// 7. PAGE INFORMATION
// ============================================================

function displayPageInformation() {

    const networkName =
        NETWORK?.NAME || "Polygon";

    const fee =
        Number(LIQUIDITY.POOL_KEY.fee);

    const feePercentage =
        (fee / 10000).toFixed(2) + "%";

    if (elements.networkName) {
        elements.networkName.textContent =
            networkName;
    }

    if (elements.poolNetwork) {
        elements.poolNetwork.textContent =
            `${networkName} · Uniswap V4`;
    }

    if (elements.feeTier) {
        elements.feeTier.textContent =
            feePercentage;
    }

    elements.poolId.textContent =
        LIQUIDITY.EXPECTED_POOL_ID;

    elements.volume24h.textContent =
        "Not available";

    elements.lastUpdated.textContent =
        "Verifying configured liquidity pool...";
}

// ============================================================
// 8. POOL ID VERIFICATION
// ============================================================

function verifyPoolId() {

    const poolKey =
        LIQUIDITY.POOL_KEY;

    const encoded =
        ethersTools.AbiCoder.defaultAbiCoder().encode(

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
        ethersTools.keccak256(encoded);

    const configuredPoolId =
        LIQUIDITY.EXPECTED_POOL_ID;

    return {

        calculatedPoolId,

        expectedPoolId: configuredPoolId,

        isValid:
            calculatedPoolId.toLowerCase() ===
            configuredPoolId.toLowerCase()
    };
}

// ============================================================
// 9. NUMBER FORMATTING
// ============================================================

function formatNumber(
    value,
    maximumFractionDigits = 2
) {

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return new Intl.NumberFormat("en-US", {

        minimumFractionDigits: 0,

        maximumFractionDigits

    }).format(number);
}

function formatDecimalString(
    value,
    maximumFractionDigits = 4
) {

    const stringValue = String(value);

    if (!/^-?\d+(\.\d+)?$/.test(stringValue)) {
        return "—";
    }

    const negative =
        stringValue.startsWith("-");

    const unsignedValue =
        negative ? stringValue.slice(1) : stringValue;

    const parts =
        unsignedValue.split(".");

    const integerPart =
        parts[0] || "0";

    const decimalPart =
        (parts[1] || "")
            .slice(0, maximumFractionDigits)
            .replace(/0+$/, "");

    const formattedInteger =
        integerPart.replace(
            /\B(?=(\d{3})+(?!\d))/g,
            ","
        );

    const formatted =
        decimalPart
            ? `${formattedInteger}.${decimalPart}`
            : formattedInteger;

    return negative
        ? `-${formatted}`
        : formatted;
}

function formatTokenAmount(
    value,
    decimals,
    maximumFractionDigits = 4
) {

    try {

        const formatted =
            ethersTools.formatUnits(value, decimals);

        return formatDecimalString(
            formatted,
            maximumFractionDigits
        );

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

// ============================================================
// 10. PRICE CALCULATION
// ============================================================

function calculateTokenPrice(
    sqrtPriceX96,
    decimals0,
    decimals1
) {

    const sqrtPrice = BigInt(sqrtPriceX96);

    if (sqrtPrice <= 0n) {
        throw new Error(
            "Invalid pool square root price."
        );
    }

    const numerator =
        sqrtPrice * sqrtPrice;

    const denominator =
        1n << 192n;

    const rawPrice =
        Number(numerator) / Number(denominator);

    const decimalAdjustment =
        Math.pow(10, decimals0 - decimals1);

    const adjustedPrice =
        rawPrice * decimalAdjustment;

    if (!Number.isFinite(adjustedPrice)) {
        throw new Error(
            "Unable to calculate the pool token price."
        );
    }

    return adjustedPrice;
}

// ============================================================
// 11. RESERVE AUDIT DISPLAY
// ============================================================

function displayReserveAudit(data) {

    if (!elements?.auditContent) {
        return;
    }

    elements.auditContent.textContent =
        Object.entries(data)

            .map(([key, value]) => {
                return `${key}: ${String(value)}`;
            })

            .join("\n");
}

// ============================================================
// 12. CLIPBOARD
// ============================================================

async function copyText(text) {

    if (
        navigator.clipboard &&
        window.isSecureContext
    ) {

        await navigator.clipboard.writeText(text);

        return true;
    }

    const textArea =
        document.createElement("textarea");

    textArea.value = text;

    textArea.style.position = "fixed";
    textArea.style.opacity = "0";

    document.body.appendChild(textArea);

    textArea.select();

    const successful =
        document.execCommand("copy");

    textArea.remove();

    if (!successful) {
        throw new Error(
            "Clipboard copy operation failed."
        );
    }

    return true;
}

function initializeClipboard() {

    if (!elements.copyPoolId) {
        return;
    }

    elements.copyPoolId.addEventListener(
        "click",
        async () => {

            if (!expectedPoolId) {
                return;
            }

            try {

                await copyText(expectedPoolId);

                const originalText =
                    elements.copyPoolId.textContent;

                elements.copyPoolId.textContent =
                    "Copied!";

                setTimeout(() => {

                    if (
                        elements.copyPoolId &&
                        elements.copyPoolId.isConnected
                    ) {
                        elements.copyPoolId.textContent =
                            originalText;
                    }

                }, 1500);

            } catch (error) {

                console.error(
                    "[JosJis Liquidity] Clipboard error:",
                    error
                );

                elements.lastUpdated.textContent =
                    `Copy failed: ${getErrorMessage(error)}`;
            }
        }
    );
}

// ============================================================
// 13. RESERVE LENS REQUEST
// ============================================================

async function requestPoolData() {

    return rpcRequest(async provider => {

        const network =
            await provider.getNetwork();

        if (
            Number(network.chainId) !==
            Number(LIQUIDITY.NETWORK_CHAIN_ID)
        ) {
            throw new Error(
                "Wrong network. The configured Polygon network is required."
            );
        }

        const lens = new ethersTools.Contract(

            LIQUIDITY.RESERVES_LENS,

            ABIS.UNISWAP_V4_RESERVES_LENS,

            provider
        );

        return lens[
            "getPoolTVL(address,(address,address,uint24,int24,address))"
        ](
            LIQUIDITY.POOL_MANAGER,
            LIQUIDITY.POOL_KEY
        );
    });
}

// ============================================================
// 14. RESERVE RESPONSE VALIDATION
// ============================================================

function validatePoolResponse(poolData) {

    if (!poolData) {
        throw new Error(
            "Reserve Lens returned an empty response."
        );
    }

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
}

// ============================================================
// 15. POOL DATA PROCESSING
// ============================================================

function processPoolData(poolData) {

    validatePoolResponse(poolData);

    const jjsDecimals =
        Number(CONTRACTS.JJS.decimals);

    const usdtDecimals =
        Number(CONTRACTS.USDT0.decimals);

    // --------------------------------------------------------
    // Read reserve values
    // --------------------------------------------------------

    const coreAmount0 =
        BigInt(poolData.coreAmount0);

    const coreAmount1 =
        BigInt(poolData.coreAmount1);

    const hookReserves0 =
        BigInt(poolData.hookReserves0);

    const hookReserves1 =
        BigInt(poolData.hookReserves1);

    const hookEffective0 =
        BigInt(poolData.hookEffective0);

    const hookEffective1 =
        BigInt(poolData.hookEffective1);

    const jjsRaw =
        coreAmount0 + hookEffective0;

    const usdtRaw =
        coreAmount1 + hookEffective1;

    // --------------------------------------------------------
    // Format token reserves without Number conversion
    // --------------------------------------------------------

    const jjsFormatted =
        ethersTools.formatUnits(
            jjsRaw,
            jjsDecimals
        );

    const usdtFormatted =
        ethersTools.formatUnits(
            usdtRaw,
            usdtDecimals
        );

    const jjsReserveDisplay =
        formatDecimalString(
            jjsFormatted,
            4
        );

    const usdtReserveDisplay =
        formatDecimalString(
            usdtFormatted,
            4
        );

    // --------------------------------------------------------
    // Calculate pool price
    // --------------------------------------------------------

    const sqrtPriceX96 =
        BigInt(poolData.sqrtPriceX96);

    const jjsPriceUSDT =
        calculateTokenPrice(
            sqrtPriceX96,
            jjsDecimals,
            usdtDecimals
        );

    // --------------------------------------------------------
    // Calculate approximate liquidity value
    // --------------------------------------------------------

    const jjsAmount =
        Number(jjsFormatted);

    const usdtAmount =
        Number(usdtFormatted);

    const totalLiquidityUSD =
        (jjsAmount * jjsPriceUSDT) + usdtAmount;

    if (
        !Number.isFinite(totalLiquidityUSD)
    ) {
        throw new Error(
            "Unable to calculate total liquidity value."
        );
    }

    // --------------------------------------------------------
    // Build reserve audit
    // --------------------------------------------------------

    const auditData = {

        verification:
            "PASSED",

        expectedPoolId:
            expectedPoolId,

        calculatedPoolId:
            poolVerification.calculatedPoolId,

        blockNumber:
            String(poolData.blockNumber),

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
            String(poolData.hasCustomAccounting),

        hookPermissions:
            String(poolData.hookPermissions),

        statsProvider:
            String(poolData.statsProvider),

        statsStatus:
            String(poolData.statsStatus),

        sqrtPriceX96:
            String(sqrtPriceX96),

        tick:
            String(poolData.tick),

        activeLiquidity:
            String(poolData.activeLiquidity),

        jjsReserve:
            jjsReserveDisplay,

        usdtReserve:
            usdtReserveDisplay,

        jjsPriceUSDT:
            formatNumber(jjsPriceUSDT, 12),

        totalLiquidityUSD:
            formatUSD(totalLiquidityUSD),

        network:
            NETWORK?.NAME || "Polygon",

        readOnly:
            "true"
    };

    return {

        jjsReserveDisplay,

        usdtReserveDisplay,

        totalLiquidityUSD,

        jjsPriceUSDT,

        auditData,

        blockNumber:
            String(poolData.blockNumber)
    };
}

// ============================================================
// 16. UPDATE PAGE
// ============================================================

function updatePage(result) {

    if (!pageActive) {
        return;
    }

    elements.totalLiquidity.textContent =
        formatUSD(result.totalLiquidityUSD);

    elements.jjsReserve.textContent =
        result.jjsReserveDisplay;

    elements.usdtReserve.textContent =
        result.usdtReserveDisplay;

    // Reserve Lens does not provide historical volume data.
    elements.volume24h.textContent =
        "Not available";

    displayReserveAudit(result.auditData);

    const updatedAt =
        new Date().toLocaleString("en-US");

    elements.lastUpdated.textContent =
        `Last updated: ${updatedAt} | Block: ${result.blockNumber}`;

    console.info(
        "[JosJis Liquidity] Pool data updated.",
        result.auditData
    );
}

// ============================================================
// 17. FETCH POOL DATA
// ============================================================

async function fetchPoolData() {

    if (!pageActive) {
        return;
    }

    if (refreshInProgress) {

        refreshQueued = true;

        return;
    }

    refreshInProgress = true;
    refreshQueued = false;

    try {

        elements.lastUpdated.textContent =
            "Fetching on-chain reserve data...";

        const poolData =
            await requestPoolData();

        if (!pageActive) {
            return;
        }

        const result =
            processPoolData(poolData);

        updatePage(result);

    } catch (error) {

        console.error(
            "[JosJis Liquidity] Pool data request failed:",
            error
        );

        const message =
            getErrorMessage(error);

        if (pageActive) {

            elements.lastUpdated.textContent =
                `Unable to fetch pool data: ${message}`;

            displayReserveAudit({

                status:
                    "AUDIT ERROR",

                error:
                    message,

                expectedPoolId:
                    expectedPoolId,

                network:
                    NETWORK?.NAME || "Polygon",

                readOnly:
                    "true"
            });
        }

    } finally {

        refreshInProgress = false;

        if (
            refreshQueued &&
            pageActive
        ) {

            refreshQueued = false;

            queueMicrotask(() => {
                fetchPoolData();
            });
        }
    }
}

// ============================================================
// 18. AUTOMATIC REFRESH
// ============================================================

function startAutoRefresh() {

    const refreshInterval =
        Number(LIQUIDITY.REFRESH_INTERVAL);

    if (
        !Number.isFinite(refreshInterval) ||
        refreshInterval < 1000
    ) {
        throw new Error(
            "Invalid Liquidity Center refresh interval."
        );
    }

    if (refreshTimer !== null) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(() => {

        if (pageActive) {
            fetchPoolData();
        }

    }, refreshInterval);
}

// ============================================================
// 19. PAGE CLEANUP
// ============================================================

window.addEventListener("pagehide", () => {

    pageActive = false;

    if (refreshTimer !== null) {

        clearInterval(refreshTimer);

        refreshTimer = null;
    }

    refreshQueued = false;
});

// ============================================================
// 20. INITIALIZE LIQUIDITY CENTER
// ============================================================

async function initializeLiquidity() {

    if (initialized) {
        return;
    }

    try {

        initializeElements();

        elements.lastUpdated.textContent =
            "Loading central configuration...";

        // ----------------------------------------------------
        // Load configuration and modules
        // ----------------------------------------------------

        await loadConfiguration();

        if (!pageActive) {
            return;
        }

        // ----------------------------------------------------
        // Display configuration
        // ----------------------------------------------------

        displayPageInformation();

        // ----------------------------------------------------
        // Verify configured Pool ID
        // ----------------------------------------------------

        poolVerification =
            verifyPoolId();

        expectedPoolId =
            poolVerification.expectedPoolId;

        if (!poolVerification.isValid) {

            throw new Error(
                "Pool ID verification failed. Check the centralized Pool Key configuration."
            );
        }

        elements.poolId.textContent =
            expectedPoolId;

        if (elements.copyPoolId) {
            elements.copyPoolId.disabled = false;
        }

        // ----------------------------------------------------
        // Initialize clipboard
        // ----------------------------------------------------

        initializeClipboard();

        // ----------------------------------------------------
        // Display initial audit
        // ----------------------------------------------------

        displayReserveAudit({

            status:
                "POOL ID VERIFIED",

            expectedPoolId:
                expectedPoolId,

            calculatedPoolId:
                poolVerification.calculatedPoolId,

            network:
                NETWORK?.NAME || "Polygon",

            readOnly:
                "true"
        });

        // ----------------------------------------------------
        // Start application
        // ----------------------------------------------------

        initialized = true;

        await fetchPoolData();

        if (!pageActive) {
            return;
        }

        startAutoRefresh();

        console.info(
            "[JosJis Liquidity] Initialization completed."
        );

    } catch (error) {

        if (refreshTimer !== null) {

            clearInterval(refreshTimer);

            refreshTimer = null;
        }

        displayInitializationError(error);
    }
}

// ============================================================
// 21. START APPLICATION
// ============================================================

runWhenReady(() => {

    initializeLiquidity().catch(error => {
        displayInitializationError(error);
    });

});
