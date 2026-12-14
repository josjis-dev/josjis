
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: SYSTEM DIAGNOSTIC
 * FILE: assets/js/diagnostic/system-diagnostic.js
 * ============================================================
 *
 * PURPOSE:
 * Runs read-only health checks across the JosJis Core modules.
 *
 * RESPONSIBILITIES:
 * - Inspect RPC connectivity and Polygon network information.
 * - Validate centralized contract and liquidity configuration.
 * - Read wallet connection state without opening wallet modals.
 * - Synchronize the existing AppKit provider with Transaction Manager.
 * - Read token metadata, total supply, and wallet balances.
 * - Populate and inspect centralized Data Manager cache.
 * - Test Error Manager classification with simulated errors.
 * - Capture global runtime errors and unhandled rejections.
 * - Import early errors captured by the HTML bootstrap.
 * - Inspect transaction provider readiness without requesting
 *   a signer, signature, approval, or transaction.
 * - Read the configured Uniswap V4 pool through RPC Manager.
 * - Report staking configuration availability.
 *
 * ARCHITECTURE:
 * - Central Configuration Loader: Dependency configuration.
 * - Wallet Manager: AppKit wallet state and provider subscription.
 * - Transaction Manager: Wallet provider configuration.
 * - RPC Manager: Read-only blockchain communication.
 * - Contract Registry: Centralized network and contract settings.
 * - Token Manager: Blockchain token reads.
 * - Data Manager: Centralized application data and cache.
 * - Error Manager: Error classification and runtime monitoring.
 *
 * SECURITY:
 * - No wallet connection request.
 * - No signature request.
 * - No transaction or token approval.
 * - No cache clearing.
 * - No automatic signer initialization.
 * - Provider synchronization only configures an existing provider.
 * - Runtime error capture does not suppress browser errors.
 * - No private keys or wallet secrets are collected.
 *
 * NOTE:
 * Each HTML page has its own JavaScript runtime.
 * Provider synchronization performed on another page is not shared
 * automatically with this diagnostic page.
 *
 * Staking checks remain skipped until the staking contract
 * configuration and read ABI are exposed through Contract Registry.
 *
 * ============================================================
 */

// ============================================================
// 1. LOAD CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency source is missing from the central configuration."
    );
}

const {
    Contract,
    isAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);


// ============================================================
// 2. IMPORT CORE MODULES
// ============================================================

import * as Core from "../core/index.js";

import {
    NETWORK,
    CONTRACTS,
    LIQUIDITY,
    ABIS,
    NATIVE_TOKEN,
    getAllContracts,
    isRegisteredContract
} from "../core/contract-registry.js";


// ============================================================
// 3. GLOBAL RUNTIME ERROR MONITOR
// ============================================================

/**
 * Activates global runtime error capture.
 *
 * The monitor is installed after Core modules are loaded.
 * Early errors are handled separately by the HTML bootstrap.
 */
let globalErrorCaptureActive = false;

try {
    Core.Error.captureGlobalErrors({
        preventDefault: false
    });

    globalErrorCaptureActive =
        Core.Error.isGlobalErrorCaptureActive();

} catch (error) {
    console.error(
        "[JosJis] Unable to activate global error capture:",
        error
    );
}

/**
 * Imports errors captured by the HTML bootstrap.
 *
 * The HTML bootstrap stores errors before ES modules load.
 * Each imported record is passed into Error Manager history.
 *
 * The buffer is cleared only after the import attempt.
 *
 * @returns {number} Number of imported error records.
 */
function importEarlyRuntimeErrors() {
    const buffer = window.__JOSJIS_EARLY_ERRORS__;

    if (!Array.isArray(buffer) || buffer.length === 0) {
        window.__JOSJIS_EARLY_CAPTURE_HANDED_OFF__ = true;
        return 0;
    }

    let importedCount = 0;

    for (const earlyError of buffer) {
        try {
            Core.Error.recordRuntimeError({
                type: earlyError.type || "runtime",
                name: earlyError.name || "Error",
                message: earlyError.message || "Unknown early runtime error",
                source: earlyError.source || {},
                stack: earlyError.stack || "",
                origin: earlyError.origin || "early-html-capture",
                timestamp: earlyError.timestamp || Date.now()
            });

            importedCount += 1;

        } catch (error) {
            console.error(
                "[JosJis] Failed to import an early runtime error:",
                error
            );
        }
    }

    buffer.length = 0;

    window.__JOSJIS_EARLY_CAPTURE_HANDED_OFF__ = true;

    return importedCount;
}


// ============================================================
// 4. DOM REFERENCES AND STATE
// ============================================================

/**
 * References to diagnostic interface elements.
 */
const elements = {
    runButton: document.getElementById("runDiagnostic"),
    copyButton: document.getElementById("copyReport"),
    runState: document.getElementById("runState"),
    results: document.getElementById("results"),
    passed: document.getElementById("passedCount"),
    warnings: document.getElementById("warningCount"),
    failed: document.getElementById("failedCount"),
    skipped: document.getElementById("skippedCount")
};

/**
 * Stores diagnostic results for the current execution.
 *
 * @type {Array<object>}
 */
const diagnosticResults = [];

/**
 * Tracks asynchronous provider synchronization requests.
 */
let providerSyncSequence = 0;

/**
 * Tracks the number of imported early runtime errors.
 */
let earlyRuntimeErrorCount = 0;


// ============================================================
// 5. GENERAL HELPERS
// ============================================================

/**
 * Adds one diagnostic result to the current report.
 *
 * @param {string} section - Diagnostic section.
 * @param {string} name - Check name.
 * @param {"PASS"|"WARNING"|"FAIL"|"SKIPPED"} status - Result status.
 * @param {string} detail - Human-readable result detail.
 * @returns {void}
 */
function addResult(section, name, status, detail) {
    diagnosticResults.push({
        section,
        name,
        status,
        detail,
        timestamp: new Date().toISOString()
    });
}

/**
 * Converts an error into a readable message.
 *
 * @param {*} error - Original error.
 * @returns {string} Error message.
 */
function getErrorMessage(error) {
    return error?.shortMessage ||
        error?.message ||
        String(error || "Unknown error");
}

/**
 * Formats large integer values without converting them to Number.
 *
 * @param {bigint|string|number} value - Value to format.
 * @returns {string} Formatted integer.
 */
function formatInteger(value) {
    try {
        return BigInt(value).toLocaleString("en-US");
    } catch {
        return String(value);
    }
}

/**
 * Updates the diagnostic summary counters.
 *
 * @returns {void}
 */
function updateSummary() {
    const counts = {
        PASS: 0,
        WARNING: 0,
        FAIL: 0,
        SKIPPED: 0
    };

    for (const result of diagnosticResults) {
        counts[result.status] =
            (counts[result.status] || 0) + 1;
    }

    elements.passed.textContent = counts.PASS;
    elements.warnings.textContent = counts.WARNING;
    elements.failed.textContent = counts.FAIL;
    elements.skipped.textContent = counts.SKIPPED;
}

/**
 * Escapes text before inserting it into diagnostic HTML.
 *
 * @param {*} value - Text value.
 * @returns {string} Safe HTML text.
 */
function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

/**
 * Renders all diagnostic results grouped by section.
 *
 * @returns {void}
 */
function renderResults() {
    const grouped = new Map();

    for (const result of diagnosticResults) {
        if (!grouped.has(result.section)) {
            grouped.set(result.section, []);
        }

        grouped.get(result.section).push(result);
    }

    elements.results.innerHTML = "";

    for (const [section, results] of grouped) {
        const card = document.createElement("article");
        card.className = "card";

        const rows = results.map(result => {
            const statusClass = {
                PASS: "pass",
                WARNING: "warning",
                FAIL: "fail",
                SKIPPED: "skip"
            }[result.status] || "";

            return `
                <div class="result">
                    <div class="result-name">
                        <div>${escapeHtml(result.name)}</div>
                        <div class="detail">${escapeHtml(result.detail)}</div>
                    </div>
                    <span class="status ${statusClass}">${escapeHtml(result.status)}</span>
                </div>
            `;
        }).join("");

        card.innerHTML = `
            <h2>${escapeHtml(section)}</h2>
            <p>${results.length} check(s)</p>
            <div class="result-list">${rows}</div>
        `;

        elements.results.appendChild(card);
    }

    updateSummary();
}

/**
 * Adds a result and immediately refreshes the interface.
 *
 * @param {string} section - Diagnostic section.
 * @param {string} name - Check name.
 * @param {"PASS"|"WARNING"|"FAIL"|"SKIPPED"} status - Result status.
 * @param {string} detail - Result detail.
 * @returns {void}
 */
function report(section, name, status, detail) {
    addResult(section, name, status, detail);
    renderResults();
}


// ============================================================
// 6. RPC MANAGER DIAGNOSTIC
// ============================================================

/**
 * Checks RPC endpoint health, active endpoint, chain ID, and block.
 *
 * @async
 * @returns {Promise<void>}
 */
async function runRpcDiagnostic() {
    const section = "RPC Manager";

    try {
        const connected = await Core.RPC.checkRPC();

        if (!connected) {
            report(
                section,
                "RPC connectivity",
                "FAIL",
                "No configured Polygon RPC endpoint passed the health check."
            );

            return;
        }

        report(
            section,
            "RPC connectivity",
            "PASS",
            "At least one configured Polygon RPC endpoint is responding."
        );

        const activeRpc = Core.RPC.getActiveRPC();

        report(
            section,
            "Active RPC endpoint",
            "PASS",
            `${activeRpc.name} · ${activeRpc.url}`
        );

        const blockNumber = await Core.RPC.rpcRequest(
            provider => provider.getBlockNumber()
        );

        report(
            section,
            "Latest block number",
            "PASS",
            `Polygon block ${formatInteger(blockNumber)}.`
        );

        const network = await Core.RPC.rpcRequest(
            provider => provider.getNetwork()
        );

        const actualChainId = Number(network.chainId);

        report(
            section,
            "RPC chain ID",
            actualChainId === Number(NETWORK.CHAIN_ID)
                ? "PASS"
                : "FAIL",
            `Expected ${NETWORK.CHAIN_ID}; received ${actualChainId}.`
        );

    } catch (error) {
        report(
            section,
            "RPC diagnostic",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 7. CONTRACT REGISTRY DIAGNOSTIC
// ============================================================

/**
 * Validates centralized network, token, ABI, and liquidity settings.
 *
 * @returns {void}
 */
function runRegistryDiagnostic() {
    const section = "Contract Registry";

    const chainIdValid =
        Number(NETWORK.CHAIN_ID) === 137 &&
        Number(LIQUIDITY.NETWORK_CHAIN_ID) === 137;

    report(
        section,
        "Polygon network configuration",
        chainIdValid ? "PASS" : "FAIL",
        `Network: ${NETWORK.NAME}; Chain ID: ${NETWORK.CHAIN_ID}.`
    );

    const contracts = getAllContracts();

    report(
        section,
        "Registered ERC-20 contracts",
        contracts.length >= 2 ? "PASS" : "WARNING",
        `${contracts.map(contract => contract.id).join(", ") || "No contracts registered"}.`
    );

    for (const tokenName of ["JJS", "USDT0"]) {
        const token = CONTRACTS[tokenName];

        const valid = Boolean(
            token &&
            isAddress(token.address) &&
            Number.isInteger(Number(token.decimals))
        );

        report(
            section,
            `${tokenName} registry entry`,
            valid ? "PASS" : "FAIL",
            valid
                ? `${token.address} · ${token.decimals} decimals.`
                : "Token entry, address, or decimals are invalid."
        );
    }

    report(
        section,
        "Native token configuration",
        NATIVE_TOKEN?.symbol === "POL" ? "PASS" : "WARNING",
        `${NATIVE_TOKEN?.name || "Unknown"} (${NATIVE_TOKEN?.symbol || "?"}), ${NATIVE_TOKEN?.decimals ?? "?"} decimals.`
    );

    const liquidityValid = Boolean(
        LIQUIDITY.POOL_MANAGER &&
        isAddress(LIQUIDITY.POOL_MANAGER) &&
        LIQUIDITY.RESERVES_LENS &&
        isAddress(LIQUIDITY.RESERVES_LENS) &&
        /^0x[a-fA-F0-9]{64}$/.test(
            LIQUIDITY.EXPECTED_POOL_ID || ""
        ) &&
        ABIS.UNISWAP_V4_RESERVES_LENS?.length
    );

    report(
        section,
        "Uniswap V4 configuration",
        liquidityValid ? "PASS" : "FAIL",
        liquidityValid
            ? `Pool ID ${LIQUIDITY.EXPECTED_POOL_ID}; Pool Manager and Reserves Lens addresses are configured.`
            : "Pool ID, contract address, or Reserves Lens ABI is missing or invalid."
    );

    const registeredJjs = isRegisteredContract(
        CONTRACTS.JJS?.address
    );

    report(
        section,
        "Registered address lookup",
        registeredJjs ? "PASS" : "FAIL",
        registeredJjs
            ? "JJS address is recognized by the Contract Registry."
            : "JJS address lookup failed."
    );
}


// ============================================================
// 8. WALLET MANAGER DIAGNOSTIC
// ============================================================

/**
 * Reads the current AppKit wallet state without opening any modal.
 *
 * @returns {void}
 */
function runWalletDiagnostic() {
    const section = "Wallet Manager";

    try {
        const walletInfo = Core.Wallet.getWalletInfo();
        const status = Core.Wallet.getConnectionStatus();

        report(
            section,
            "AppKit state access",
            "PASS",
            "Wallet Manager successfully read the shared AppKit state."
        );

        report(
            section,
            "Wallet connection",
            status.connected ? "PASS" : "WARNING",
            status.connected
                ? `Connected: ${walletInfo.shortAddress || status.address}.`
                : "No wallet is currently connected. Wallet-dependent checks will be skipped."
        );

        if (status.connected) {
            report(
                section,
                "Wallet address",
                isAddress(status.address) ? "PASS" : "FAIL",
                status.address || "Connected wallet address is invalid."
            );

            report(
                section,
                "Active wallet network",
                status.isPolygon ? "PASS" : "WARNING",
                `Active Chain ID: ${status.chainId ?? "Unavailable"}; expected ${NETWORK.CHAIN_ID}.`
            );

        } else {
            report(
                section,
                "Wallet address",
                "SKIPPED",
                "Connect a wallet manually if wallet-specific diagnostics are needed."
            );

            report(
                section,
                "Active wallet network",
                "SKIPPED",
                "No connected wallet network is available."
            );
        }

    } catch (error) {
        report(
            section,
            "Wallet state access",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 9. TOKEN MANAGER DIAGNOSTIC
// ============================================================

/**
 * Reads token metadata, total supply, and wallet balances
 * through Data Manager.
 *
 * @async
 * @returns {Promise<void>}
 */
async function runTokenDiagnostic() {
    const section = "Token Manager";

    for (const tokenName of ["JJS", "USDT0", "POL"]) {
        try {
            const details = await Core.Data.loadTokenDetails(
                tokenName
            );

            report(
                section,
                `${tokenName} metadata`,
                "PASS",
                `${details.name} (${details.symbol}) · ${details.decimals} decimals.`
            );

        } catch (error) {
            report(
                section,
                `${tokenName} metadata`,
                "FAIL",
                getErrorMessage(error)
            );
        }
    }

    for (const tokenName of ["JJS", "USDT0"]) {
        try {
            const supply = await Core.Data.loadTotalSupply(
                tokenName
            );

            report(
                section,
                `${tokenName} total supply`,
                "PASS",
                `${supply.formatted} ${CONTRACTS[tokenName].symbol}.`
            );

        } catch (error) {
            report(
                section,
                `${tokenName} total supply`,
                "FAIL",
                getErrorMessage(error)
            );
        }
    }

    const walletStatus = Core.Wallet.getConnectionStatus();

    if (!walletStatus.connected) {
        report(
            section,
            "Wallet asset balances",
            "SKIPPED",
            "No connected wallet. Token metadata and total supply checks were still performed."
        );

        return;
    }

    try {
        const walletResult = await Core.Data.loadWalletData(
            walletStatus.address
        );

        const balances = walletResult.balances;

        for (const tokenName of ["JJS", "POL", "USDT0"]) {
            const balance = balances[tokenName];

            report(
                section,
                `${tokenName} wallet balance`,
                balance && !balance.error ? "PASS" : "WARNING",
                balance?.error ||
                    `${balance.formatted} ${balance.symbol}.`
            );
        }

    } catch (error) {
        report(
            section,
            "Wallet asset balances",
            "WARNING",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 10. DATA MANAGER DIAGNOSTIC
// ============================================================

/**
 * Inspects the centralized in-memory cache.
 *
 * Does not clear or directly modify cached data.
 *
 * @returns {void}
 */
function runDataDiagnostic() {
    const section = "Data Manager";

    try {
        const cache = Core.Data.getCachedData();

        const cacheAvailable = Boolean(
            cache &&
            typeof cache === "object"
        );

        report(
            section,
            "Data store access",
            cacheAvailable ? "PASS" : "FAIL",
            cacheAvailable
                ? "Data Manager cache object is accessible."
                : "Data Manager cache object is unavailable."
        );

        report(
            section,
            "Loading state",
            "PASS",
            Core.Data.isDataLoading()
                ? "A wallet data request is currently loading."
                : "No wallet data request is currently loading."
        );

        const hasBalances = Boolean(cache?.balances);

        report(
            section,
            "Cached balances",
            hasBalances ? "PASS" : "WARNING",
            hasBalances
                ? "Cached wallet balances are available."
                : "No wallet balance cache is currently populated."
        );

        const metadataCount = Object.keys(
            cache?.tokenDetails || {}
        ).length;

        report(
            section,
            "Cached token metadata",
            metadataCount > 0 ? "PASS" : "WARNING",
            `${metadataCount} token metadata item(s) cached.`
        );

        const supplyCount = Object.keys(
            cache?.totalSupply || {}
        ).length;

        report(
            section,
            "Cached total supply",
            supplyCount > 0 ? "PASS" : "WARNING",
            `${supplyCount} token total supply item(s) cached.`
        );

        const lastUpdated = Core.Data.getLastUpdated();

        report(
            section,
            "Last data update",
            lastUpdated ? "PASS" : "WARNING",
            lastUpdated
                ? new Date(lastUpdated).toLocaleString()
                : "No successful wallet data update timestamp."
        );

    } catch (error) {
        report(
            section,
            "Data Manager access",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 11. ERROR MANAGER DIAGNOSTIC
// ============================================================

/**
 * Tests error classification with local simulated errors only.
 *
 * @returns {void}
 */
function runErrorDiagnostic() {
    const section = "Error Manager";

    const tests = [
        {
            name: "RPC error classification",
            error: new Error("RPC request timed out"),
            expected: Core.Error.ERROR_TYPES.RPC
        },
        {
            name: "User rejection classification",
            error: Object.assign(
                new Error("User rejected request"),
                { code: 4001 }
            ),
            expected: Core.Error.ERROR_TYPES.USER_REJECTED
        },
        {
            name: "Contract error classification",
            error: new Error("execution reverted"),
            expected: Core.Error.ERROR_TYPES.CONTRACT
        },
        {
            name: "Insufficient funds classification",
            error: new Error("insufficient funds"),
            expected: Core.Error.ERROR_TYPES.INSUFFICIENT_FUNDS
        }
    ];

    for (const test of tests) {
        try {
            const actual = Core.Error.classifyError(test.error);
            const passed = actual === test.expected;

            report(
                section,
                test.name,
                passed ? "PASS" : "WARNING",
                `Expected ${test.expected}; received ${actual}.`
            );

        } catch (error) {
            report(
                section,
                test.name,
                "FAIL",
                getErrorMessage(error)
            );
        }
    }

    try {
        const normalized = Core.Error.normalizeError(
            new Error("RPC request timed out")
        );

        const valid = Boolean(
            normalized &&
            normalized.type &&
            normalized.message &&
            normalized.timestamp
        );

        report(
            section,
            "Error normalization",
            valid ? "PASS" : "FAIL",
            valid
                ? "Normalized error structure is available."
                : "Normalized error structure is incomplete."
        );

    } catch (error) {
        report(
            section,
            "Error normalization",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 12. RUNTIME ERROR DIAGNOSTIC
// ============================================================

/**
 * Reads runtime error history and reports captured errors.
 *
 * @returns {void}
 */
function runRuntimeErrorDiagnostic() {
    const section = "Runtime Error Monitor";

    try {
        globalErrorCaptureActive =
            Core.Error.isGlobalErrorCaptureActive();

        report(
            section,
            "Global error capture",
            globalErrorCaptureActive ? "PASS" : "FAIL",
            globalErrorCaptureActive
                ? "Global error and unhandled rejection listeners are active."
                : "Global error capture is not active."
        );

        report(
            section,
            "Early error capture",
            earlyRuntimeErrorCount > 0 ? "WARNING" : "PASS",
            earlyRuntimeErrorCount > 0
                ? `${earlyRuntimeErrorCount} early error record(s) imported from HTML.`
                : "No early HTML errors were recorded."
        );

        const history = Core.Error.getErrorHistory();

        report(
            section,
            "Runtime error history",
            history.length === 0 ? "PASS" : "WARNING",
            history.length === 0
                ? "No runtime errors have been captured."
                : `${history.length} runtime error record(s) captured.`
        );

        for (const error of history) {
            const source = error.source || {};

            const location = source.file
                ? `${source.file}:${source.line || 0}:${source.column || 0}`
                : "Source location unavailable";

            const timestamp = error.timestamp
                ? new Date(error.timestamp).toLocaleString()
                : "Unknown";

            const details = [
                `Origin: ${error.origin || "unknown"}`,
                `Message: ${error.message || "Unknown error"}`,
                `Location: ${location}`,
                `Time: ${timestamp}`
            ];

            if (error.code !== undefined && error.code !== null) {
                details.push(`Code: ${error.code}`);
            }

            if (error.stack) {
                details.push(`Stack: ${error.stack}`);
            }

            report(
                section,
                `${error.type || "runtime"} · ${error.name || "Error"}`,
                "WARNING",
                details.join(" · ")
            );
        }

    } catch (error) {
        report(
            section,
            "Runtime error history access",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 13. TRANSACTION PROVIDER SYNCHRONIZATION
// ============================================================

/**
 * Extracts an EIP-1193 provider from AppKit provider data.
 *
 * @param {*} providers - AppKit provider collection.
 * @returns {object|null} EVM provider or null.
 */
function getEvmProvider(providers) {
    if (!providers) {
        return null;
    }

    if (typeof providers.request === "function") {
        return providers;
    }

    const evmProvider = providers.eip155;

    if (!evmProvider) {
        return null;
    }

    if (typeof evmProvider.request === "function") {
        return evmProvider;
    }

    if (
        evmProvider.provider &&
        typeof evmProvider.provider.request === "function"
    ) {
        return evmProvider.provider;
    }

    if (
        evmProvider.walletProvider &&
        typeof evmProvider.walletProvider.request === "function"
    ) {
        return evmProvider.walletProvider;
    }

    return null;
}

/**
 * Synchronizes an existing AppKit provider with Transaction Manager.
 *
 * @param {*} providers - AppKit provider collection.
 * @returns {void}
 */
function syncTransactionProvider(providers) {
    const provider = getEvmProvider(providers);

    if (provider) {
        try {
            Core.Transaction.setWalletProvider(provider);

            console.info(
                "[JosJis] Diagnostic transaction provider synchronized."
            );

        } catch (error) {
            console.error(
                "[JosJis] Diagnostic provider synchronization failed:",
                error
            );
        }

        return;
    }

    if (!Core.Wallet.getAddress()) {
        Core.Transaction.clearWalletSession();

        console.info(
            "[JosJis] Diagnostic transaction provider session cleared."
        );

    } else {
        console.warn(
            "[JosJis] AppKit provider update did not contain an EVM provider."
        );
    }
}

/**
 * Retrieves the initial provider from the shared AppKit instance.
 *
 * @async
 * @returns {Promise<void>}
 */
async function syncInitialTransactionProvider() {
    const requestSequence = ++providerSyncSequence;
    const connectedAddress = Core.Wallet.getAddress();

    if (!connectedAddress) {
        Core.Transaction.clearWalletSession();
        return;
    }

    const appKit = Core.Wallet.modal;

    if (typeof appKit?.getWalletProvider !== "function") {
        console.warn(
            "[JosJis] AppKit getWalletProvider method is unavailable. Waiting for provider subscription."
        );

        return;
    }

    try {
        const provider = await appKit.getWalletProvider();

        if (requestSequence !== providerSyncSequence) {
            return;
        }

        if (!Core.Wallet.getAddress()) {
            Core.Transaction.clearWalletSession();
            return;
        }

        if (provider) {
            syncTransactionProvider(provider);

        } else {
            console.warn(
                "[JosJis] AppKit has not returned a wallet provider yet."
            );
        }

    } catch (error) {
        console.warn(
            "[JosJis] Initial diagnostic provider synchronization unavailable:",
            error
        );
    }
}

/**
 * Registers the AppKit provider listener for this page.
 *
 * @returns {void}
 */
function initializeTransactionProviderListener() {
    try {
        Core.Wallet.subscribeProviders(providers => {
            syncTransactionProvider(providers);
        });

        console.info(
            "[JosJis] Diagnostic provider listener registered."
        );

    } catch (error) {
        console.error(
            "[JosJis] Unable to register diagnostic provider listener:",
            error
        );
    }
}


// ============================================================
// 14. TRANSACTION MANAGER DIAGNOSTIC
// ============================================================

/**
 * Inspects existing provider readiness only.
 *
 * Does not initialize BrowserProvider or signer.
 *
 * @returns {void}
 */
function runTransactionDiagnostic() {
    const section = "Transaction Manager";

    try {
        const provider = Core.Transaction.getWalletProvider();

        report(
            section,
            "Configured wallet provider",
            provider ? "PASS" : "WARNING",
            provider
                ? "A wallet provider is already configured in Transaction Manager."
                : "No transaction provider is currently configured."
        );

        const walletStatus = Core.Wallet.getConnectionStatus();

        if (!walletStatus.connected) {
            report(
                section,
                "Signer readiness",
                "SKIPPED",
                "No connected wallet. Signer initialization was not attempted."
            );

        } else if (!provider) {
            report(
                section,
                "Signer readiness",
                "WARNING",
                "Wallet is connected in AppKit, but Transaction Manager has no configured provider."
            );

        } else {
            report(
                section,
                "Signer readiness",
                "SKIPPED",
                "Signer verification is not automatic because provider initialization may request account access."
            );
        }

        report(
            section,
            "Transaction safety",
            "PASS",
            "No transfer, approval, signature, or transaction method was called."
        );

    } catch (error) {
        report(
            section,
            "Transaction Manager access",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 15. LIQUIDITY DIAGNOSTIC
// ============================================================

/**
 * Reads the configured Uniswap V4 pool through RPC Manager.
 *
 * Uses the explicit ABI function signature to ensure that
 * the intended overloaded function is selected.
 *
 * @async
 * @returns {Promise<void>}
 */
async function runLiquidityDiagnostic() {
    const section = "Liquidity Center";

    try {
        const poolKey = {
            currency0: LIQUIDITY.POOL_KEY.currency0,
            currency1: LIQUIDITY.POOL_KEY.currency1,
            fee: LIQUIDITY.POOL_KEY.fee,
            tickSpacing: LIQUIDITY.POOL_KEY.tickSpacing,
            hooks: LIQUIDITY.POOL_KEY.hooks
        };

        const expectedPoolId = LIQUIDITY.EXPECTED_POOL_ID;

        const validPoolId =
            /^0x[a-fA-F0-9]{64}$/.test(expectedPoolId || "");

        if (!validPoolId) {
            throw new Error(
                "The configured Uniswap V4 Pool ID is not a valid bytes32 value."
            );
        }

        if (
            !isAddress(LIQUIDITY.RESERVES_LENS) ||
            !isAddress(LIQUIDITY.POOL_MANAGER)
        ) {
            throw new Error(
                "The configured Reserve Lens or Pool Manager address is invalid."
            );
        }

        if (
            !isAddress(poolKey.currency0) ||
            !isAddress(poolKey.currency1) ||
            !isAddress(poolKey.hooks)
        ) {
            throw new Error(
                "The configured Uniswap V4 Pool Key contains an invalid address."
            );
        }

        const audit = await Core.RPC.rpcRequest(async provider => {
            const network = await provider.getNetwork();

            if (
                Number(network.chainId) !==
                Number(NETWORK.CHAIN_ID)
            ) {
                throw new Error(
                    `Wrong network. Expected ${NETWORK.CHAIN_ID}, received ${network.chainId}.`
                );
            }

            const readOnlyLens = new Contract(
                LIQUIDITY.RESERVES_LENS,
                ABIS.UNISWAP_V4_RESERVES_LENS,
                provider
            );

            const functionSignature =
                "getPoolTVL(address,(address,address,uint24,int24,address))";

            return await readOnlyLens[functionSignature](
                LIQUIDITY.POOL_MANAGER,
                poolKey
            );
        });

        if (!audit) {
            throw new Error(
                "Reserve Lens returned an empty result."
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

        const missingFields = requiredFields.filter(
            field =>
                audit[field] === undefined ||
                audit[field] === null
        );

        if (missingFields.length > 0) {
            throw new Error(
                "Reserve Lens returned incomplete data: " +
                missingFields.join(", ")
            );
        }

        report(
            section,
            "Reserves Lens read",
            "PASS",
            `Read-only getPoolTVL call completed at block ${audit.blockNumber.toString()}.`
        );

        report(
            section,
            "Pool ID configuration",
            "PASS",
            `Configured Pool ID format: valid bytes32. ${expectedPoolId}`
        );

        const hasActivePrice =
            BigInt(audit.sqrtPriceX96) > 0n;

        report(
            section,
            "Pool state",
            hasActivePrice ? "PASS" : "WARNING",
            `Tick ${audit.tick.toString()} · Active liquidity ${audit.activeLiquidity.toString()}.`
        );

        report(
            section,
            "Custom accounting",
            audit.hasCustomAccounting ? "WARNING" : "PASS",
            audit.hasCustomAccounting
                ? "Pool reports custom accounting."
                : "Pool reports no custom accounting."
        );

    } catch (error) {
        console.error(
            "[JosJis] Liquidity diagnostic failed:",
            error
        );

        report(
            section,
            "Uniswap V4 pool read",
            "FAIL",
            getErrorMessage(error)
        );
    }
}


// ============================================================
// 16. STAKING DIAGNOSTIC
// ============================================================

/**
 * Keeps staking verification skipped until its address and read ABI
 * are exposed through the centralized Contract Registry.
 *
 * @returns {void}
 */
function runStakingDiagnostic() {
    report(
        "Staking",
        "Staking contract read",
        "SKIPPED",
        "No staking contract entry or staking read ABI is currently exported by Contract Registry. No duplicate address is hardcoded here."
    );
}


// ============================================================
// 17. REPORT EXPORT
// ============================================================

/**
 * Builds a plain-text diagnostic report.
 *
 * @returns {string} Diagnostic report.
 */
function buildReport() {
    const counts = {
        PASS: 0,
        WARNING: 0,
        FAIL: 0,
        SKIPPED: 0
    };

    for (const result of diagnosticResults) {
        counts[result.status] += 1;
    }

    const runtimeHistory = Core.Error.getErrorHistory();

    const lines = [
        "JOSJIS SYSTEM DIAGNOSTIC",
        `Generated: ${new Date().toISOString()}`,
        `Network: ${NETWORK.NAME} (${NETWORK.CHAIN_ID})`,
        "",
        `PASS: ${counts.PASS}`,
        `WARNING: ${counts.WARNING}`,
        `FAIL: ${counts.FAIL}`,
        `SKIPPED: ${counts.SKIPPED}`,
        "",
        "RUNTIME MONITOR",
        `Global Error Capture: ${
            Core.Error.isGlobalErrorCaptureActive()
                ? "ACTIVE"
                : "INACTIVE"
        }`,
        `Early Errors Imported: ${earlyRuntimeErrorCount}`,
        `Runtime Error History: ${runtimeHistory.length}`,
        "",
        "DETAILS"
    ];

    for (const result of diagnosticResults) {
        lines.push(
            `[${result.status}] ${result.section} — ${result.name}`,
            `  ${result.detail}`
        );
    }

    return lines.join("\n");
}


// ============================================================
// 18. RUN ALL DIAGNOSTICS
// ============================================================

/**
 * Runs all diagnostic sections in a predictable sequence.
 *
 * @async
 * @returns {Promise<void>}
 */
async function runAllDiagnostics() {
    if (elements.runButton.disabled) {
        return;
    }

    diagnosticResults.length = 0;
    renderResults();

    elements.runButton.disabled = true;
    elements.copyButton.disabled = true;

    elements.runState.textContent =
        "Running read-only diagnostic checks...";

    try {
        await runRpcDiagnostic();

        runRegistryDiagnostic();

        runWalletDiagnostic();

        await runTokenDiagnostic();

        runDataDiagnostic();

        runErrorDiagnostic();

        earlyRuntimeErrorCount =
            importEarlyRuntimeErrors();

        runRuntimeErrorDiagnostic();

        await syncInitialTransactionProvider();

        runTransactionDiagnostic();

        await runLiquidityDiagnostic();

        runStakingDiagnostic();

        // Refresh runtime history after all diagnostic operations.
        runRuntimeErrorDiagnostic();

        const failed = diagnosticResults.filter(
            result => result.status === "FAIL"
        ).length;

        elements.runState.textContent = failed === 0
            ? "Diagnostic completed. Review warnings and skipped checks."
            : `Diagnostic completed with ${failed} failed check(s).`;

    } catch (error) {
        report(
            "System",
            "Unexpected diagnostic error",
            "FAIL",
            getErrorMessage(error)
        );

        elements.runState.textContent =
            "Diagnostic completed with an unexpected error.";

    } finally {
        elements.runButton.disabled = false;

        elements.copyButton.disabled =
            diagnosticResults.length === 0;

        updateSummary();
    }
}


// ============================================================
// 19. INITIALIZE PROVIDER LISTENER
// ============================================================

// Register the listener before diagnostic checks begin.
initializeTransactionProviderListener();


// ============================================================
// 20. EVENT LISTENERS
// ============================================================

/**
 * Starts the complete diagnostic sequence when requested.
 */
elements.runButton.addEventListener(
    "click",
    runAllDiagnostics
);

/**
 * Copies the current diagnostic report to the clipboard.
 */
elements.copyButton.addEventListener(
    "click",
    async () => {
        const reportText = buildReport();

        try {
            await navigator.clipboard.writeText(reportText);

            elements.runState.textContent =
                "Diagnostic report copied.";

        } catch {
            elements.runState.textContent =
                "Clipboard unavailable. Please use a secure HTTPS page and try again.";
        }
    }
);

// Disable report export until diagnostic results are available.
elements.copyButton.disabled = true;
