
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION SIGNER MANAGER
 * FILE: assets/js/core/transaction/signer-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Manages ethers BrowserProvider and wallet signer sessions.
 *
 * SECURITY:
 * - Validates the configured network.
 * - Matches the signer with the active wallet account.
 * - Detects wallet session changes.
 * - Never uses public RPC as a transaction signer.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency is missing from central configuration."
    );
}

const {
    BrowserProvider,
    getAddress: ethersGetAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// 2. CORE MODULES
// ============================================================

import {
    NETWORK
} from "../contract-registry.js";

import {
    getAddress,
    getChainId
} from "../wallet-manager.js";

import {
    findWalletProvider,
    getWalletProvider,
    getSessionGeneration,
    registerProviderSessionInvalidator
} from "./provider-manager.js";

// ============================================================
// 3. NETWORK CONFIGURATION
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

// ============================================================
// 4. SIGNER STATE
// ============================================================

let browserProvider = null;
let walletSigner = null;
let signerAddress = null;

let browserProviderPromise = null;
let signerPromise = null;

// ============================================================
// 5. PROVIDER CLEANUP
// ============================================================

function destroyBrowserProvider(provider) {
    if (!provider) {
        return;
    }

    try {
        if (typeof provider.destroy === "function") {
            provider.destroy();
        }
    } catch (error) {
        console.warn(
            "[josjis] Unable to destroy BrowserProvider:",
            error?.message || String(error)
        );
    }
}

function invalidateSignerSession() {
    const previousProvider = browserProvider;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    browserProviderPromise = null;
    signerPromise = null;

    destroyBrowserProvider(previousProvider);
}

// Register cleanup when the provider session changes.
registerProviderSessionInvalidator(
    invalidateSignerSession
);

// ============================================================
// 6. WALLET VALIDATION
// ============================================================

function validateWallet() {
    const address = getAddress();

    if (
        typeof address !== "string" ||
        !address.trim()
    ) {
        throw new Error(
            "Wallet is not connected."
        );
    }

    if (
        Number(getChainId()) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Please switch to the configured network."
        );
    }

    try {
        return ethersGetAddress(address);
    } catch {
        throw new Error(
            "Invalid wallet address."
        );
    }
}

// ============================================================
// 7. GET BROWSER PROVIDER
// ============================================================

export async function getBrowserProvider() {
    if (browserProvider) {
        return browserProvider;
    }

    if (browserProviderPromise) {
        return browserProviderPromise;
    }

    const task = (async () => {
        const provider = await findWalletProvider();
        const generation = getSessionGeneration();

        const instance = new BrowserProvider(
            provider,
            "any"
        );

        if (
            generation !== getSessionGeneration() ||
            getWalletProvider() !== provider
        ) {
            destroyBrowserProvider(instance);

            throw new Error(
                "Wallet session changed during BrowserProvider initialization."
            );
        }

        browserProvider = instance;

        return instance;
    })();

    browserProviderPromise = task;

    try {
        return await task;
    } finally {
        if (browserProviderPromise === task) {
            browserProviderPromise = null;
        }
    }
}

// ============================================================
// 8. GET WALLET SIGNER
// ============================================================

export async function getWalletSigner() {
    if (signerPromise) {
        return signerPromise;
    }

    const task = (async () => {
        const provider = await getBrowserProvider();

        const generation = getSessionGeneration();
        const expectedAddress = validateWallet();
        const activeProvider = getWalletProvider();

        if (!activeProvider) {
            throw new Error(
                "Wallet provider is unavailable."
            );
        }

        const network = await provider.getNetwork();

        if (
            Number(network.chainId) !== NETWORK_CHAIN_ID
        ) {
            throw new Error(
                "Wallet provider is not connected to the configured network."
            );
        }

        const accounts = await activeProvider.request({
            method: "eth_accounts"
        });

        if (
            !Array.isArray(accounts) ||
            typeof accounts[0] !== "string"
        ) {
            throw new Error(
                "Wallet account is unavailable."
            );
        }

        if (
            accounts[0].toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Wallet address does not match the active wallet account."
            );
        }

        if (
            generation !== getSessionGeneration()
        ) {
            throw new Error(
                "Wallet session changed."
            );
        }

        let signer = walletSigner;

        if (
            !signer ||
            !signerAddress ||
            signerAddress.toLowerCase() !==
                expectedAddress.toLowerCase()
        ) {
            signer = await provider.getSigner(
                expectedAddress
            );

            const actualAddress =
                await signer.getAddress();

            if (
                actualAddress.toLowerCase() !==
                expectedAddress.toLowerCase()
            ) {
                throw new Error(
                    "Signer does not match the active wallet address."
                );
            }

            if (
                generation !== getSessionGeneration()
            ) {
                throw new Error(
                    "Wallet session changed."
                );
            }

            walletSigner = signer;
            signerAddress = actualAddress;
        }

        const finalAddress = await signer.getAddress();

        if (
            finalAddress.toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Signer identity validation failed."
            );
        }

        if (
            generation !== getSessionGeneration()
        ) {
            throw new Error(
                "Wallet session changed."
            );
        }

        return signer;
    })();

    signerPromise = task;

    try {
        return await task;
    } catch (error) {
        if (signerPromise === task) {
            walletSigner = null;
            signerAddress = null;
        }

        throw error;
    } finally {
        if (signerPromise === task) {
            signerPromise = null;
        }
    }
}

// ============================================================
// 9. GET SIGNER SESSION
// ============================================================

export async function getSignerSession() {
    const signer = await getWalletSigner();
    const address = await signer.getAddress();
    const provider = await getBrowserProvider();

    return {
        signer,
        address,
        provider,
        chainId: NETWORK_CHAIN_ID
    };
}

// ============================================================
// 10. SIGNER DIAGNOSTICS
// ============================================================

export async function diagnoseWalletSigner() {
    try {
        const expectedAddress = validateWallet();
        const signer = await getWalletSigner();

        const actualAddress = await signer.getAddress();

        const provider = await getBrowserProvider();
        const network = await provider.getNetwork();

        const correctNetwork =
            Number(network.chainId) === NETWORK_CHAIN_ID;

        const matched =
            expectedAddress.toLowerCase() ===
            actualAddress.toLowerCase();

        return {
            success: correctNetwork && matched,

            walletAddress: expectedAddress,

            signerAddress: actualAddress,

            chainId: Number(network.chainId),

            matched,

            correctNetwork
        };
    } catch (error) {
        return {
            success: false,
            error: error?.message || String(error)
        };
    }
}

// ============================================================
// 11. DEFAULT EXPORT
// ============================================================

export default {
    getBrowserProvider,
    getWalletSigner,
    getSignerSession,
    diagnoseWalletSigner
};
