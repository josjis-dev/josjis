
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: SYSTEM DIAGNOSTIC
 * FILE: assets/js/diagnostic/system-diagnostic.js
 * ============================================================
 *
 * PURPOSE:
 * Runs read-only health checks across josjis Core.
 *
 * SECURITY:
 * - Does not connect a wallet.
 * - Does not request signatures.
 * - Does not send transactions.
 * - Does not approve tokens.
 * - Does not initialize a signer.
 * - Does not modify Transaction Manager sessions.
 * - Does not clear application caches.
 * - Does not collect private wallet information.
 * ============================================================
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "https://code.josjis.dev/config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency source is missing from central configuration."
    );
}

const {
    Contract,
    isAddress,
    AbiCoder,
    keccak256
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

if (
    typeof Contract !== "function" ||
    typeof isAddress !== "function" ||
    typeof keccak256 !== "function"
) {
    throw new Error(
        "Required Ethers.js functions are unavailable."
    );
}

// ============================================================
// 2. CORE
// ============================================================

import * as Core from "https://code.josjis.dev/core/index.js";

const {
    NETWORK,
    CONTRACTS,
    SMART_CONTRACTS,
    LIQUIDITY,
    ABIS,
    NATIVE_TOKEN,
    getAllContracts,
    isRegisteredContract
} = Core.Registry;

// ============================================================
// 3. DOM REFERENCES
// ============================================================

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

const requiredElements = Object.entries(elements)
    .filter(([, element]) => !element)
    .map(([name]) => name);

if (requiredElements.length > 0) {
    throw new Error(
        `Diagnostic HTML elements are missing: ${requiredElements.join(", ")}.`
    );
}

// ============================================================
// 4. DIAGNOSTIC STATE
// ============================================================

const diagnosticResults = [];

let globalErrorCaptureActive = false;
let earlyRuntimeErrorCount = 0;
let diagnosticRunning = false;

// ============================================================
// 5. GENERAL HELPERS
// ============================================================

function getErrorMessage(error) {
    return (
        error?.shortMessage ||
        error?.message ||
        String(error || "Unknown error")
    );
}

function formatInteger(value) {
    try {
        return BigInt(value).toLocaleString("en-US");
    } catch {
        return String(value);
    }
}

function addResult(section, name, status, detail) {
    diagnosticResults.push({
        section,
        name,
        status,
        detail: String(detail ?? ""),
        timestamp: new Date().toISOString()
    });
}

function getResultCounts() {
    const counts = {
        PASS: 0,
        WARNING: 0,
        FAIL: 0,
        SKIPPED: 0
    };

    for (const result of diagnosticResults) {
        if (Object.hasOwn(counts, result.status)) {
            counts[result.status]++;
        }
    }

    return counts;
}

function isValidBytes32(value) {
    return (
        typeof value === "string" &&
        /^0x[a-fA-F0-9]{64}$/.test(value)
    );
}

// ============================================================
// 6. RESULT RENDERING
// ============================================================

function updateSummary() {
    const counts = getResultCounts();

    elements.passed.textContent = counts.PASS;
    elements.warnings.textContent = counts.WARNING;
    elements.failed.textContent = counts.FAIL;
    elements.skipped.textContent = counts.SKIPPED;
}

function renderResults() {
    const grouped = new Map();

    for (const result of diagnosticResults) {
        if (!grouped.has(result.section)) {
            grouped.set(result.section, []);
        }

        grouped.get(result.section).push(result);
    }

    elements.results.replaceChildren();

    for (const [section, results] of grouped) {
        const card = document.createElement("article");
        card.className = "card";

        const heading = document.createElement("h2");
        heading.textContent = section;

        const description = document.createElement("p");
        description.textContent =
            `${results.length} check(s)`;

        const list = document.createElement("div");
        list.className = "result-list";

        for (const result of results) {
            const row = document.createElement("div");
            row.className = "result";

            const nameContainer = document.createElement("div");
            nameContainer.className = "result-name";

            const name = document.createElement("div");
            name.textContent = result.name;

            const detail = document.createElement("div");
            detail.className = "detail";
            detail.textContent = result.detail;

            const status = document.createElement("span");
            status.className = "status";

            const statusClasses = {
                PASS: "pass",
                WARNING: "warning",
                FAIL: "fail",
                SKIPPED: "skip"
            };

            status.classList.add(
                statusClasses[result.status] || "skip"
            );

            status.textContent = result.status;

            nameContainer.append(name, detail);
            row.append(nameContainer, status);
            list.appendChild(row);
        }

        card.append(heading, description, list);
        elements.results.appendChild(card);
    }

    updateSummary();
}

function report(section, name, status, detail) {
    addResult(section, name, status, detail);
    renderResults();
}

function reportError(section, name, error) {
    report(
        section,
        name,
        "FAIL",
        getErrorMessage(error)
    );
}

// ============================================================
// 7. RPC MANAGER DIAGNOSTIC
// ============================================================

async function runRpcDiagnostic() {
    const section = "RPC Manager";

    try {
        const connected = await Core.RPC.checkRPC();

        if (!connected) {
            report(
                section,
                "RPC connectivity",
                "FAIL",
                "No configured RPC endpoint passed the network health check."
            );

            const endpoints = Core.RPC.getRPCList();

            for (const endpoint of endpoints) {
                report(
                    section,
                    `${endpoint.name} endpoint`,
                    "FAIL",
                    `Health check failed. Failures: ${endpoint.failures}.`
                );
            }

            return;
        }

        report(
            section,
            "RPC connectivity",
            "PASS",
            "At least one configured RPC endpoint is responding."
        );

        const activeRpc = Core.RPC.getActiveRPC();

        if (activeRpc) {
            report(
                section,
                "Active RPC endpoint",
                "PASS",
                `${activeRpc.name} · ${activeRpc.url}`
            );
        }

        const endpoints = Core.RPC.getRPCList();

        for (const endpoint of endpoints) {
            report(
                section,
                `${endpoint.name} endpoint`,
                endpoint.healthy === false
                    ? "WARNING"
                    : endpoint.healthy === true
                        ? "PASS"
                        : "SKIPPED",
                `Priority: ${endpoint.priority}; failures: ${endpoint.failures}; active: ${endpoint.active}.`
            );
        }

        const blockNumber = await Core.RPC.rpcRequest(
            provider => provider.getBlockNumber()
        );

        report(
            section,
            "Latest block number",
            "PASS",
            `Block ${formatInteger(blockNumber)}.`
        );

        const network = await Core.RPC.rpcRequest(
            provider => provider.getNetwork()
        );

        const actualChainId = Number(network.chainId);
        const expectedChainId = Number(NETWORK.CHAIN_ID);

        report(
            section,
            "RPC chain ID",
            actualChainId === expectedChainId
                ? "PASS"
                : "FAIL",
            `Expected ${expectedChainId}; received ${actualChainId}.`
        );

    } catch (error) {
        reportError(
            section,
            "RPC diagnostic",
            error
        );
    }
}

// ============================================================
// 8. CONTRACT REGISTRY DIAGNOSTIC
// ============================================================

function runRegistryDiagnostic() {
    const section = "Contract Registry";

    try {
        const configuredChainId = Number(
            NETWORK.CHAIN_ID
        );

        const liquidityChainId = Number(
            LIQUIDITY.NETWORK_CHAIN_ID
        );

        const chainValid =
            Number.isSafeInteger(configuredChainId) &&
            configuredChainId > 0 &&
            liquidityChainId === configuredChainId;

        report(
            section,
            "Network configuration",
            chainValid ? "PASS" : "FAIL",
            `Network: ${NETWORK.NAME}; Chain ID: ${configuredChainId}; Liquidity Chain ID: ${liquidityChainId}.`
        );

        const contracts = getAllContracts();

        report(
            section,
            "ERC-20 contract registry",
            contracts.length > 0 ? "PASS" : "FAIL",
            `${contracts.length} registered token contract(s): ${contracts.map(item => item.id).join(", ") || "None"}.`
        );

        for (const tokenName of Object.keys(CONTRACTS)) {
            const token = CONTRACTS[tokenName];

            const valid = Boolean(
                token &&
                isAddress(token.address) &&
                Number.isInteger(token.decimals) &&
                token.decimals >= 0 &&
                token.decimals <= 255
            );

            report(
                section,
                `${tokenName} registry entry`,
                valid ? "PASS" : "FAIL",
                valid
                    ? `${token.address}; ${token.decimals} decimals.`
                    : "Token address or decimal configuration is invalid."
            );
        }

        const nativeValid = Boolean(
            NATIVE_TOKEN?.symbol === NETWORK.SYMBOL &&
            Number.isInteger(NATIVE_TOKEN?.decimals)
        );

        report(
            section,
            "Native token configuration",
            nativeValid ? "PASS" : "FAIL",
            `${NATIVE_TOKEN?.name || "Unknown"} (${NATIVE_TOKEN?.symbol || "Unknown"}); ${NATIVE_TOKEN?.decimals ?? "Unknown"} decimals.`
        );

        const stakingContract =
            SMART_CONTRACTS.JJS_STAKING;

        const stakingAddressValid = Boolean(
            stakingContract?.address &&
            isAddress(stakingContract.address)
        );

        report(
            section,
            "Staking contract registry",
            stakingAddressValid ? "PASS" : "FAIL",
            stakingAddressValid
                ? stakingContract.address
                : "Staking contract address is missing or invalid."
        );

        const liquidityValid = Boolean(
            isAddress(LIQUIDITY.POOL_MANAGER) &&
            isAddress(LIQUIDITY.RESERVES_LENS) &&
            isValidBytes32(LIQUIDITY.EXPECTED_POOL_ID) &&
            Array.isArray(
                ABIS.UNISWAP_V4_RESERVES_LENS
            ) &&
            ABIS.UNISWAP_V4_RESERVES_LENS.length > 0
        );

        report(
            section,
            "Uniswap V4 registry",
            liquidityValid ? "PASS" : "FAIL",
            liquidityValid
                ? "Pool Manager, Reserves Lens, Pool ID, and ABI are configured."
                : "One or more Uniswap V4 registry values are invalid."
        );

        const registeredJjs = isRegisteredContract(
            CONTRACTS.JJS?.address
        );

        report(
            section,
            "JJS address lookup",
            registeredJjs ? "PASS" : "FAIL",
            registeredJjs
                ? "JJS address is recognized by Contract Registry."
                : "JJS address lookup failed."
        );

    } catch (error) {
        reportError(
            section,
            "Registry validation",
            error
        );
    }
}

// ============================================================
// 9. WALLET MANAGER DIAGNOSTIC
// ============================================================

function runWalletDiagnostic() {
    const section = "Wallet Manager";

    try {
        const status = Core.Wallet.getConnectionStatus();
        const snapshot = Core.Wallet.getSessionSnapshot();

        report(
            section,
            "AppKit state access",
            "PASS",
            "Wallet Manager successfully read the shared AppKit session."
        );

        report(
            section,
            "Wallet connection",
            status.connected ? "PASS" : "WARNING",
            status.connected
                ? "A wallet is currently connected."
                : "No wallet is connected. Wallet-dependent checks will be skipped."
        );

        if (!status.connected) {
            report(
                section,
                "Wallet address",
                "SKIPPED",
                "No connected wallet address is available."
            );

            report(
                section,
                "Wallet network",
                "SKIPPED",
                "No connected wallet network is available."
            );

            return;
        }

        const validAddress = isAddress(status.address);

        report(
            section,
            "Wallet address",
            validAddress ? "PASS" : "FAIL",
            validAddress
                ? `${status.address.slice(0, 8)}...${status.address.slice(-6)}`
                : "Connected wallet address is invalid."
        );

        report(
            section,
            "Wallet network",
            status.isPolygon ? "PASS" : "WARNING",
            `Active Chain ID: ${status.chainId ?? "Unavailable"}; expected ${NETWORK.CHAIN_ID}.`
        );

        report(
            section,
            "Wallet readiness",
            snapshot.ready ? "PASS" : "WARNING",
            snapshot.ready
                ? "Wallet is connected to the configured network."
                : "Wallet is connected but not ready for network-dependent operations."
        );

    } catch (error) {
        reportError(
            section,
            "Wallet state access",
            error
        );
    }
}

// ============================================================
// 10. TOKEN MANAGER DIAGNOSTIC
// ============================================================

async function runTokenDiagnostic() {
    const section = "Token Manager";

    const tokenNames = [
        ...Object.keys(CONTRACTS),
        NATIVE_TOKEN.registryName
    ];

    for (const tokenName of tokenNames) {
        try {
            const details = await Core.Data.loadTokenDetails(
                tokenName
            );

            const valid = Boolean(
                details &&
                typeof details.name === "string" &&
                typeof details.symbol === "string" &&
                Number.isInteger(details.decimals)
            );

            report(
                section,
                `${tokenName} metadata`,
                valid ? "PASS" : "FAIL",
                valid
                    ? `${details.name} (${details.symbol}); ${details.decimals} decimals.`
                    : "Token metadata is incomplete."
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

    for (const tokenName of Object.keys(CONTRACTS)) {
        try {
            const supply = await Core.Data.loadTotalSupply(
                tokenName
            );

            const valid = Boolean(
                supply &&
                supply.raw !== undefined &&
                typeof supply.formatted === "string"
            );

            report(
                section,
                `${tokenName} total supply`,
                valid ? "PASS" : "FAIL",
                valid
                    ? `${supply.formatted} ${CONTRACTS[tokenName].symbol}.`
                    : "Total supply result is incomplete."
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

    let walletStatus;

    try {
        walletStatus = Core.Wallet.getConnectionStatus();
    } catch (error) {
        report(
            section,
            "Wallet balances",
            "SKIPPED",
            getErrorMessage(error)
        );

        return;
    }

    if (!walletStatus.connected) {
        report(
            section,
            "Wallet balances",
            "SKIPPED",
            "No wallet is connected. No wallet connection was requested."
        );

        return;
    }

    try {
        const walletResult = await Core.Data.loadWalletData(
            walletStatus.address
        );

        const balances = walletResult?.balances;

        if (!balances || typeof balances !== "object") {
            throw new Error(
                "Wallet balance data is unavailable."
            );
        }

        for (const tokenName of tokenNames) {
            const balance = balances[tokenName];

            if (!balance || balance.error) {
                report(
                    section,
                    `${tokenName} wallet balance`,
                    "WARNING",
                    balance?.error || "Balance data is unavailable."
                );

                continue;
            }

            report(
                section,
                `${tokenName} wallet balance`,
                "PASS",
                `${balance.formatted} ${balance.symbol || tokenName}.`
            );
        }

    } catch (error) {
        report(
            section,
            "Wallet balance retrieval",
            "WARNING",
            getErrorMessage(error)
        );
    }
}

// ============================================================
// 11. DATA MANAGER DIAGNOSTIC
// ============================================================

function runDataDiagnostic() {
    const section = "Data Manager";

    try {
        const cache = Core.Data.getCachedData();

        const cacheAvailable = Boolean(
            cache &&
            typeof cache === "object" &&
            !Array.isArray(cache)
        );

        report(
            section,
            "Data store access",
            cacheAvailable ? "PASS" : "FAIL",
            cacheAvailable
                ? "Data Manager returned a valid cache object."
                : "Data Manager cache object is unavailable."
        );

        if (!cacheAvailable) {
            return;
        }

        report(
            section,
            "Loading state",
            "PASS",
            Core.Data.isDataLoading()
                ? "A wallet data request is currently running."
                : "No wallet data request is currently running."
        );

        const balanceCount = Object.keys(
            cache.balances || {}
        ).length;

        report(
            section,
            "Cached wallet balances",
            balanceCount > 0 ? "PASS" : "SKIPPED",
            balanceCount > 0
                ? `${balanceCount} cached balance item(s).`
                : "No wallet balances are cached. This is not a system failure."
        );

        const metadataCount = Object.keys(
            cache.tokenDetails || {}
        ).length;

        report(
            section,
            "Cached token metadata",
            metadataCount > 0 ? "PASS" : "SKIPPED",
            metadataCount > 0
                ? `${metadataCount} cached metadata item(s).`
                : "No token metadata has been cached yet."
        );

        const supplyCount = Object.keys(
            cache.totalSupply || {}
        ).length;

        report(
            section,
            "Cached total supply",
            supplyCount > 0 ? "PASS" : "SKIPPED",
            supplyCount > 0
                ? `${supplyCount} cached total supply item(s).`
                : "No total supply data has been cached yet."
        );

        const lastUpdated = Core.Data.getLastUpdated();

        report(
            section,
            "Last data update",
            lastUpdated ? "PASS" : "SKIPPED",
            lastUpdated
                ? new Date(lastUpdated).toLocaleString()
                : "No successful wallet data update has been recorded."
        );

    } catch (error) {
        reportError(
            section,
            "Data Manager access",
            error
        );
    }
}

// ============================================================
// 12. ERROR MANAGER DIAGNOSTIC
// ============================================================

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
            const actual = Core.Error.classifyError(
                test.error
            );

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
        reportError(
            section,
            "Error normalization",
            error
        );
    }
}

// ============================================================
// 13. EARLY RUNTIME ERROR IMPORT
// ============================================================

function importEarlyRuntimeErrors() {
    const buffer = window.__JOSJIS_EARLY_ERRORS__;

    if (!Array.isArray(buffer)) {
        window.__JOSJIS_EARLY_CAPTURE_HANDED_OFF__ = true;
        return 0;
    }

    let importedCount = 0;

    for (const earlyError of buffer) {
        try {
            const source = earlyError.source || {};

            Core.Error.recordRuntimeError({
                type: earlyError.type || "runtime",
                name: earlyError.name || "Error",
                message: earlyError.message || "Unknown early runtime error",
                file: source.file || "",
                line: Number(source.line || 0),
                column: Number(source.column || 0),
                stack: earlyError.stack || "",
                origin: earlyError.origin || "early-html-capture"
            });

            importedCount++;

        } catch (error) {
            console.error(
                "[josjis] Failed to import an early runtime error:",
                error
            );
        }
    }

    buffer.length = 0;

    window.__JOSJIS_EARLY_CAPTURE_HANDED_OFF__ = true;

    return importedCount;
}

// ============================================================
// 14. RUNTIME ERROR MONITOR
// ============================================================

function initializeRuntimeErrorMonitor() {
    try {
        Core.Error.captureGlobalErrors({
            preventDefault: false
        });

        globalErrorCaptureActive =
            Core.Error.isGlobalErrorCaptureActive();

    } catch (error) {
        globalErrorCaptureActive = false;

        console.error(
            "[josjis] Global error capture initialization failed:",
            error
        );
    }
}

function runRuntimeErrorDiagnostic() {
    const section = "Runtime Error Monitor";

    try {
        globalErrorCaptureActive =
            Core.Error.isGlobalErrorCaptureActive();

        report(
            section,
            "Global error capture",
            globalErrorCaptureActive ? "PASS" : "WARNING",
            globalErrorCaptureActive
                ? "Global error and unhandled rejection listeners are active."
                : "Global error capture is not active."
        );

        report(
            section,
            "Early HTML errors",
            earlyRuntimeErrorCount > 0 ? "WARNING" : "PASS",
            earlyRuntimeErrorCount > 0
                ? `${earlyRuntimeErrorCount} early error record(s) imported.`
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

            report(
                section,
                `${error.type || "runtime"} · ${error.name || "Error"}`,
                "WARNING",
                details.join(" · ")
            );
        }

    } catch (error) {
        reportError(
            section,
            "Runtime error history access",
            error
        );
    }
}

// ============================================================
// 15. TRANSACTION MANAGER DIAGNOSTIC
// ============================================================

function runTransactionDiagnostic() {
    const section = "Transaction Manager";

    try {
        const provider = Core.Transaction.getWalletProvider();

        report(
            section,
            "Wallet provider state",
            provider ? "PASS" : "SKIPPED",
            provider
                ? "Transaction Manager already has a wallet provider."
                : "No wallet provider is currently configured."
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
                "AppKit reports a connected wallet, but Transaction Manager has no configured provider."
            );

        } else {
            report(
                section,
                "Signer readiness",
                "SKIPPED",
                "Signer verification was not attempted because it may request wallet account access."
            );
        }

        report(
            section,
            "Transaction safety",
            "PASS",
            "No transfer, approval, signature, signer initialization, or transaction method was called."
        );

        report(
            section,
            "Session integrity",
            "PASS",
            "Diagnostic did not set or clear Transaction Manager wallet sessions."
        );

    } catch (error) {
        reportError(
            section,
            "Transaction Manager access",
            error
        );
    }
}

// ============================================================
// 16. LIQUIDITY DIAGNOSTIC
// ============================================================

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

        const expectedPoolId =
            LIQUIDITY.EXPECTED_POOL_ID;

        if (!isValidBytes32(expectedPoolId)) {
            throw new Error(
                "Configured Pool ID is not a valid bytes32 value."
            );
        }

        if (
            !isAddress(LIQUIDITY.RESERVES_LENS) ||
            !isAddress(LIQUIDITY.POOL_MANAGER)
        ) {
            throw new Error(
                "Reserves Lens or Pool Manager address is invalid."
            );
        }

        if (
            !isAddress(poolKey.currency0) ||
            !isAddress(poolKey.currency1) ||
            !isAddress(poolKey.hooks)
        ) {
            throw new Error(
                "Uniswap V4 Pool Key contains an invalid address."
            );
        }

        if (
            !Number.isInteger(poolKey.fee) ||
            poolKey.fee < 0 ||
            poolKey.fee > 0xFFFFFF
        ) {
            throw new Error(
                "Uniswap V4 Pool Key fee is invalid."
            );
        }

        if (
            !Number.isInteger(poolKey.tickSpacing) ||
            poolKey.tickSpacing < -32768 ||
            poolKey.tickSpacing > 32767
        ) {
            throw new Error(
                "Uniswap V4 Pool Key tick spacing is invalid."
            );
        }

        if (
            poolKey.currency0.toLowerCase() >=
            poolKey.currency1.toLowerCase()
        ) {
            throw new Error(
                "Pool Key currencies are not in ascending address order."
            );
        }

        const abiCoder = AbiCoder.defaultAbiCoder();

        const encodedPoolKey = abiCoder.encode(
            ["(address,address,uint24,int24,address)"],
            [[
                poolKey.currency0,
                poolKey.currency1,
                poolKey.fee,
                poolKey.tickSpacing,
                poolKey.hooks
            ]]
        );

        const calculatedPoolId = keccak256(
            encodedPoolKey
        );

        const poolIdMatches =
            calculatedPoolId.toLowerCase() ===
            expectedPoolId.toLowerCase();

        report(
            section,
            "Pool ID verification",
            poolIdMatches ? "PASS" : "FAIL",
            `Configured: ${expectedPoolId}; calculated: ${calculatedPoolId}.`
        );

        if (!poolIdMatches) {
            throw new Error(
                "Configured Pool ID does not match the Pool Key."
            );
        }

        const audit = await Core.RPC.rpcRequest(
            async provider => {
                const network = await provider.getNetwork();

                if (
                    Number(network.chainId) !==
                    Number(NETWORK.CHAIN_ID)
                ) {
                    throw new Error(
                        `Wrong network. Expected ${NETWORK.CHAIN_ID}; received ${network.chainId}.`
                    );
                }

                const lens = new Contract(
                    LIQUIDITY.RESERVES_LENS,
                    ABIS.UNISWAP_V4_RESERVES_LENS,
                    provider
                );

                const functionSignature =
                    "getPoolTVL(address,(address,address,uint24,int24,address))";

                return lens[functionSignature](
                    LIQUIDITY.POOL_MANAGER,
                    poolKey
                );
            }
        );

        if (!audit) {
            throw new Error(
                "Reserves Lens returned an empty result."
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
                `Reserves Lens returned incomplete data: ${missingFields.join(", ")}.`
            );
        }

        report(
            section,
            "Reserves Lens read",
            "PASS",
            `Read-only contract call completed at block ${formatInteger(audit.blockNumber)}.`
        );

        const hasActivePrice =
            BigInt(audit.sqrtPriceX96) > 0n;

        report(
            section,
            "Pool price state",
            hasActivePrice ? "PASS" : "WARNING",
            `Tick: ${audit.tick.toString()}; active liquidity: ${formatInteger(audit.activeLiquidity)}.`
        );

        report(
            section,
            "Custom accounting",
            audit.hasCustomAccounting ? "WARNING" : "PASS",
            audit.hasCustomAccounting
                ? "Pool reports custom accounting."
                : "Pool reports no custom accounting."
        );

        report(
            section,
            "Stats provider",
            isAddress(audit.statsProvider) ? "PASS" : "WARNING",
            String(audit.statsProvider)
        );

    } catch (error) {
        reportError(
            section,
            "Uniswap V4 read-only pool check",
            error
        );
    }
}

// ============================================================
// 17. STAKING DIAGNOSTIC
// ============================================================

async function runStakingDiagnostic() {
    const section = "Staking";

    try {
        const staking = SMART_CONTRACTS.JJS_STAKING;

        const validAddress = Boolean(
            staking?.address &&
            isAddress(staking.address)
        );

        report(
            section,
            "Staking contract configuration",
            validAddress ? "PASS" : "FAIL",
            validAddress
                ? staking.address
                : "Staking contract address is missing or invalid."
        );

        if (!validAddress) {
            report(
                section,
                "Staking contract bytecode",
                "SKIPPED",
                "Bytecode check skipped because the contract address is invalid."
            );

            report(
                section,
                "Staking contract read",
                "SKIPPED",
                "Contract read skipped because the contract address is invalid."
            );

            return;
        }

        const bytecode = await Core.RPC.rpcRequest(
            provider => provider.getCode(staking.address)
        );

        const deployed = Boolean(
            bytecode &&
            bytecode !== "0x" &&
            /^0x[0-9a-fA-F]+$/.test(bytecode)
        );

        report(
            section,
            "Staking contract bytecode",
            deployed ? "PASS" : "FAIL",
            deployed
                ? `Contract bytecode found (${(bytecode.length - 2) / 2} bytes).`
                : "No deployed contract bytecode was found at the configured address."
        );

        report(
            section,
            "Staking contract read",
            "SKIPPED",
            "Contract Registry does not currently export a staking read ABI."
        );

    } catch (error) {
        reportError(
            section,
            "Staking contract diagnostic",
            error
        );
    }
}

// ============================================================
// 18. REPORT EXPORT
// ============================================================

function buildReport() {
    const counts = getResultCounts();

    let runtimeHistory = [];

    try {
        runtimeHistory = Core.Error.getErrorHistory();
    } catch {
        runtimeHistory = [];
    }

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
        `Global Error Capture: ${globalErrorCaptureActive ? "ACTIVE" : "INACTIVE"}`,
        `Early Errors Imported: ${earlyRuntimeErrorCount}`,
        `Runtime Error History: ${runtimeHistory.length}`,
        "",
        "DETAILS"
    ];

    for (const result of diagnosticResults) {
        lines.push(
            `[${result.status}] ${result.section} - ${result.name}`,
            `  ${result.detail}`
        );
    }

    return lines.join("\n");
}

// ============================================================
// 19. RUN ALL DIAGNOSTICS
// ============================================================

async function runAllDiagnostics() {
    if (diagnosticRunning) {
        return;
    }

    diagnosticRunning = true;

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

        runTransactionDiagnostic();

        await runLiquidityDiagnostic();

        await runStakingDiagnostic();

        runRuntimeErrorDiagnostic();

        const counts = getResultCounts();

        elements.runState.textContent =
            counts.FAIL === 0
                ? "Diagnostic completed. Review warnings and skipped checks."
                : `Diagnostic completed with ${counts.FAIL} failed check(s).`;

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
        diagnosticRunning = false;

        elements.runButton.disabled = false;
        elements.copyButton.disabled =
            diagnosticResults.length === 0;

        updateSummary();
    }
}

// ============================================================
// 20. INITIALIZATION
// ============================================================

initializeRuntimeErrorMonitor();

// ============================================================
// 21. EVENT LISTENERS
// ============================================================

elements.runButton.addEventListener(
    "click",
    runAllDiagnostics
);

elements.copyButton.addEventListener(
    "click",
    async () => {
        if (diagnosticResults.length === 0) {
            return;
        }

        try {
            await navigator.clipboard.writeText(
                buildReport()
            );

            elements.runState.textContent =
                "Diagnostic report copied.";

        } catch (error) {
            elements.runState.textContent =
                "Clipboard unavailable. Open this page through HTTPS and try again.";

            console.warn(
                "[josjis] Clipboard operation failed:",
                error
            );
        }
    }
);

elements.copyButton.disabled = true;
