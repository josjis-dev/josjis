/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: MY ASSETS
 * FILE: assets/js/my-assets.js
 * ============================================================
 *
 * PURPOSE:
 * Manages the user's wallet connection and token balance
 * display on the JosJis My Assets page.
 *
 * RESPONSIBILITIES:
 * - Display the connected wallet and network status.
 * - Restore an existing AppKit wallet session.
 * - Synchronize the EVM provider with Transaction Manager.
 * - Retrieve token balances through JosJis Core.
 * - Format and display JJS, POL, and USDT0 balances.
 * - Support manual and automatic balance refresh.
 * - Handle wallet disconnection and network changes.
 *
 * ARCHITECTURE:
 * - AppKit: Wallet connection and session management.
 * - Wallet Manager: Shared wallet state through Core.
 * - Token Manager: Token balance retrieval.
 * - RPC Manager: Read-only blockchain communication.
 * - Transaction Manager: Wallet provider synchronization.
 * - Contract Registry: Centralized network configuration.
 *
 * SECURITY:
 * - Balance retrieval uses the Core read-only architecture.
 * - Provider synchronization does not request signatures.
 * - This module does not send blockchain transactions.
 * - Transaction Manager controls signer creation and
 *   transaction authorization separately.
 *
 * DEPENDENCIES:
 * - web3/web3-config.js
 * - assets/js/core/index.js
 *
 * ============================================================
 */

import { modal } from "../../web3/web3-config.js";
import {
    Token,
    Transaction,
    NETWORK
} from "./core/index.js";

// =====================================
// JOSJIS MY ASSETS
// =====================================

// =====================================
// DOM ELEMENT REFERENCES
// =====================================

/**
 * Wallet connection and action buttons.
 */
const connectBtn = document.getElementById("connectBtn");
const copyBtn = document.getElementById("copyBtn");
const refreshBtn = document.getElementById("refreshBtn");

/**
 * Wallet connection status and information elements.
 */
const walletStatus = document.getElementById("walletStatus");
const walletAddress = document.getElementById("walletAddress");
const assetsMessage = document.getElementById("assetsMessage");

/**
 * Token balance display elements.
 */
const jjsBalance = document.getElementById("jjsBalance");
const polBalance = document.getElementById("polBalance");
const usdt0Balance = document.getElementById("usdt0Balance");

/**
 * External blockchain explorer link.
 */
const explorerLink = document.getElementById("explorerLink");

// =====================================
// CONFIGURATION
// =====================================

/**
 * Polygon Mainnet chain ID from the Core Contract Registry.
 */
const POLYGON_CHAIN_ID = Number(NETWORK.CHAIN_ID);

/**
 * PolygonScan base URL from the Core Contract Registry.
 */
const EXPLORER_URL = NETWORK.EXPLORER;

/**
 * Automatic wallet and balance refresh interval.
 * Value is expressed in milliseconds.
 */
const AUTO_REFRESH_INTERVAL = 15000;

/**
 * Maximum number of attempts when restoring a wallet session.
 */
const RESTORE_ATTEMPTS = 40;

/**
 * Delay between wallet restoration attempts.
 * Value is expressed in milliseconds.
 */
const RESTORE_DELAY = 250;

// =====================================
// APPLICATION STATE
// =====================================

/**
 * Currently active wallet address.
 *
 * @type {string|null}
 */
let currentAddress = null;

/**
 * Automatic refresh interval reference.
 *
 * @type {ReturnType<typeof setInterval>|null}
 */
let refreshInterval = null;

/**
 * Prevents multiple balance requests from running simultaneously.
 */
let isRefreshing = false;

/**
 * Indicates that another refresh is required after the
 * current balance request finishes.
 */
let refreshQueued = false;

/**
 * Incremental request identifier used to invalidate
 * outdated asynchronous balance responses.
 */
let refreshNumber = 0;

/**
 * Indicates whether a wallet session has been detected.
 */
let hasWalletSession = false;

/**
 * Indicates whether initial wallet restoration is still running.
 */
let isInitializing = true;

/**
 * Incremental identifier for asynchronous provider synchronization.
 *
 * Prevents outdated provider retrieval results from replacing
 * a newer wallet session.
 */
let providerSyncSequence = 0;

// =====================================
// PROVIDER EXTRACTION
// =====================================

/**
 * Extracts an EIP-1193 provider from AppKit provider data.
 *
 * Supports:
 * - Direct EIP-1193 provider objects.
 * - AppKit eip155 namespace providers.
 * - Nested provider objects.
 * - Nested walletProvider objects.
 *
 * @param {*} providers - AppKit provider collection.
 * @returns {object|null} Extracted EVM provider or null.
 */
function getEvmProvider(providers) {
    if (!providers) {
        return null;
    }

    // Handle a provider passed directly.
    if (typeof providers.request === "function") {
        return providers;
    }

    // Retrieve the EVM provider namespace.
    const evmProvider = providers.eip155;

    if (!evmProvider) {
        return null;
    }

    // Handle a direct EVM namespace provider.
    if (typeof evmProvider.request === "function") {
        return evmProvider;
    }

    // Handle a nested provider object.
    if (
        evmProvider.provider &&
        typeof evmProvider.provider.request === "function"
    ) {
        return evmProvider.provider;
    }

    // Handle a nested wallet provider object.
    if (
        evmProvider.walletProvider &&
        typeof evmProvider.walletProvider.request === "function"
    ) {
        return evmProvider.walletProvider;
    }

    return null;
}

// =====================================
// SYNCHRONIZE TRANSACTION PROVIDER
// =====================================

/**
 * Synchronizes the active AppKit EVM provider with
 * JosJis Transaction Manager.
 *
 * This function only configures the provider reference.
 * It does not request wallet accounts, create a signer,
 * request signatures, or submit transactions.
 *
 * If AppKit temporarily provides no provider while a wallet
 * remains connected, the existing provider is preserved.
 *
 * @param {*} providers - AppKit provider collection.
 * @returns {void}
 */
function syncTransactionProvider(providers) {
    const provider = getEvmProvider(providers);

    if (provider) {
        try {
            Transaction.setWalletProvider(provider);

            console.info(
                "[JosJis] Transaction provider synchronized."
            );
        } catch (error) {
            console.error(
                "[JosJis] Provider synchronization failed:",
                error
            );
        }

        return;
    }

    // Clear the provider only after the wallet disconnects.
    if (!modal.getAddress()) {
        Transaction.clearWalletSession();

        console.info(
            "[JosJis] Transaction provider session cleared."
        );
    }
}

// =====================================
// INITIAL PROVIDER SYNCHRONIZATION
// =====================================

/**
 * Retrieves the current EVM provider from AppKit when
 * the provider getter is available.
 *
 * PURPOSE:
 * Handles restored wallet sessions when the provider
 * subscription does not immediately emit an initial snapshot.
 *
 * SAFETY:
 * - Does not request wallet accounts.
 * - Does not request signatures.
 * - Does not create a signer directly.
 * - Does not submit blockchain transactions.
 *
 * SEQUENCE CONTROL:
 * Uses providerSyncSequence to ignore outdated asynchronous
 * results when multiple synchronization requests overlap.
 *
 * @async
 * @returns {Promise<void>}
 */
async function syncInitialTransactionProvider() {
    const requestSequence = ++providerSyncSequence;
    const connectedAddress = modal.getAddress();

    // Remove stale provider state when no wallet is connected.
    if (!connectedAddress) {
        Transaction.clearWalletSession();
        return;
    }

    // Check whether the AppKit instance exposes the provider getter.
    if (typeof modal.getWalletProvider !== "function") {
        console.warn(
            "[JosJis] AppKit provider getter is unavailable. Waiting for provider subscription."
        );

        return;
    }

    try {
        const provider = await modal.getWalletProvider("eip155");

        // Ignore outdated synchronization results.
        if (requestSequence !== providerSyncSequence) {
            return;
        }

        // Prevent restoring a provider after wallet disconnection.
        if (!modal.getAddress()) {
            Transaction.clearWalletSession();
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
    }
}

// =====================================
// FORMAT BALANCE
// =====================================

/**
 * Formats a token balance for user-friendly display.
 *
 * Features:
 * - Adds thousands separators.
 * - Limits decimal precision.
 * - Removes unnecessary trailing zeros.
 * - Returns a placeholder for unavailable values.
 *
 * @param {string|number|null|undefined} value - Token balance.
 * @param {number} decimals - Maximum displayed decimal places.
 * @returns {string} Formatted balance.
 */
function formatBalance(value, decimals = 4) {
    if (value === null || value === undefined) {
        return "--";
    }

    const parts = String(value).split(".");

    let integerPart = parts[0] || "0";
    let decimalPart = parts[1] || "";

    // Add thousands separators to the integer portion.
    integerPart = integerPart.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ","
    );

    // Limit decimal places and remove trailing zeros.
    decimalPart = decimalPart
        .slice(0, decimals)
        .replace(/0+$/, "");

    return decimalPart
        ? `${integerPart}.${decimalPart}`
        : integerPart;
}

// =====================================
// RESET BALANCES
// =====================================

/**
 * Resets all displayed token balances to their default state.
 *
 * Used when the wallet disconnects, changes account,
 * or switches to an unsupported network.
 *
 * @returns {void}
 */
function resetBalances() {
    jjsBalance.textContent = "--";
    polBalance.textContent = "--";
    usdt0Balance.textContent = "--";
}

// =====================================
// SHOW CONNECTED WALLET
// =====================================

/**
 * Updates the interface to display a connected wallet.
 *
 * Responsibilities:
 * - Stores the active wallet address.
 * - Updates connection status.
 * - Toggles wallet action buttons.
 * - Generates the blockchain explorer address link.
 *
 * @param {string} address - Connected wallet address.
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

    explorerLink.href =
        `${EXPLORER_URL}/address/${address}`;

    refreshBtn.disabled = false;
}

// =====================================
// STOP AUTO REFRESH
// =====================================

/**
 * Stops the automatic wallet and balance refresh process.
 *
 * Clears the active interval and resets its reference.
 *
 * @returns {void}
 */
function stopAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
    }
}

// =====================================
// START AUTO REFRESH
// =====================================

/**
 * Starts periodic wallet synchronization.
 *
 * Prevents duplicate intervals from being created.
 * Wallet state is checked at the configured refresh interval.
 *
 * @returns {void}
 */
function startAutoRefresh() {
    if (refreshInterval) return;

    refreshInterval = setInterval(() => {
        syncWallet();
    }, AUTO_REFRESH_INTERVAL);
}

// =====================================
// DISCONNECTED
// =====================================

/**
 * Handles wallet disconnection.
 *
 * Responsibilities:
 * - Invalidates pending balance requests.
 * - Invalidates pending provider synchronization.
 * - Clears the active wallet state.
 * - Resets displayed balances.
 * - Restores the connect button.
 * - Stops automatic refresh.
 * - Clears the Transaction Manager wallet session.
 *
 * @returns {void}
 */
function showDisconnected() {
    refreshNumber++;
    providerSyncSequence++;

    currentAddress = null;
    hasWalletSession = false;
    refreshQueued = false;

    walletAddress.textContent = "Not connected";
    walletStatus.textContent = "Disconnected";

    connectBtn.hidden = false;
    copyBtn.hidden = true;
    explorerLink.hidden = true;

    refreshBtn.disabled = true;

    resetBalances();

    assetsMessage.textContent =
        "Connect your wallet to view your assets.";

    stopAutoRefresh();

    Transaction.clearWalletSession();
}

// =====================================
// WRONG NETWORK
// =====================================

/**
 * Handles wallet connections on unsupported networks.
 *
 * The wallet remains connected, but asset information
 * is not displayed until Polygon Mainnet is selected.
 *
 * Responsibilities:
 * - Invalidates pending balance requests.
 * - Invalidates pending provider synchronization.
 * - Displays the connected address and network warning.
 * - Resets displayed balances.
 * - Stops automatic refresh.
 *
 * @param {string} address - Connected wallet address.
 * @returns {void}
 */
function showWrongNetwork(address) {
    refreshNumber++;
    providerSyncSequence++;

    currentAddress = null;
    refreshQueued = false;

    walletAddress.textContent = address;
    walletStatus.textContent = "Wrong Network";

    connectBtn.hidden = true;
    copyBtn.hidden = true;
    explorerLink.hidden = true;

    refreshBtn.disabled = true;

    resetBalances();

    assetsMessage.textContent =
        "Please switch to Polygon Mainnet.";

    stopAutoRefresh();
}

// =====================================
// DISPLAY ASSET BALANCE
// =====================================

/**
 * Displays an individual token balance.
 *
 * If the balance result is invalid or contains an error,
 * the display is reset and the token symbol is added
 * to the failed asset collection.
 *
 * @param {HTMLElement} element - Target balance element.
 * @param {object} result - Token balance result from Core.
 * @param {string} symbol - Token symbol.
 * @param {string[]} failedAssets - Collection of failed assets.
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
        result.formatted !== undefined
    ) {
        element.textContent = formatBalance(
            result.formatted
        );

        return;
    }

    element.textContent = "--";
    failedAssets.push(symbol);

    console.error(
        `${symbol} Balance Error:`,
        result?.error || "Balance data unavailable"
    );
}

// =====================================
// READ ASSET BALANCES USING CORE
// =====================================

/**
 * Retrieves and updates all supported wallet asset balances.
 *
 * DATA FLOW:
 * My Assets
 *     -> Token Manager
 *         -> RPC Manager
 *             -> Polygon Mainnet
 *
 * SUPPORTED ASSETS:
 * - JJS
 * - POL
 * - USDT0
 *
 * REQUEST CONTROL:
 * - Prevents simultaneous balance requests.
 * - Queues a refresh if another request is running.
 * - Ignores outdated responses after account changes.
 *
 * ERROR HANDLING:
 * - Handles individual token balance errors.
 * - Displays partial success when some balances fail.
 * - Preserves the interface when a request fails.
 *
 * @async
 * @returns {Promise<void>}
 */
async function refreshAssets() {
    if (!currentAddress) return;

    // Queue another refresh instead of running concurrently.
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
        // Retrieve balances through the centralized Token Manager.
        const balances =
            await Token.getAllBalances(address);

        // Ignore responses belonging to an outdated wallet session.
        if (
            !currentAddress ||
            currentAddress.toLowerCase() !== address.toLowerCase() ||
            requestId !== refreshNumber
        ) {
            return;
        }

        const failedAssets = [];

        // Update JJS balance.
        displayAssetBalance(
            jjsBalance,
            balances?.JJS,
            "JJS",
            failedAssets
        );

        // Update native POL balance.
        displayAssetBalance(
            polBalance,
            balances?.POL,
            "POL",
            failedAssets
        );

        // Update USDT0 balance.
        displayAssetBalance(
            usdt0Balance,
            balances?.USDT0,
            "USDT0",
            failedAssets
        );

        // Display the overall balance retrieval status.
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
            "My Assets Core Error:",
            error
        );

        // Only update the message if the original wallet is still active.
        if (
            currentAddress &&
            currentAddress.toLowerCase() === address.toLowerCase() &&
            requestId === refreshNumber
        ) {
            assetsMessage.textContent =
                "Unable to update balances. Please try again.";
        }
    } finally {
        isRefreshing = false;

        if (currentAddress) {
            refreshBtn.disabled = false;
        }

        // Execute a queued refresh after the current request finishes.
        if (refreshQueued) {
            refreshQueued = false;

            if (currentAddress) {
                refreshAssets();
            }
        }
    }
}

// =====================================
// SYNC WALLET
// =====================================

/**
 * Synchronizes the current AppKit wallet state with the interface.
 *
 * Responsibilities:
 * - Retrieves the active wallet address.
 * - Checks the active network.
 * - Handles account changes.
 * - Synchronizes the Transaction Manager provider.
 * - Starts automatic refresh.
 * - Retrieves the latest token balances.
 *
 * @param {string|null} accountAddress - Optional account address.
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
            "Wallet State Error:",
            error
        );

        return;
    }

    if (!address) return;

    // Wait until AppKit provides the active network information.
    if (chainId === undefined || chainId === null) {
        walletStatus.textContent = "Checking Network";

        assetsMessage.textContent =
            "Checking wallet network...";

        return;
    }

    // Only Polygon Mainnet is supported by this page.
    if (Number(chainId) !== POLYGON_CHAIN_ID) {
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

        // Recheck the provider when the active account changes.
        syncInitialTransactionProvider();
    } else {
        hasWalletSession = true;
    }

    startAutoRefresh();
    refreshAssets();
}

// =====================================
// CONNECT WALLET
// =====================================

/**
 * Opens the AppKit wallet connection interface.
 *
 * Connection and authorization are handled by AppKit.
 *
 * @async
 * @returns {Promise<void>}
 */
connectBtn.addEventListener("click", async () => {
    try {
        await modal.open({
            view: "Connect"
        });
    } catch (error) {
        console.error(
            "Connect Error:",
            error
        );

        assetsMessage.textContent =
            "Unable to open wallet connection.";
    }
});

// =====================================
// COPY WALLET ADDRESS
// =====================================

/**
 * Copies the active wallet address to the clipboard.
 *
 * Uses the browser Clipboard API.
 * Displays a success or failure message.
 *
 * @async
 * @returns {Promise<void>}
 */
copyBtn.addEventListener("click", async () => {
    if (!currentAddress) return;

    try {
        await navigator.clipboard.writeText(
            currentAddress
        );

        assetsMessage.textContent =
            "Wallet address copied.";
    } catch (error) {
        console.error(
            "Copy Error:",
            error
        );

        assetsMessage.textContent =
            "Unable to copy wallet address.";
    }
});

// =====================================
// MANUAL BALANCE REFRESH
// =====================================

/**
 * Handles manual balance refresh requests.
 *
 * Delegates balance retrieval to refreshAssets().
 */
refreshBtn.addEventListener("click", () => {
    refreshAssets();
});

// =====================================
// APPKIT STATE LISTENER
// =====================================

/**
 * Listens for general AppKit state changes.
 *
 * When an active wallet is available:
 * - Synchronizes the wallet interface.
 * - Attempts initial provider synchronization.
 */
modal.subscribeState(() => {
    const address = modal.getAddress();

    if (address) {
        syncWallet(address);
        syncInitialTransactionProvider();
    }
});

// =====================================
// ACCOUNT LISTENER
// =====================================

/**
 * Listens for wallet account changes.
 *
 * Handles:
 * - Account connection.
 * - Account switching.
 * - Wallet disconnection.
 *
 * Disconnection is handled after initial restoration
 * to avoid treating an incomplete initialization state
 * as an actual wallet disconnection.
 */
modal.subscribeAccount(account => {
    if (account?.address) {
        syncWallet(account.address);
        syncInitialTransactionProvider();
    } else if (
        !isInitializing &&
        hasWalletSession &&
        account?.isConnected === false
    ) {
        showDisconnected();
    }
});

// =====================================
// NETWORK LISTENER
// =====================================

/**
 * Listens for AppKit network changes.
 *
 * Rechecks wallet state and provider synchronization
 * whenever the active network changes.
 */
modal.subscribeNetwork(() => {
    const address = modal.getAddress();

    if (address) {
        syncWallet(address);
        syncInitialTransactionProvider();
    }
});

// =====================================
// PROVIDER LISTENER
// =====================================

/**
 * Listens for AppKit provider updates.
 *
 * Passes provider changes to Transaction Manager
 * through the centralized provider synchronization function.
 *
 * This listener does not create a signer or submit transactions.
 */
modal.subscribeProviders(providers => {
    syncTransactionProvider(providers);
});

// =====================================
// RESTORE WALLET SESSION
// =====================================

/**
 * Attempts to restore an existing AppKit wallet session.
 *
 * RESTORATION FLOW:
 * 1. Check the current AppKit wallet address.
 * 2. Wait for wallet restoration if no address is available.
 * 3. Synchronize the wallet interface.
 * 4. Attempt initial provider synchronization.
 * 5. Finish initialization.
 *
 * The process stops after RESTORE_ATTEMPTS attempts.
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

                // Explicitly synchronize the restored provider.
                await syncInitialTransactionProvider();

                isInitializing = false;

                return;
            }
        } catch (error) {
            console.error(
                "Restore Error:",
                error
            );
        }

        // Wait before checking the wallet session again.
        await new Promise(resolve => {
            setTimeout(resolve, RESTORE_DELAY);
        });
    }

    isInitializing = false;

    // Display the disconnected state if restoration failed.
    if (!currentAddress) {
        walletStatus.textContent =
            "Waiting for wallet";

        assetsMessage.textContent =
            "No active wallet session detected. Connect your wallet.";
    }
}

// =====================================
// MODULE INITIALIZATION
// =====================================

/**
 * Initializes the My Assets module.
 *
 * Starts the wallet session restoration process after
 * AppKit listeners have been registered.
 *
 * @returns {void}
 */
restoreWalletSession();
