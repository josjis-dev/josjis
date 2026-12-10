/**
 * JosJis Ecosystem
 * Module: Wallet Manager
 * File: assets/js/core/wallet-manager.js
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
 * - contract-registry.js: Configured blockchain network information.
 *
 * ARCHITECTURE:
 * This module manages wallet connection state and AppKit subscriptions.
 * It does not create providers, manage signers, or execute transactions.
 *
 * Provider adaptation and transaction signing are handled
 * by the Transaction Manager.
 */

import { modal } from "../../../web3/web3-config.js";
import { NETWORK } from "./contract-registry.js";

/**
 * Retrieves the current Reown AppKit wallet state.
 *
 * @returns {object} Current AppKit state.
 */
export function getWalletState() {
    return modal.getState();
}

/**
 * Retrieves the currently connected wallet address.
 *
 * @returns {string|null} Wallet address, or null if unavailable.
 */
export function getAddress() {
    return modal.getAddress();
}

/**
 * Retrieves the currently selected blockchain chain ID.
 *
 * @returns {number|string|null} Active chain ID.
 */
export function getChainId() {
    return modal.getChainId();
}

/**
 * Checks whether a wallet address is currently available.
 *
 * @returns {boolean} True if a wallet address is available.
 */
export function isConnected() {
    return Boolean(getAddress());
}

/**
 * Checks whether the active network is Polygon Mainnet.
 *
 * @returns {boolean} True if the active chain matches Polygon Mainnet.
 */
export function isPolygon() {
    return Number(getChainId()) === NETWORK.CHAIN_ID;
}

/**
 * Retrieves a summarized wallet connection status.
 *
 * @returns {object} Wallet connection status information.
 * @property {boolean} connected - Whether a wallet is connected.
 * @property {string|null} address - Connected wallet address.
 * @property {number|null} chainId - Active blockchain chain ID.
 * @property {boolean} isPolygon - Whether the active chain is Polygon.
 * @property {boolean} correctNetwork - Whether the active chain matches the configured network.
 */
export function getConnectionStatus() {
    const address = getAddress();
    const chainId = Number(getChainId());

    return {
        connected: Boolean(address),
        address: address || null,
        chainId: chainId || null,
        isPolygon: chainId === NETWORK.CHAIN_ID,
        correctNetwork: chainId === NETWORK.CHAIN_ID
    };
}

/**
 * Opens the Reown AppKit wallet connection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openConnectModal() {
    return modal.open();
}

/**
 * Opens the Reown AppKit network selection modal.
 *
 * @returns {*} Result returned by modal.open().
 */
export function openNetworkModal() {
    return modal.open({ view: "Networks" });
}

/**
 * Subscribes to general AppKit state changes.
 *
 * @param {Function} callback - Function executed when state changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeState(callback) {
    return modal.subscribeState(callback);
}

/**
 * Subscribes to wallet account changes.
 *
 * @param {Function} callback - Function executed when account changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeAccount(callback) {
    return modal.subscribeAccount(callback);
}

/**
 * Subscribes to blockchain network changes.
 *
 * @param {Function} callback - Function executed when network changes.
 * @returns {*} AppKit subscription result.
 */
export function subscribeNetwork(callback) {
    return modal.subscribeNetwork(callback);
}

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
    return modal.subscribeProviders(callback);
}

/**
 * Retrieves summarized wallet information.
 *
 * Includes connection status and a shortened wallet address
 * suitable for displaying in the user interface.
 *
 * @returns {object} Wallet information with shortened address.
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

/**
 * Re-exports the shared Reown AppKit modal instance.
 *
 * @returns {object} Shared AppKit modal instance.
 */
export { modal };
