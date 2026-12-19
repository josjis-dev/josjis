
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION PROVIDER MANAGER
 * FILE: assets/js/core/transaction/provider-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Manages wallet providers used for signed transactions.
 *
 * SECURITY:
 * - Only accepts EIP-1193 providers.
 * - Uses the configured CAIP-2 network identifier.
 * - Invalidates transaction sessions on wallet changes.
 * - Never uses public RPC as a transaction signer.
 *
 * ARCHITECTURE:
 * - Wallet state and AppKit access come from Wallet Manager.
 * - Network configuration comes from Contract Registry.
 * - Transaction signing uses the connected wallet provider.
 *
 * ============================================================
 */

// ============================================================
// 1. CORE DEPENDENCIES
// ============================================================

import { NETWORK } from "../contract-registry.js";

import {
    getAddress,
    modal
} from "../wallet-manager.js";

// ============================================================
// 2. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CHAIN_ID = Number(NETWORK.CHAIN_ID);

if (
    !Number.isSafeInteger(NETWORK_CHAIN_ID) ||
    NETWORK_CHAIN_ID <= 0
) {
    throw new Error(
        "Invalid configured network chain ID."
    );
}

const NETWORK_CAIP2 = `eip155:${NETWORK_CHAIN_ID}`;

// ============================================================
// 3. PROVIDER STATE
// ============================================================

let rawWalletProvider = null;
let walletProvider = null;
let providerPromise = null;
let sessionGeneration = 0;

const adapterCache = new WeakMap();

const ADAPTER_MARKER = Symbol.for(
    "JOSJIS_CORE_EIP1193_ADAPTER"
);

let sessionInvalidator = null;

// ============================================================
// 4. SESSION INVALIDATION
// ============================================================

export function registerProviderSessionInvalidator(callback) {
    if (
        callback !== null &&
        typeof callback !== "function"
    ) {
        throw new Error(
            "Invalid provider session invalidator."
        );
    }

    sessionInvalidator = callback;
}

export function getSessionGeneration() {
    return sessionGeneration;
}

function invalidateProviderSession() {
    sessionGeneration++;

    if (typeof sessionInvalidator === "function") {
        try {
            sessionInvalidator();
        } catch (error) {
            console.warn(
                "[josjis] Unable to invalidate signer session:",
                error?.message || String(error)
            );
        }
    }
}

// ============================================================
// 5. PROVIDER LISTENER HELPERS
// ============================================================

function removeProviderListener(
    provider,
    event,
    listener
) {
    if (!provider) {
        return;
    }

    try {
        if (
            typeof provider.removeListener === "function"
        ) {
            provider.removeListener(event, listener);
            return;
        }

        if (typeof provider.off === "function") {
            provider.off(event, listener);
        }
    } catch (error) {
        console.warn(
            "[josjis] Unable to remove provider listener:",
            error?.message || String(error)
        );
    }
}

// ============================================================
// 6. PROVIDER EVENT HANDLERS
// ============================================================

function handleAccountsChanged() {
    invalidateProviderSession();
}

function handleChainChanged() {
    invalidateProviderSession();
}

function handleProviderDisconnect() {
    clearWalletSession();
}

function attachProviderListeners(provider) {
    if (
        !provider ||
        typeof provider.on !== "function"
    ) {
        return;
    }

    provider.on(
        "accountsChanged",
        handleAccountsChanged
    );

    provider.on(
        "chainChanged",
        handleChainChanged
    );

    provider.on(
        "disconnect",
        handleProviderDisconnect
    );
}

function detachProviderListeners(provider) {
    removeProviderListener(
        provider,
        "accountsChanged",
        handleAccountsChanged
    );

    removeProviderListener(
        provider,
        "chainChanged",
        handleChainChanged
    );

    removeProviderListener(
        provider,
        "disconnect",
        handleProviderDisconnect
    );
}

// ============================================================
// 7. PROVIDER DETECTION
// ============================================================

function isUniversalProvider(provider) {
    return Boolean(
        provider &&
        provider.rpcProviders &&
        typeof provider.request === "function"
    );
}

// ============================================================
// 8. PROVIDER ADAPTER
// ============================================================

function createProviderAdapter(provider) {
    if (
        !provider ||
        typeof provider.request !== "function"
    ) {
        throw new Error(
            "Invalid wallet provider."
        );
    }

    if (provider[ADAPTER_MARKER]) {
        return provider;
    }

    if (adapterCache.has(provider)) {
        return adapterCache.get(provider);
    }

    const universal = isUniversalProvider(provider);

    const adapter = {
        [ADAPTER_MARKER]: true,

        request(args) {
            if (
                !args ||
                typeof args.method !== "string"
            ) {
                throw new Error(
                    "Invalid JSON-RPC request."
                );
            }

            if (universal) {
                return provider.request(
                    args,
                    NETWORK_CAIP2
                );
            }

            return provider.request(args);
        },

        on(event, listener) {
            provider.on?.(event, listener);
            return adapter;
        },

        removeListener(event, listener) {
            removeProviderListener(
                provider,
                event,
                listener
            );

            return adapter;
        },

        off(event, listener) {
            removeProviderListener(
                provider,
                event,
                listener
            );

            return adapter;
        }
    };

    adapterCache.set(provider, adapter);

    return adapter;
}

// ============================================================
// 9. SET WALLET PROVIDER
// ============================================================

export function setWalletProvider(provider) {
    if (!provider) {
        clearWalletSession();
        return false;
    }

    const adapter = createProviderAdapter(provider);

    if (
        walletProvider === adapter &&
        rawWalletProvider === provider
    ) {
        return true;
    }

    clearWalletSession();

    rawWalletProvider = provider;
    walletProvider = adapter;

    attachProviderListeners(provider);

    return true;
}

// ============================================================
// 10. GET WALLET PROVIDER
// ============================================================

export function getWalletProvider() {
    return walletProvider;
}

export function getRawWalletProvider() {
    return rawWalletProvider;
}

// ============================================================
// 11. CLEAR WALLET SESSION
// ============================================================

export function clearWalletSession() {
    const previousProvider = rawWalletProvider;

    if (previousProvider) {
        detachProviderListeners(previousProvider);
    }

    rawWalletProvider = null;
    walletProvider = null;
    providerPromise = null;

    invalidateProviderSession();
}

// ============================================================
// 12. FIND WALLET PROVIDER
// ============================================================

export async function findWalletProvider() {
    if (walletProvider) {
        return walletProvider;
    }

    if (providerPromise) {
        return providerPromise;
    }

    const generation = sessionGeneration;

    const task = (async () => {
        const expectedAddress = getAddress();

        if (!expectedAddress) {
            throw new Error(
                "No connected wallet account is available."
            );
        }

        if (
            modal &&
            typeof modal.getWalletProvider === "function"
        ) {
            try {
                const provider =
                    await modal.getWalletProvider();

                if (provider) {
                    if (
                        generation !== sessionGeneration
                    ) {
                        throw new Error(
                            "Wallet session changed during provider initialization."
                        );
                    }

                    setWalletProvider(provider);

                    return walletProvider;
                }
            } catch (error) {
                if (
                    generation !== sessionGeneration
                ) {
                    throw error;
                }

                console.warn(
                    "[josjis] AppKit provider unavailable:",
                    error?.message || String(error)
                );
            }
        }

        if (
            typeof window !== "undefined" &&
            window.ethereum &&
            typeof window.ethereum.request === "function"
        ) {
            const injectedProvider = window.ethereum;

            const accounts =
                await injectedProvider.request({
                    method: "eth_accounts"
                });

            const account =
                Array.isArray(accounts) &&
                typeof accounts[0] === "string"
                    ? accounts[0]
                    : null;

            if (
                account &&
                account.toLowerCase() ===
                    expectedAddress.toLowerCase()
            ) {
                if (
                    generation !== sessionGeneration
                ) {
                    throw new Error(
                        "Wallet session changed during provider initialization."
                    );
                }

                setWalletProvider(injectedProvider);

                return walletProvider;
            }
        }

        throw new Error(
            "Transaction provider is unavailable. Connect your wallet through AppKit."
        );
    })();

    providerPromise = task;

    try {
        return await task;
    } finally {
        if (providerPromise === task) {
            providerPromise = null;
        }
    }
}

// ============================================================
// 13. DEFAULT EXPORT
// ============================================================

export default {
    setWalletProvider,
    getWalletProvider,
    getRawWalletProvider,
    clearWalletSession,
    findWalletProvider,
    getSessionGeneration,
    registerProviderSessionInvalidator
};
