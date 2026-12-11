
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: WALLET MANAGER
 * FILE: assets/js/core/wallet-manager.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides a centralized interface for accessing and managing
 * wallet connection information through Reown AppKit.
 *
 * RESPONSIBILITIES:
 * - Retrieve the current wallet state and connected address.
 * - Retrieve the active blockchain chain ID.
 * - Check wallet connection and network status.
 * - Provide summarized wallet connection information.
 * - Open wallet connection and network selection modals.
 * - Subscribe to wallet, account, network, and provider changes.
 *
 * DEPENDENCIES:
 * - web3-config.js: Shared Reown AppKit modal instance.
 * - contract-registry.js: Centralized network configuration.
 *
 * ARCHITECTURE:
 * This module manages wallet connection state and AppKit subscriptions.
 * It does not create providers, manage signers, or execute transactions.
 *
 * Provider adaptation and transaction signing are handled
 * by the Transaction Manager.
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
 * Validates the centralized network configuration.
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
        typeof modal.getChainId !== "function"
    ) {
        throw new Error(
            "Reown AppKit is not available or improperly initialized."
        );
    }

    return modal;
}

// ============================================================
// 4. CALLBACK VALIDATION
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
// 5. GET WALLET STATE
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
// 6. GET CONNECTED ADDRESS
// ============================================================

/**
 * Retrieves the currently connected wallet address.
 *
 * @returns {string|null} Wallet address, or null if unavailable.
 */
export function getAddress() {

    return getAppKit().getAddress() || null;

}

// ============================================================
// 7. GET ACTIVE CHAIN ID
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
// 8. CHECK WALLET CONNECTION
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
// 9. CHECK POLYGON NETWORK
// ============================================================

/**
 * Checks whether the active network matches the configured network.
 *
 * @returns {boolean} True if the active chain matches Polygon.
 */
export function isPolygon() {

    const chainId = getChainId();

    return (
        chainId !== null &&
        Number(chainId) === getConfiguredChainId()
    );

}

// ============================================================
// 10. GET CONNECTION STATUS
// ============================================================

/**
 * Retrieves a summarized wallet connection status.
 *
 * @returns {object} Wallet connection information.
 */
export function getConnectionStatus() {

    const address = getAddress();

    const rawChainId = getChainId();

    const chainId =
        rawChainId !== null &&
        rawChainId !== undefined &&
        rawChainId !== ""
            ? Number(rawChainId)
            : null;

    const validChainId =
        chainId !== null &&
        Number.isSafeInteger(chainId) &&
        chainId > 0;

    const polygonConnected =
        validChainId &&
        chainId === getConfiguredChainId();

    return {

        connected: Boolean(address),

        address: address || null,

        chainId: validChainId
            ? chainId
            : null,

        isPolygon: Boolean(polygonConnected),

        correctNetwork: Boolean(polygonConnected)

    };

}

// ============================================================
// 11. OPEN CONNECT MODAL
// ============================================================

/**
 * Opens the Reown AppKit wallet connection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openConnectModal() {

    const appKit = getAppKit();

    return appKit.open();

}

// ============================================================
// 12. OPEN NETWORK MODAL
// ============================================================

/**
 * Opens the Reown AppKit network selection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openNetworkModal() {

    const appKit = getAppKit();

    return appKit.open({
        view: "Networks"
    });

}

// ============================================================
// 13. SUBSCRIBE TO APPKIT STATE
// ============================================================

/**
 * Subscribes to general AppKit state changes.
 *
 * @param {Function} callback - Function executed when state changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeState(callback) {

    validateCallback(callback);

    return getAppKit().subscribeState(callback);

}

// ============================================================
// 14. SUBSCRIBE TO ACCOUNT CHANGES
// ============================================================

/**
 * Subscribes to wallet account changes.
 *
 * @param {Function} callback - Function executed when account changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeAccount(callback) {

    validateCallback(callback);

    return getAppKit().subscribeAccount(callback);

}

// ============================================================
// 15. SUBSCRIBE TO NETWORK CHANGES
// ============================================================

/**
 * Subscribes to blockchain network changes.
 *
 * @param {Function} callback - Function executed when network changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeNetwork(callback) {

    validateCallback(callback);

    return getAppKit().subscribeNetwork(callback);

}

// ============================================================
// 16. SUBSCRIBE TO PROVIDER CHANGES
// ============================================================

/**
 * Subscribes to AppKit wallet provider changes.
 *
 * The callback receives the available provider collection,
 * which may contain an EVM provider under the eip155 namespace.
 *
 * Provider adaptation and signer management remain the
 * responsibility of the Transaction Manager.
 *
 * @param {Function} callback - Function executed when providers change.
 * @returns {*} AppKit subscription result.
 */
export function subscribeProviders(callback) {

    validateCallback(callback);

    return getAppKit().subscribeProviders(callback);

}

// ============================================================
// 17. GET WALLET INFORMATION
// ============================================================

/**
 * Retrieves summarized wallet information.
 *
 * Includes connection status and a shortened wallet address
 * suitable for displaying in the user interface.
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
// 18. EXPORT SHARED APPKIT INSTANCE
// ============================================================

/**
 * Re-exports the shared Reown AppKit modal instance.
 */
export {
    modal
};
