
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: MY ASSETS
 * FILE: assets/js/my-assets.js
 * ============================================================
 *
 * PURPOSE:
 * Manages wallet connections and token balance display
 * on the JosJis My Assets page.
 *
 * RESPONSIBILITIES:
 * - Display wallet and network information.
 * - Restore an existing AppKit wallet session.
 * - Synchronize the wallet provider with Transaction Manager.
 * - Retrieve JJS, POL, and USDT0 balances through Core.
 * - Support manual and automatic balance refresh.
 * - Handle account changes, network changes, and disconnection.
 *
 * ARCHITECTURE:
 * - AppKit: Wallet connection and session management.
 * - Core Wallet Manager: Shared wallet architecture.
 * - Token Manager: Token balance retrieval.
 * - Transaction Manager: Wallet provider synchronization.
 * - Contract Registry: Centralized network configuration.
 *
 * SECURITY:
 * - Balance retrieval uses the Core read-only architecture.
 * - Provider synchronization does not request signatures.
 * - This module does not submit blockchain transactions.
 *
 * ============================================================
 */

// ============================================================
// 1. IMPORT DEPENDENCIES
// ============================================================

import { modal } from "../../web3/web3-config.js";

import {
    Token,
    Transaction,
    Registry
} from "./core/index.js";


// ============================================================
// 2. CENTRAL CONFIGURATION
// ============================================================

const NETWORK = Registry.NETWORK;

const POLYGON_CHAIN_ID = Number(NETWORK.CHAIN_ID);

const NETWORK_NAME = NETWORK.NAME || "Polygon Mainnet";

const NETWORK_SYMBOL = NETWORK.SYMBOL || "POL";

const EXPLORER_URL = String(
    NETWORK.EXPLORER || ""
).replace(/\/+$/, "");

const AUTO_REFRESH_INTERVAL = 15000;

const RESTORE_ATTEMPTS = 40;

const RESTORE_DELAY = 250;


// ============================================================
// 3. DOM ELEMENT REFERENCES
// ============================================================

const connectBtn = document.getElementById("connectBtn");

const copyBtn = document.getElementById("copyBtn");

const refreshBtn = document.getElementById("refreshBtn");

const walletStatus = document.getElementById("walletStatus");

const walletAddress = document.getElementById("walletAddress");

const assetsMessage = document.getElementById("assetsMessage");

const networkNameElement = document.getElementById("networkName");

const networkChainIdElement = document.getElementById("networkChainId");

const jjsBalance = document.getElementById("jjsBalance");

const polBalance = document.getElementById("polBalance");

const usdt0Balance = document.getElementById("usdt0Balance");

const explorerLink = document.getElementById("explorerLink");


// ============================================================
// 4. APPLICATION STATE
// ============================================================

let currentAddress = null;

let refreshInterval = null;

let isRefreshing = false;

let refreshQueued = false;

let refreshNumber = 0;

let hasWalletSession = false;

let isInitializing = true;

let providerSyncSequence = 0;

let providerSyncAddress = null;

let providerSyncPromise = null;

let activeProvider = null;


// ============================================================
// 5. INITIAL PAGE CONFIGURATION
// ============================================================

/**
 * Displays the configured network information.
 */
function initializeNetworkDisplay() {
    if (networkNameElement) {
        networkNameElement.textContent = NETWORK_NAME;
    }

    if (networkChainIdElement) {
        networkChainIdElement.textContent =
            `Chain ID: ${POLYGON_CHAIN_ID}`;
    }
}


// ============================================================
// 6. CHAIN ID NORMALIZATION
// ============================================================

/**
 * Converts supported chain ID formats into a numeric value.
 *
 * Supported formats:
 * - 137
 * - "137"
 * - "0x89"
 * - "eip155:137"
 *
 * @param {*} chainId
 * @returns {number|null}
 */
function normalizeChainId(chainId) {
    if (
        chainId === null ||
        chainId === undefined
    ) {
        return null;
    }

    if (typeof chainId === "number") {
        return Number.isSafeInteger(chainId)
            ? chainId
            : null;
    }

    const value = String(chainId).trim();

    if (!value) {
        return null;
    }

    if (value.startsWith("eip155:")) {
        const namespaceValue = value.slice(7);

        const parsed = Number(namespaceValue);

        return Number.isSafeInteger(parsed)
            ? parsed
            : null;
    }

    if (/^0x[0-9a-f]+$/i.test(value)) {
        const parsed = Number.parseInt(value, 16);

        return Number.isSafeInteger(parsed)
            ? parsed
            : null;
    }

    if (/^\d+$/.test(value)) {
        const parsed = Number(value);

        return Number.isSafeInteger(parsed)
            ? parsed
            : null;
    }

    return null;
}


// ============================================================
// 7. ADDRESS VALIDATION
// ============================================================

/**
 * Checks whether an address has a valid EVM address format.
 *
 * @param {*} address
 * @returns {boolean}
 */
function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address)
    );
}


// ============================================================
// 8. PROVIDER EXTRACTION
// ============================================================

/**
 * Extracts an EIP-1193 provider from AppKit provider data.
 *
 * @param {*} providers
 * @returns {object|null}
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


// ============================================================
// 9. TRANSACTION PROVIDER SYNCHRONIZATION
// ============================================================

/**
 * Synchronizes the active EVM provider with Transaction Manager.
 *
 * This function does not request signatures or transactions.
 *
 * @param {*} providers
 * @returns {void}
 */
function syncTransactionProvider(providers) {
    const provider = getEvmProvider(providers);

    if (!provider) {
        return;
    }

    if (provider === activeProvider) {
        return;
    }

    try {
        Transaction.setWalletProvider(provider);

        activeProvider = provider;

        console.info(
            "[JosJis] Transaction provider synchronized."
        );
    } catch (error) {
        console.error(
            "[JosJis] Provider synchronization failed:",
            error
        );
    }
}


/**
 * Clears the Transaction Manager wallet session.
 *
 * @returns {void}
 */
function clearTransactionProvider() {
    providerSyncSequence++;

    providerSyncAddress = null;

    providerSyncPromise = null;

    activeProvider = null;

    try {
        Transaction.clearWalletSession();

        console.info(
            "[JosJis] Transaction provider session cleared."
        );
    } catch (error) {
        console.error(
            "[JosJis] Unable to clear transaction provider:",
            error
        );
    }
}


// ============================================================
// 10. INITIAL PROVIDER SYNCHRONIZATION
// ============================================================

/**
 * Retrieves and synchronizes the current AppKit EVM provider.
 *
 * Duplicate requests for the same wallet are avoided.
 *
 * @async
 * @returns {Promise<void>}
 */
async function syncInitialTransactionProvider() {
    const connectedAddress = modal.getAddress();

    if (!connectedAddress) {
        clearTransactionProvider();
        return;
    }

    if (
        providerSyncPromise &&
        providerSyncAddress &&
        providerSyncAddress.toLowerCase() ===
            connectedAddress.toLowerCase()
    ) {
        return providerSyncPromise;
    }

    if (typeof modal.getWalletProvider !== "function") {
        console.warn(
            "[JosJis] AppKit provider getter is unavailable."
        );

        return;
    }

    const requestSequence = ++providerSyncSequence;

    providerSyncAddress = connectedAddress;

    const syncPromise = (async () => {
        try {
            const provider = await modal.getWalletProvider("eip155");

            if (requestSequence !== providerSyncSequence) {
                return;
            }

            const latestAddress = modal.getAddress();

            if (
                !latestAddress ||
                latestAddress.toLowerCase() !==
                    connectedAddress.toLowerCase()
            ) {
                return;
            }

            if (provider) {
                syncTransactionProvider(provider);
            } else {
                console.warn(
                    "[JosJis] AppKit has not returned an EVM provider yet."
                );
            }
        } catch (error) {
            console.warn(
                "[JosJis] Initial provider synchronization unavailable:",
                error
            );
        } finally {
            if (requestSequence === providerSyncSequence) {
                providerSyncPromise = null;
                providerSyncAddress = null;
            }
        }
    })();

    providerSyncPromise = syncPromise;

    return syncPromise;
}


// ============================================================
// 11. BALANCE FORMATTING
// ============================================================

/**
 * Formats a token balance without converting it to Number.
 *
 * @param {string|number|null|undefined} value
 * @param {number} decimals
 * @returns {string}
 */
function formatBalance(value, decimals = 4) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "--";
    }

    const rawValue = String(value).trim();

    if (!/^-?\d+(\.\d+)?$/.test(rawValue)) {
        return "--";
    }

    const isNegative = rawValue.startsWith("-");

    const unsignedValue = isNegative
        ? rawValue.slice(1)
        : rawValue;

    const parts = unsignedValue.split(".");

    let integerPart = parts[0] || "0";

    let decimalPart = parts[1] || "";

    integerPart = integerPart.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ","
    );

    decimalPart = decimalPart
        .slice(0, decimals)
        .replace(/0+$/, "");

    const formattedValue = decimalPart
        ? `${integerPart}.${decimalPart}`
        : integerPart;

    return isNegative
        ? `-${formattedValue}`
        : formattedValue;
}


// ============================================================
// 12. RESET BALANCES
// ============================================================

/**
 * Resets all displayed token balances.
 *
 * @returns {void}
 */
function resetBalances() {
    jjsBalance.textContent = "--";

    polBalance.textContent = "--";

    usdt0Balance.textContent = "--";
}


// ============================================================
// 13. WALLET DISPLAY
// ============================================================

/**
 * Displays the active wallet information.
 *
 * @param {string} address
 * @returns {void}
 */
function showWallet(address) {
    currentAddress = address;

    hasWalletSession = true;

    walletAddress.textContent = address;

    walletStatus.textContent = "Connected";

    connectBtn.hidden = true;

    copyBtn.hidden = false;

    explorerLink.hidden = false;

    if (EXPLORER_URL) {
        explorerLink.href =
            `${EXPLORER_URL}/address/${address}`;
    } else {
        explorerLink.hidden = true;
        explorerLink.removeAttribute("href");
    }

    refreshBtn.disabled = false;
}


// ============================================================
// 14. AUTOMATIC REFRESH CONTROL
// ============================================================

/**
 * Stops the automatic refresh interval.
 *
 * @returns {void}
 */
function stopAutoRefresh() {
    if (refreshInterval !== null) {
        clearInterval(refreshInterval);

        refreshInterval = null;
    }
}


/**
 * Starts the automatic refresh interval.
 *
 * @returns {void}
 */
function startAutoRefresh() {
    if (refreshInterval !== null) {
        return;
    }

    refreshInterval = setInterval(() => {
        syncWallet();
    }, AUTO_REFRESH_INTERVAL);
}


// ============================================================
// 15. WALLET DISCONNECTION
// ============================================================

/**
 * Handles wallet disconnection.
 *
 * @returns {void}
 */
function showDisconnected() {
    refreshNumber++;

    refreshQueued = false;

    currentAddress = null;

    hasWalletSession = false;

    walletAddress.textContent = "Not connected";

    walletStatus.textContent = "Disconnected";

    connectBtn.hidden = false;

    copyBtn.hidden = true;

    explorerLink.hidden = true;

    explorerLink.removeAttribute("href");

    refreshBtn.disabled = true;

    resetBalances();

    assetsMessage.textContent =
        "Connect your wallet to view your assets.";

    stopAutoRefresh();

    clearTransactionProvider();
}


// ============================================================
// 16. WRONG NETWORK HANDLING
// ============================================================

/**
 * Handles wallet connections on unsupported networks.
 *
 * @param {string} address
 * @returns {void}
 */
function showWrongNetwork(address) {
    const accountChanged =
        currentAddress &&
        currentAddress.toLowerCase() !== address.toLowerCase();

    if (currentAddress || accountChanged) {
        refreshNumber++;
    }

    refreshQueued = false;

    currentAddress = null;

    hasWalletSession = true;

    walletAddress.textContent = address;

    walletStatus.textContent = "Wrong Network";

    connectBtn.hidden = true;

    copyBtn.hidden = true;

    explorerLink.hidden = true;

    explorerLink.removeAttribute("href");

    refreshBtn.disabled = true;

    resetBalances();

    assetsMessage.textContent =
        `Please switch to ${NETWORK_NAME} to view your assets.`;

    stopAutoRefresh();
}


// ============================================================
// 17. BALANCE DISPLAY
// ============================================================

/**
 * Displays an individual token balance.
 *
 * @param {HTMLElement} element
 * @param {object} result
 * @param {string} symbol
 * @param {string[]} failedAssets
 * @returns {void}
 */
function displayAssetBalance(
    element,
    result,
    symbol,
    failedAssets
) {
    if (
        result &&
        !result.error &&
        result.formatted !== undefined &&
        result.formatted !== null
    ) {
        const formatted = formatBalance(result.formatted);

        if (formatted !== "--") {
            element.textContent = formatted;
            return;
        }
    }

    element.textContent = "--";

    failedAssets.push(symbol);

    console.error(
        `[JosJis] ${symbol} balance unavailable:`,
        result?.error || "Balance data unavailable."
    );
}


// ============================================================
// 18. REFRESH ASSET BALANCES
// ============================================================

/**
 * Retrieves all supported asset balances through Core Token Manager.
 *
 * Supported assets:
 * - JJS
 * - POL
 * - USDT0
 *
 * @async
 * @returns {Promise<void>}
 */
async function refreshAssets() {
    if (!currentAddress) {
        return;
    }

    if (isRefreshing) {
        refreshQueued = true;
        return;
    }

    const address = currentAddress;

    const requestId = refreshNumber;

    isRefreshing = true;

    refreshBtn.disabled = true;

    assetsMessage.textContent =
        "Updating asset balances...";

    try {
        const balances = await Token.getAllBalances(address);

        const isCurrentRequest =
            currentAddress &&
            currentAddress.toLowerCase() === address.toLowerCase() &&
            requestId === refreshNumber;

        if (!isCurrentRequest) {
            return;
        }

        const failedAssets = [];

        displayAssetBalance(
            jjsBalance,
            balances?.JJS,
            "JJS",
            failedAssets
        );

        displayAssetBalance(
            polBalance,
            balances?.POL,
            "POL",
            failedAssets
        );

        displayAssetBalance(
            usdt0Balance,
            balances?.USDT0,
            "USDT0",
            failedAssets
        );

        if (failedAssets.length === 0) {
            assetsMessage.textContent =
                "Balances successfully updated.";
        } else if (failedAssets.length === 3) {
            assetsMessage.textContent =
                "Unable to retrieve balances. Please try again.";
        } else {
            assetsMessage.textContent =
                `Some balances could not be updated: ${failedAssets.join(", ")}.`;
        }
    } catch (error) {
        console.error(
            "[JosJis] Asset balance retrieval failed:",
            error
        );

        const isCurrentRequest =
            currentAddress &&
            currentAddress.toLowerCase() === address.toLowerCase() &&
            requestId === refreshNumber;

        if (isCurrentRequest) {
            assetsMessage.textContent =
                "Unable to update balances. Please try again.";
        }
    } finally {
        isRefreshing = false;

        refreshBtn.disabled = !currentAddress;

        if (refreshQueued) {
            refreshQueued = false;

            if (currentAddress) {
                refreshAssets();
            }
        }
    }
}


// ============================================================
// 19. WALLET SYNCHRONIZATION
// ============================================================

/**
 * Synchronizes AppKit wallet and network information.
 *
 * @param {string|null} accountAddress
 * @returns {void}
 */
function syncWallet(accountAddress = null) {
    let address = null;

    let chainId = null;

    try {
        address = modal.getAddress() || accountAddress;

        chainId = modal.getChainId();
    } catch (error) {
        console.error(
            "[JosJis] Wallet state retrieval failed:",
            error
        );

        return;
    }

    if (!address) {
        if (!isInitializing && hasWalletSession) {
            showDisconnected();
        }

        return;
    }

    if (!isValidAddress(address)) {
        console.warn(
            "[JosJis] Invalid wallet address received."
        );

        return;
    }

    const normalizedChainId = normalizeChainId(chainId);

    if (normalizedChainId === null) {
        walletStatus.textContent = "Checking Network";

        assetsMessage.textContent =
            "Checking wallet network...";

        return;
    }

    if (normalizedChainId !== POLYGON_CHAIN_ID) {
        showWrongNetwork(address);
        return;
    }

    const addressChanged =
        !currentAddress ||
        currentAddress.toLowerCase() !== address.toLowerCase();

    if (addressChanged) {
        refreshNumber++;

        refreshQueued = false;

        resetBalances();

        showWallet(address);

        assetsMessage.textContent =
            "Wallet connected. Loading assets...";

        syncInitialTransactionProvider();
    } else {
        hasWalletSession = true;
    }

    startAutoRefresh();

    refreshAssets();
}


// ============================================================
// 20. CONNECT WALLET
// ============================================================

/**
 * Opens the AppKit connection interface.
 */
connectBtn.addEventListener("click", async () => {
    try {
        await modal.open({
            view: "Connect"
        });
    } catch (error) {
        console.error(
            "[JosJis] Wallet connection interface failed:",
            error
        );

        assetsMessage.textContent =
            "Unable to open wallet connection.";
    }
});


// ============================================================
// 21. COPY WALLET ADDRESS
// ============================================================

/**
 * Copies the active wallet address.
 */
copyBtn.addEventListener("click", async () => {
    if (!currentAddress) {
        return;
    }

    try {
        await navigator.clipboard.writeText(currentAddress);

        assetsMessage.textContent =
            "Wallet address copied.";
    } catch (error) {
        console.error(
            "[JosJis] Clipboard operation failed:",
            error
        );

        assetsMessage.textContent =
            "Unable to copy wallet address.";
    }
});


// ============================================================
// 22. MANUAL BALANCE REFRESH
// ============================================================

refreshBtn.addEventListener("click", () => {
    refreshAssets();
});


// ============================================================
// 23. APPKIT STATE LISTENER
// ============================================================

/**
 * Handles general wallet state changes.
 *
 * The wallet synchronization function also handles disconnects
 * when AppKit no longer provides an active address.
 */
modal.subscribeState(() => {
    syncWallet();
});


// ============================================================
// 24. ACCOUNT LISTENER
// ============================================================

/**
 * Handles account connection, switching, and disconnection.
 */
modal.subscribeAccount(account => {
    if (account?.address) {
        syncWallet(account.address);
        return;
    }

    if (
        !isInitializing &&
        hasWalletSession &&
        account?.isConnected === false
    ) {
        showDisconnected();
    }
});


// ============================================================
// 25. NETWORK LISTENER
// ============================================================

/**
 * Handles network changes.
 */
modal.subscribeNetwork(() => {
    syncWallet();
});


// ============================================================
// 26. PROVIDER LISTENER
// ============================================================

/**
 * Handles EVM provider updates.
 */
modal.subscribeProviders(providers => {
    syncTransactionProvider(providers);
});


// ============================================================
// 27. RESTORE WALLET SESSION
// ============================================================

/**
 * Restores an existing AppKit wallet session.
 *
 * @async
 * @returns {Promise<void>}
 */
async function restoreWalletSession() {
    walletStatus.textContent = "Checking...";

    assetsMessage.textContent =
        "Restoring wallet session...";

    for (
        let attempt = 0;
        attempt < RESTORE_ATTEMPTS;
        attempt++
    ) {
        try {
            const address = modal.getAddress();

            if (address) {
                syncWallet(address);

                await syncInitialTransactionProvider();

                isInitializing = false;

                if (!currentAddress && hasWalletSession) {
                    const chainId = normalizeChainId(
                        modal.getChainId()
                    );

                    if (chainId !== POLYGON_CHAIN_ID) {
                        showWrongNetwork(address);
                    }
                }

                return;
            }
        } catch (error) {
            console.error(
                "[JosJis] Wallet restoration failed:",
                error
            );
        }

        await new Promise(resolve => {
            setTimeout(resolve, RESTORE_DELAY);
        });
    }

    isInitializing = false;

    if (!currentAddress && !hasWalletSession) {
        walletStatus.textContent = "Waiting for wallet";

        assetsMessage.textContent =
            "No active wallet session detected. Connect your wallet.";
    }
}


// ============================================================
// 28. MODULE INITIALIZATION
// ============================================================

initializeNetworkDisplay();

restoreWalletSession();
