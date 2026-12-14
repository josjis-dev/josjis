
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: WALLET MANAGER
 * FILE: assets/js/core/wallet-manager.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides centralized wallet access and session synchronization
 * through the shared Reown AppKit instance.
 *
 * RESPONSIBILITIES:
 * - Retrieve wallet state, address, and active chain ID.
 * - Validate wallet connection and network status.
 * - Provide summarized wallet session information.
 * - Open wallet connection and network selection modals.
 * - Subscribe to AppKit state, account, network, and provider changes.
 * - Provide a unified wallet session subscription.
 * - Manage subscription cleanup.
 *
 * ARCHITECTURE:
 * - Reuses the shared AppKit instance.
 * - Does not create wallet providers or signers.
 * - Does not execute blockchain transactions.
 * - Transaction Manager handles provider and signer management.
 * ============================================================
 */

// ============================================================
// 1. IMPORT DEPENDENCIES
// ============================================================

import {
    modal
} from "../../../web3/web3-config.js";

import {
    NETWORK
} from "./contract-registry.js";

// ============================================================
// 2. NETWORK VALIDATION
// ============================================================

/**
 * Returns the configured blockchain chain ID.
 *
 * @returns {number} Configured chain ID.
 * @throws {Error} If the chain ID is invalid.
 */
function getConfiguredChainId() {

    const chainId = Number(NETWORK?.CHAIN_ID);

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0
    ) {
        throw new Error(
            "Centralized network chain ID is invalid."
        );
    }

    return chainId;
}

/**
 * Normalizes a chain ID into a valid number.
 *
 * @param {*} value - Raw chain ID.
 * @returns {number|null} Normalized chain ID.
 */
function normalizeChainId(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const chainId = Number(value);

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0
    ) {
        return null;
    }

    return chainId;
}

// ============================================================
// 3. APPKIT VALIDATION
// ============================================================

/**
 * Ensures that the shared AppKit instance is available.
 *
 * @returns {object} Shared AppKit modal instance.
 * @throws {Error} If AppKit is unavailable.
 */
function getAppKit() {

    if (
        !modal ||
        typeof modal.getState !== "function" ||
        typeof modal.getAddress !== "function" ||
        typeof modal.getChainId !== "function" ||
        typeof modal.open !== "function"
    ) {
        throw new Error(
            "Reown AppKit is not available or improperly initialized."
        );
    }

    return modal;
}

// ============================================================
// 4. CONNECTION STATUS
// ============================================================

/**
 * Creates a normalized connection status from wallet values.
 *
 * @param {string|null} address - Wallet address.
 * @param {*} rawChainId - Raw active chain ID.
 * @returns {object} Normalized connection status.
 */
function buildConnectionStatus(
    address,
    rawChainId
) {

    const normalizedAddress =
        typeof address === "string" && address.trim()
            ? address.trim()
            : null;

    const chainId = normalizeChainId(rawChainId);

    const polygonConnected =
        chainId !== null &&
        chainId === getConfiguredChainId();

    return {

        connected: Boolean(normalizedAddress),

        address: normalizedAddress,

        chainId,

        isPolygon: polygonConnected,

        correctNetwork: polygonConnected

    };

}

// ============================================================
// 5. CALLBACK VALIDATION
// ============================================================

/**
 * Validates subscription callbacks.
 *
 * @param {Function} callback - Subscription callback.
 * @throws {TypeError} If callback is invalid.
 */
function validateCallback(callback) {

    if (typeof callback !== "function") {
        throw new TypeError(
            "Wallet subscription callback must be a function."
        );
    }

}

// ============================================================
// 6. SUBSCRIPTION CLEANUP
// ============================================================

/**
 * Creates a normalized unsubscribe function.
 *
 * @param {*} subscription - AppKit subscription result.
 * @returns {Function} Cleanup function.
 */
function createUnsubscribe(subscription) {

    if (typeof subscription === "function") {
        return subscription;
    }

    if (
        subscription &&
        typeof subscription.unsubscribe === "function"
    ) {
        return () => subscription.unsubscribe();
    }

    return () => {};

}

/**
 * Executes multiple cleanup functions safely.
 *
 * @param {Function[]} cleanups - Cleanup functions.
 * @returns {void}
 */
function cleanupSubscriptions(cleanups) {

    cleanups.forEach(unsubscribe => {

        try {

            unsubscribe();

        } catch (error) {

            console.warn(
                "[JosJis Wallet] Subscription cleanup failed:",
                error
            );

        }

    });

    cleanups.length = 0;

}

// ============================================================
// 7. GET WALLET STATE
// ============================================================

/**
 * Retrieves the current Reown AppKit wallet state.
 *
 * @returns {object} Current AppKit state.
 */
export function getWalletState() {

    return getAppKit().getState();

}

// ============================================================
// 8. GET CONNECTED ADDRESS
// ============================================================

/**
 * Retrieves the currently connected wallet address.
 *
 * @returns {string|null} Wallet address, or null if unavailable.
 */
export function getAddress() {

    const address = getAppKit().getAddress();

    return (
        typeof address === "string" &&
        address.trim()
    )
        ? address.trim()
        : null;

}

// ============================================================
// 9. GET ACTIVE CHAIN ID
// ============================================================

/**
 * Retrieves the currently selected blockchain chain ID.
 *
 * @returns {number|string|null} Active blockchain chain ID.
 */
export function getChainId() {

    return getAppKit().getChainId() ?? null;

}

// ============================================================
// 10. CHECK WALLET CONNECTION
// ============================================================

/**
 * Checks whether a wallet address is currently available.
 *
 * @returns {boolean} True if a wallet address is available.
 */
export function isConnected() {

    return Boolean(getAddress());

}

// ============================================================
// 11. CHECK POLYGON NETWORK
// ============================================================

/**
 * Checks whether the active network matches the configured network.
 *
 * @returns {boolean} True if the active chain matches Polygon.
 */
export function isPolygon() {

    const chainId = normalizeChainId(getChainId());

    return (
        chainId !== null &&
        chainId === getConfiguredChainId()
    );

}

// ============================================================
// 12. GET CONNECTION STATUS
// ============================================================

/**
 * Retrieves a summarized wallet connection status.
 *
 * @returns {object} Wallet connection information.
 */
export function getConnectionStatus() {

    const appKit = getAppKit();

    const address = appKit.getAddress();

    const chainId = appKit.getChainId();

    return buildConnectionStatus(
        address,
        chainId
    );

}

// ============================================================
// 13. GET WALLET SESSION SNAPSHOT
// ============================================================

/**
 * Retrieves a unified snapshot of the current wallet session.
 *
 * Wallet values and AppKit state are read during the same
 * snapshot operation.
 *
 * @returns {object} Wallet session snapshot.
 */
export function getSessionSnapshot() {

    const appKit = getAppKit();

    const state = appKit.getState();

    const address = appKit.getAddress();

    const chainId = appKit.getChainId();

    const status = buildConnectionStatus(
        address,
        chainId
    );

    return {

        ...status,

        state

    };

}

// ============================================================
// 14. OPEN CONNECT MODAL
// ============================================================

/**
 * Opens the Reown AppKit wallet connection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openConnectModal() {

    return getAppKit().open();

}

// ============================================================
// 15. OPEN NETWORK MODAL
// ============================================================

/**
 * Opens the Reown AppKit network selection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openNetworkModal() {

    return getAppKit().open({
        view: "Networks"
    });

}

// ============================================================
// 16. SUBSCRIBE TO APPKIT STATE
// ============================================================

/**
 * Subscribes to general AppKit state changes.
 *
 * @param {Function} callback - Function executed when state changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeState(callback) {

    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeState !== "function") {
        throw new Error(
            "AppKit state subscription is unavailable."
        );
    }

    return appKit.subscribeState(callback);

}

// ============================================================
// 17. SUBSCRIBE TO ACCOUNT CHANGES
// ============================================================

/**
 * Subscribes to wallet account changes.
 *
 * @param {Function} callback - Function executed when account changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeAccount(callback) {

    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeAccount !== "function") {
        throw new Error(
            "AppKit account subscription is unavailable."
        );
    }

    return appKit.subscribeAccount(callback);

}

// ============================================================
// 18. SUBSCRIBE TO NETWORK CHANGES
// ============================================================

/**
 * Subscribes to blockchain network changes.
 *
 * @param {Function} callback - Function executed when network changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeNetwork(callback) {

    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeNetwork !== "function") {
        throw new Error(
            "AppKit network subscription is unavailable."
        );
    }

    return appKit.subscribeNetwork(callback);

}

// ============================================================
// 19. SUBSCRIBE TO PROVIDER CHANGES
// ============================================================

/**
 * Subscribes to AppKit wallet provider changes.
 *
 * Provider adaptation and signer management remain the
 * responsibility of the Transaction Manager.
 *
 * @param {Function} callback - Function executed when providers change.
 * @returns {*} AppKit subscription result.
 */
export function subscribeProviders(callback) {

    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeProviders !== "function") {
        throw new Error(
            "AppKit provider subscription is unavailable."
        );
    }

    return appKit.subscribeProviders(callback);

}

// ============================================================
// 20. SUBSCRIBE TO UNIFIED WALLET SESSION
// ============================================================

/**
 * Subscribes to wallet session changes from AppKit.
 *
 * Each notification includes a fresh session snapshot
 * and the event type that triggered the notification.
 *
 * @param {Function} callback - Session change callback.
 * @param {object} options - Subscription options.
 * @param {boolean} options.emitCurrent - Emit the initial snapshot.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeSession(
    callback,
    options = {}
) {

    validateCallback(callback);

    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
        throw new TypeError(
            "Wallet subscription options must be an object."
        );
    }

    const appKit = getAppKit();

    const emitCurrent =
        options.emitCurrent !== false;

    const cleanups = [];

    let active = true;

    /**
     * Sends the latest session snapshot to the subscriber.
     *
     * @param {string} eventType - Source of the update.
     * @returns {void}
     */
    function notify(eventType) {

        if (!active) {
            return;
        }

        try {

            const snapshot = getSessionSnapshot();

            callback(snapshot, {

                type: eventType,

                timestamp: Date.now()

            });

        } catch (error) {

            console.error(
                "[JosJis Wallet] Session notification failed:",
                error
            );

        }

    }

    /**
     * Registers an AppKit subscription.
     *
     * @param {string} methodName - AppKit subscription method.
     * @param {string} eventType - Event identifier.
     * @returns {void}
     */
    function registerSubscription(
        methodName,
        eventType
    ) {

        const subscribe = appKit[methodName];

        if (typeof subscribe !== "function") {
            return;
        }

        const subscription = subscribe.call(
            appKit,
            () => notify(eventType)
        );

        cleanups.push(
            createUnsubscribe(subscription)
        );

    }

    try {

        registerSubscription(
            "subscribeState",
            "state"
        );

        registerSubscription(
            "subscribeAccount",
            "account"
        );

        registerSubscription(
            "subscribeNetwork",
            "network"
        );

        registerSubscription(
            "subscribeProviders",
            "provider"
        );

        if (emitCurrent) {
            notify("initial");
        }

    } catch (error) {

        active = false;

        cleanupSubscriptions(cleanups);

        throw error;

    }

    /**
     * Stops all AppKit subscriptions created by this function.
     *
     * @returns {void}
     */
    return function unsubscribeSession() {

        if (!active) {
            return;
        }

        active = false;

        cleanupSubscriptions(cleanups);

    };

}

// ============================================================
// 21. GET WALLET INFORMATION
// ============================================================

/**
 * Retrieves summarized wallet information.
 *
 * @returns {object} Wallet information.
 */
export function getWalletInfo() {

    const status = getConnectionStatus();

    return {

        ...status,

        shortAddress: status.address
            ? `${status.address.slice(0, 6)}...${status.address.slice(-4)}`
            : null

    };

}

// ============================================================
// 22. EXPORT SHARED APPKIT INSTANCE
// ============================================================

/**
 * Re-exports the shared Reown AppKit modal instance.
 */
export {
    modal
};
