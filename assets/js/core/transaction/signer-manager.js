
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
 * - Prevents stale signer reuse.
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

registerProviderSessionInvalidator(
    invalidateSignerSession
);

// ============================================================
// 6. WALLET VALIDATION
// ============================================================

function validateWallet() {
    const address = getAddress();
    const chainId = Number(getChainId());

    if (
        typeof address !== "string" ||
        !address.trim()
    ) {
        throw new Error(
            "Wallet is not connected."
        );
    }

    if (chainId !== NETWORK_CHAIN_ID) {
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
// 7. SESSION VALIDATION
// ============================================================

function assertWalletSession(
    generation,
    expectedAddress,
    expectedProvider
) {
    if (
        generation !== getSessionGeneration()
    ) {
        throw new Error(
            "Wallet session changed. Please retry the operation."
        );
    }

    const currentAddress = getAddress();
    const currentChainId = Number(getChainId());

    if (
        !currentAddress ||
        currentAddress.toLowerCase() !==
            expectedAddress.toLowerCase()
    ) {
        throw new Error(
            "Active wallet account changed."
        );
    }

    if (currentChainId !== NETWORK_CHAIN_ID) {
        throw new Error(
            "Wallet is no longer connected to the configured network."
        );
    }

    if (
        expectedProvider &&
        getWalletProvider() !== expectedProvider
    ) {
        throw new Error(
            "Wallet provider changed."
        );
    }

    return true;
}

// ============================================================
// 8. GET BROWSER PROVIDER
// ============================================================

export async function getBrowserProvider() {
    if (
        browserProvider &&
        getWalletProvider()
    ) {
        return browserProvider;
    }

    if (browserProviderPromise) {
        return browserProviderPromise;
    }

    const task = (async () => {
        const provider = await findWalletProvider();

        const generation = getSessionGeneration();

        if (
            !provider ||
            provider !== getWalletProvider()
        ) {
            throw new Error(
                "Wallet provider is unavailable."
            );
        }

        const instance = new BrowserProvider(
            provider,
            "any"
        );

        if (
            generation !== getSessionGeneration() ||
            provider !== getWalletProvider()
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
// 9. GET WALLET SIGNER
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

        assertWalletSession(
            generation,
            expectedAddress,
            activeProvider
        );

        const network = await provider.getNetwork();

        assertWalletSession(
            generation,
            expectedAddress,
            activeProvider
        );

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

        assertWalletSession(
            generation,
            expectedAddress,
            activeProvider
        );

        if (
            !Array.isArray(accounts) ||
            typeof accounts[0] !== "string"
        ) {
            throw new Error(
                "Wallet account is unavailable."
            );
        }

        let providerAccount;

        try {
            providerAccount = ethersGetAddress(
                accounts[0]
            );
        } catch {
            throw new Error(
                "Wallet provider returned an invalid account."
            );
        }

        if (
            providerAccount.toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Wallet address does not match the active wallet account."
            );
        }

        let signer = walletSigner;

        const cachedSignerValid =
            signer &&
            signerAddress &&
            signerAddress.toLowerCase() ===
                expectedAddress.toLowerCase();

        if (!cachedSignerValid) {
            signer = await provider.getSigner(
                expectedAddress
            );

            assertWalletSession(
                generation,
                expectedAddress,
                activeProvider
            );

            const actualAddress = await signer.getAddress();

            assertWalletSession(
                generation,
                expectedAddress,
                activeProvider
            );

            if (
                actualAddress.toLowerCase() !==
                expectedAddress.toLowerCase()
            ) {
                throw new Error(
                    "Signer does not match the active wallet address."
                );
            }

            walletSigner = signer;
            signerAddress = actualAddress;
        }

        const finalAddress = await signer.getAddress();

        assertWalletSession(
            generation,
            expectedAddress,
            activeProvider
        );

        if (
            finalAddress.toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Signer identity validation failed."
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
// 10. GET SIGNER SESSION
// ============================================================

export async function getSignerSession() {
    const signer = await getWalletSigner();

    const generation = getSessionGeneration();
    const expectedAddress = validateWallet();
    const activeProvider = getWalletProvider();

    if (!activeProvider) {
        throw new Error(
            "Wallet provider is unavailable."
        );
    }

    const provider = await getBrowserProvider();

    assertWalletSession(
        generation,
        expectedAddress,
        activeProvider
    );

    const address = await signer.getAddress();

    assertWalletSession(
        generation,
        expectedAddress,
        activeProvider
    );

    if (
        address.toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {
        throw new Error(
            "Signer session address validation failed."
        );
    }

    const network = await provider.getNetwork();

    assertWalletSession(
        generation,
        expectedAddress,
        activeProvider
    );

    if (
        Number(network.chainId) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Signer session network validation failed."
        );
    }

    return {
        signer,
        address,
        provider,
        chainId: NETWORK_CHAIN_ID,
        sessionGeneration: generation
    };
}

// ============================================================
// 11. SIGNER DIAGNOSTICS
// ============================================================

export async function diagnoseWalletSigner() {
    try {
        const session = await getSignerSession();

        const expectedAddress = validateWallet();

        const matched =
            expectedAddress.toLowerCase() ===
            session.address.toLowerCase();

        const correctNetwork =
            session.chainId === NETWORK_CHAIN_ID;

        return {
            success: matched && correctNetwork,

            walletAddress: expectedAddress,

            signerAddress: session.address,

            chainId: session.chainId,

            sessionGeneration: session.sessionGeneration,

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
// 12. DEFAULT EXPORT
// ============================================================

export default {
    getBrowserProvider,
    getWalletSigner,
    getSignerSession,
    diagnoseWalletSigner
};
