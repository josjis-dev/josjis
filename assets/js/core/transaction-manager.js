
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: TRANSACTION MANAGER
 * FILE: assets/js/core/transaction-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Provides centralized wallet-connected blockchain transactions.
 *
 * RESPONSIBILITIES:
 * - Validate wallet connection and network.
 * - Detect and adapt EIP-1193 wallet providers.
 * - Manage BrowserProvider and wallet signer instances.
 * - Prevent duplicate concurrent provider and signer initialization.
 * - Invalidate sessions when wallet state changes.
 * - Verify signer identity against the active AppKit account.
 * - Execute ERC20 and native POL transfers.
 * - Execute ERC20 approval transactions.
 * - Read ERC20 allowances through RPC Manager.
 * - Wait for transaction confirmations.
 * - Generate explorer URLs.
 * - Diagnose wallet signer connectivity.
 *
 * SECURITY:
 * - Validate wallet and recipient addresses.
 * - Verify the active network before transactions.
 * - Verify signer identity before transactions.
 * - Validate token amounts using exact decimal parsing.
 * - Never use the public RPC provider as a transaction signer.
 */

/**
 * ============================================================
 * 1. CENTRAL CONFIGURATION
 * ============================================================
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency is missing from central configuration."
    );
}

const {
    Contract,
    BrowserProvider,
    parseUnits,
    formatUnits,
    getAddress: ethersGetAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

/**
 * ============================================================
 * 2. CORE MODULES
 * ============================================================
 */

import {
    CONTRACTS,
    ABIS,
    NETWORK,
    NATIVE_TOKEN
} from "./contract-registry.js";

import {
    getAddress,
    getChainId
} from "./wallet-manager.js";

import {
    rpcRequest
} from "./rpc-manager.js";

import {
    modal
} from "../../../web3/web3-config.js";

/**
 * ============================================================
 * 3. CONFIGURATION CONSTANTS
 * ============================================================
 */

const NETWORK_CHAIN_ID = Number(NETWORK.CHAIN_ID);

if (
    !Number.isSafeInteger(NETWORK_CHAIN_ID) ||
    NETWORK_CHAIN_ID <= 0
) {
    throw new Error("Invalid configured network chain ID.");
}

const POLYGON_CAIP2 = `eip155:${NETWORK_CHAIN_ID}`;

const TRANSACTION_CONFIRMATIONS = Number(
    APP_CONFIG.staking?.transaction?.confirmations ?? 1
);

if (
    !Number.isSafeInteger(TRANSACTION_CONFIRMATIONS) ||
    TRANSACTION_CONFIRMATIONS <= 0
) {
    throw new Error("Invalid transaction confirmation configuration.");
}

const EXPLORER_BASE_URL = NETWORK.EXPLORER;

if (
    typeof EXPLORER_BASE_URL !== "string" ||
    !EXPLORER_BASE_URL.trim()
) {
    throw new Error("Blockchain explorer configuration is missing.");
}

/**
 * ============================================================
 * 4. SESSION STATE
 * ============================================================
 */

let rawWalletProvider = null;
let walletProvider = null;

let browserProvider = null;
let walletSigner = null;
let signerAddress = null;

let providerPromise = null;
let browserProviderPromise = null;
let signerPromise = null;

let sessionGeneration = 0;

const adapterCache = new WeakMap();

const ADAPTER_MARKER = Symbol.for(
    "JOSJIS_CORE_EIP1193_ADAPTER"
);

/**
 * ============================================================
 * 5. PROVIDER EVENT MANAGEMENT
 * ============================================================
 */

/**
 * Remove an event listener from a provider.
 */
function removeProviderListener(provider, event, listener) {
    if (!provider) {
        return;
    }

    if (typeof provider.removeListener === "function") {
        provider.removeListener(event, listener);
        return;
    }

    if (typeof provider.off === "function") {
        provider.off(event, listener);
    }
}

/**
 * Invalidate cached ethers wallet instances.
 *
 * The provider connection is preserved.
 */
function invalidateSignerSession() {
    sessionGeneration++;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    browserProviderPromise = null;
    signerPromise = null;
}

/**
 * Handle wallet account changes.
 */
function handleAccountsChanged() {
    invalidateSignerSession();
}

/**
 * Handle wallet network changes.
 */
function handleChainChanged() {
    invalidateSignerSession();
}

/**
 * Handle provider disconnection.
 */
function handleProviderDisconnect() {
    clearWalletSession();
}

/**
 * Attach provider lifecycle listeners.
 */
function attachProviderListeners(provider) {
    if (!provider || typeof provider.on !== "function") {
        return;
    }

    provider.on("accountsChanged", handleAccountsChanged);
    provider.on("chainChanged", handleChainChanged);
    provider.on("disconnect", handleProviderDisconnect);
}

/**
 * Detach provider lifecycle listeners.
 */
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

/**
 * ============================================================
 * 6. WALLET VALIDATION
 * ============================================================
 */

/**
 * Validate the active wallet connection and network.
 */
function validateWallet() {
    const address = getAddress();

    if (
        typeof address !== "string" ||
        !address.trim()
    ) {
        throw new Error("Wallet is not connected.");
    }

    if (Number(getChainId()) !== NETWORK_CHAIN_ID) {
        throw new Error("Please switch to the configured network.");
    }

    return validateAddress(address);
}

/**
 * ============================================================
 * 7. ADDRESS VALIDATION
 * ============================================================
 */

/**
 * Validate and normalize an Ethereum-compatible address.
 */
function validateAddress(address) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        throw new Error("Invalid wallet address.");
    }

    try {
        return ethersGetAddress(address);
    } catch {
        throw new Error("Invalid wallet address.");
    }
}

/**
 * ============================================================
 * 8. PROVIDER DETECTION
 * ============================================================
 */

/**
 * Detect a Reown Universal Provider.
 */
function isUniversalProvider(provider) {
    return Boolean(
        provider &&
        provider.rpcProviders &&
        typeof provider.request === "function"
    );
}

/**
 * ============================================================
 * 9. PROVIDER ADAPTER
 * ============================================================
 */

/**
 * Create a normalized EIP-1193 provider adapter.
 */
function createProviderAdapter(provider) {
    if (
        !provider ||
        typeof provider.request !== "function"
    ) {
        throw new Error("Invalid wallet provider.");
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
                throw new Error("Invalid JSON-RPC request.");
            }

            if (universal) {
                return provider.request(
                    args,
                    POLYGON_CAIP2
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

/**
 * ============================================================
 * 10. SET WALLET PROVIDER
 * ============================================================
 */

/**
 * Set the active wallet provider.
 *
 * Replacing a provider invalidates all cached wallet instances.
 */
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

/**
 * ============================================================
 * 11. GET WALLET PROVIDER
 * ============================================================
 */

/**
 * Return the active normalized wallet provider.
 */
export function getWalletProvider() {
    return walletProvider;
}

/**
 * ============================================================
 * 12. CLEAR WALLET SESSION
 * ============================================================
 */

/**
 * Clear cached wallet provider and signer references.
 *
 * This does not disconnect the wallet from AppKit.
 */
export function clearWalletSession() {
    const previousProvider = rawWalletProvider;

    sessionGeneration++;

    if (previousProvider) {
        detachProviderListeners(previousProvider);
    }

    rawWalletProvider = null;
    walletProvider = null;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    providerPromise = null;
    browserProviderPromise = null;
    signerPromise = null;
}

/**
 * ============================================================
 * 13. FIND WALLET PROVIDER
 * ============================================================
 */

/**
 * Find an available wallet provider.
 *
 * Detection order:
 * 1. Existing provider.
 * 2. AppKit provider.
 * 3. Matching injected provider.
 */
async function findWalletProvider() {
    if (walletProvider) {
        return walletProvider;
    }

    if (providerPromise) {
        return providerPromise;
    }

    const generation = sessionGeneration;

    providerPromise = (async () => {
        const expectedAddress = getAddress();

        if (
            modal &&
            typeof modal.getWalletProvider === "function"
        ) {
            try {
                const provider = await modal.getWalletProvider();

                if (provider) {
                    if (generation !== sessionGeneration) {
                        throw new Error(
                            "Wallet session changed during provider initialization."
                        );
                    }

                    setWalletProvider(provider);

                    return walletProvider;
                }
            } catch (error) {
                console.warn(
                    "[JosJis Core] AppKit provider unavailable:",
                    error?.message || String(error)
                );
            }
        }

        if (
            typeof window !== "undefined" &&
            window.ethereum &&
            typeof window.ethereum.request === "function"
        ) {
            const accounts = await window.ethereum.request({
                method: "eth_accounts"
            });

            const account =
                Array.isArray(accounts) &&
                typeof accounts[0] === "string"
                    ? accounts[0]
                    : null;

            if (
                account &&
                expectedAddress &&
                account.toLowerCase() ===
                    expectedAddress.toLowerCase()
            ) {
                if (generation !== sessionGeneration) {
                    throw new Error(
                        "Wallet session changed during provider initialization."
                    );
                }

                setWalletProvider(window.ethereum);

                return walletProvider;
            }
        }

        throw new Error(
            "Transaction provider is unavailable. Connect your wallet through AppKit."
        );
    })();

    try {
        return await providerPromise;
    } finally {
        providerPromise = null;
    }
}

/**
 * ============================================================
 * 14. GET BROWSER PROVIDER
 * ============================================================
 */

/**
 * Return the ethers BrowserProvider.
 *
 * Concurrent calls share the same initialization process.
 */
export async function getBrowserProvider() {
    if (browserProvider) {
        return browserProvider;
    }

    if (browserProviderPromise) {
        return browserProviderPromise;
    }

    const generation = sessionGeneration;

    browserProviderPromise = (async () => {
        const provider = await findWalletProvider();

        if (generation !== sessionGeneration) {
            throw new Error(
                "Wallet session changed during provider initialization."
            );
        }

        const instance = new BrowserProvider(
            provider,
            "any"
        );

        if (generation !== sessionGeneration) {
            instance.destroy?.();

            throw new Error(
                "Wallet session changed during provider initialization."
            );
        }

        browserProvider = instance;

        return instance;
    })();

    try {
        return await browserProviderPromise;
    } finally {
        browserProviderPromise = null;
    }
}

/**
 * ============================================================
 * 15. GET WALLET SIGNER
 * ============================================================
 */

/**
 * Retrieve and validate the active wallet signer.
 *
 * Concurrent calls share the same signer initialization.
 */
export async function getWalletSigner() {
    if (signerPromise) {
        return signerPromise;
    }

    const generation = sessionGeneration;

    signerPromise = (async () => {
        const expectedAddress = validateWallet();

        const provider = await getBrowserProvider();

        if (generation !== sessionGeneration) {
            throw new Error("Wallet session changed.");
        }

        const network = await provider.getNetwork();

        if (
            Number(network.chainId) !== NETWORK_CHAIN_ID
        ) {
            throw new Error(
                "Wallet provider is not connected to the configured network."
            );
        }

        if (!walletProvider) {
            throw new Error("Wallet provider is unavailable.");
        }

        const accounts = await walletProvider.request({
            method: "eth_accounts"
        });

        if (
            !Array.isArray(accounts) ||
            typeof accounts[0] !== "string"
        ) {
            throw new Error("Wallet account is unavailable.");
        }

        if (
            accounts[0].toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Wallet address does not match the active AppKit account."
            );
        }

        if (generation !== sessionGeneration) {
            throw new Error("Wallet session changed.");
        }

        let signer = walletSigner;

        if (
            !signer ||
            !signerAddress ||
            signerAddress.toLowerCase() !==
                expectedAddress.toLowerCase()
        ) {
            signer = await provider.getSigner(expectedAddress);

            const actualAddress = await signer.getAddress();

            if (
                actualAddress.toLowerCase() !==
                expectedAddress.toLowerCase()
            ) {
                throw new Error(
                    "Signer does not match the active wallet address."
                );
            }

            if (generation !== sessionGeneration) {
                throw new Error("Wallet session changed.");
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

        if (generation !== sessionGeneration) {
            throw new Error("Wallet session changed.");
        }

        return signer;
    })();

    try {
        return await signerPromise;
    } catch (error) {
        if (generation === sessionGeneration) {
            walletSigner = null;
            signerAddress = null;
        }

        throw error;
    } finally {
        signerPromise = null;
    }
}

/**
 * ============================================================
 * 16. GET SIGNER SESSION
 * ============================================================
 */

/**
 * Return validated wallet signer session information.
 */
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

/**
 * ============================================================
 * 17. GET WRITABLE ERC20 CONTRACT
 * ============================================================
 */

/**
 * Create an ERC20 contract connected to the wallet signer.
 */
async function getWritableToken(tokenName) {
    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20" ||
        !token.address ||
        !Number.isInteger(token.decimals)
    ) {
        throw new Error("ERC20 token is not registered correctly.");
    }

    const signer = await getWalletSigner();

    return new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );
}

/**
 * ============================================================
 * 18. PARSE TOKEN AMOUNT
 * ============================================================
 */

/**
 * Convert a human-readable token amount into its smallest unit.
 */
function parseTokenAmount(tokenName, amount) {
    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {
        throw new Error("ERC20 token is not registered.");
    }

    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error("Token amount is unavailable.");
    }

    const amountString = String(amount).trim();

    if (!/^\d+(\.\d+)?$/.test(amountString)) {
        throw new Error("Invalid token amount format.");
    }

    const value = parseUnits(
        amountString,
        token.decimals
    );

    if (value <= 0n) {
        throw new Error("Token amount must be greater than zero.");
    }

    return value;
}

/**
 * ============================================================
 * 19. PARSE NATIVE POL AMOUNT
 * ============================================================
 */

/**
 * Convert a human-readable POL amount into its smallest unit.
 */
function parseNativeAmount(amount) {
    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error("POL amount is unavailable.");
    }

    const amountString = String(amount).trim();

    if (!/^\d+(\.\d+)?$/.test(amountString)) {
        throw new Error("Invalid POL amount format.");
    }

    const value = parseUnits(
        amountString,
        NATIVE_TOKEN.decimals
    );

    if (value <= 0n) {
        throw new Error("POL amount must be greater than zero.");
    }

    return value;
}

/**
 * ============================================================
 * 20. VALIDATE TRANSACTION SESSION
 * ============================================================
 */

/**
 * Revalidate wallet state immediately before a transaction.
 */
async function validateTransactionSession() {
    const expectedAddress = validateWallet();

    const signer = await getWalletSigner();

    const actualAddress = await signer.getAddress();

    if (
        actualAddress.toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {
        clearWalletSession();

        throw new Error(
            "Wallet session changed before transaction submission."
        );
    }

    return signer;
}

/**
 * ============================================================
 * 21. TRANSFER ERC20 TOKEN
 * ============================================================
 */

/**
 * Submit an ERC20 token transfer transaction.
 */
export async function transferToken(
    tokenName,
    recipient,
    amount
) {
    const destination = validateAddress(recipient);

    const value = parseTokenAmount(
        tokenName,
        amount
    );

    const signer = await validateTransactionSession();

    const token = CONTRACTS[tokenName];

    const contract = new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );

    const tx = await contract.transfer(
        destination,
        value
    );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

/**
 * ============================================================
 * 22. TRANSFER NATIVE POL
 * ============================================================
 */

/**
 * Submit a native POL transfer transaction.
 */
export async function transferNative(
    recipient,
    amount
) {
    const destination = validateAddress(recipient);

    const value = parseNativeAmount(amount);

    const signer = await validateTransactionSession();

    const tx = await signer.sendTransaction({
        to: destination,
        value
    });

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

/**
 * ============================================================
 * 23. APPROVE ERC20 TOKEN
 * ============================================================
 */

/**
 * Submit an ERC20 approval transaction.
 */
export async function approveToken(
    tokenName,
    spender,
    amount
) {
    const spenderAddress = validateAddress(spender);

    const value = parseTokenAmount(
        tokenName,
        amount
    );

    const signer = await validateTransactionSession();

    const token = CONTRACTS[tokenName];

    const contract = new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );

    const tx = await contract.approve(
        spenderAddress,
        value
    );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

/**
 * ============================================================
 * 24. APPROVE UNLIMITED ERC20 TOKEN
 * ============================================================
 */

/**
 * Submit an unlimited ERC20 approval transaction.
 */
export async function approveUnlimited(
    tokenName,
    spender
) {
    const spenderAddress = validateAddress(spender);

    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {
        throw new Error("ERC20 token is not registered.");
    }

    const signer = await validateTransactionSession();

    const contract = new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );

    const maxAmount = (1n << 256n) - 1n;

    const tx = await contract.approve(
        spenderAddress,
        maxAmount
    );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

/**
 * ============================================================
 * 25. CHECK ERC20 ALLOWANCE
 * ============================================================
 */

/**
 * Read ERC20 allowance through the shared RPC Manager.
 *
 * This operation does not require wallet signing.
 */
export async function checkAllowance(
    tokenName,
    owner,
    spender
) {
    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {
        throw new Error("ERC20 token is not registered.");
    }

    const ownerAddress = validateAddress(owner);
    const spenderAddress = validateAddress(spender);

    return rpcRequest(async provider => {
        const contract = new Contract(
            token.address,
            ABIS.ERC20,
            provider
        );

        const allowance = await contract.allowance(
            ownerAddress,
            spenderAddress
        );

        return {
            raw: allowance,
            formatted: formatUnits(
                allowance,
                token.decimals
            )
        };
    });
}

/**
 * ============================================================
 * 26. WAIT FOR TRANSACTION
 * ============================================================
 */

/**
 * Wait for a transaction to receive configured confirmations.
 */
export async function waitForTransaction(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error("Invalid transaction hash.");
    }

    const provider = await getBrowserProvider();

    const receipt = await provider.waitForTransaction(
        txHash,
        TRANSACTION_CONFIRMATIONS
    );

    if (!receipt) {
        throw new Error(
            "Transaction receipt is not available yet."
        );
    }

    return {
        hash: receipt.hash,
        status: receipt.status === 1 ? "success" : "failed",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
    };
}

/**
 * ============================================================
 * 27. EXPLORER URL HELPERS
 * ============================================================
 */

/**
 * Generate a transaction explorer URL.
 */
export function getTransactionUrl(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error("Invalid transaction hash.");
    }

    return `${EXPLORER_BASE_URL.replace(/\/+$/, "")}/tx/${txHash}`;
}

/**
 * Generate a wallet address explorer URL.
 */
export function getAddressUrl(address) {
    const validAddress = validateAddress(address);

    return `${EXPLORER_BASE_URL.replace(/\/+$/, "")}/address/${validAddress}`;
}

/**
 * ============================================================
 * 28. DIAGNOSE WALLET SIGNER
 * ============================================================
 */

/**
 * Diagnose the active wallet signer session.
 */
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
