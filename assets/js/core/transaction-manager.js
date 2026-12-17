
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
 * - Verify signer identity against the active wallet account.
 * - Execute ERC20 and native POL transfers.
 * - Execute ERC20 approval transactions.
 * - Read ERC20 allowances through RPC Manager.
 * - Wait for transaction confirmations through public RPC.
 * - Generate explorer URLs from central configuration.
 * - Diagnose wallet signer connectivity.
 *
 * SECURITY:
 * - Validate wallet and recipient addresses.
 * - Verify the active network before transactions.
 * - Use the same validated signer for transaction preparation.
 * - Detect wallet session changes before transaction submission.
 * - Validate token amounts using exact decimal parsing.
 * - Never use the public RPC provider as a transaction signer.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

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

// ============================================================
// 2. CORE MODULES
// ============================================================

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
    getHealthyProvider
} from "./rpc-manager.js";

import {
    modal
} from "../../../web3/web3-config.js";

// ============================================================
// 3. CONFIGURATION
// ============================================================

const NETWORK_CHAIN_ID = Number(
    NETWORK.CHAIN_ID
);

if (
    !Number.isSafeInteger(NETWORK_CHAIN_ID) ||
    NETWORK_CHAIN_ID <= 0
) {
    throw new Error(
        "Invalid configured network chain ID."
    );
}

const POLYGON_CAIP2 =
    `eip155:${NETWORK_CHAIN_ID}`;

const TRANSACTION_CONFIG =
    APP_CONFIG.staking?.transaction ?? {};

const TRANSACTION_CONFIRMATIONS = Number(
    TRANSACTION_CONFIG.confirmations ?? 1
);

const TRANSACTION_TIMEOUT = Number(
    TRANSACTION_CONFIG.timeout ?? 180000
);

if (
    !Number.isSafeInteger(TRANSACTION_CONFIRMATIONS) ||
    TRANSACTION_CONFIRMATIONS < 1
) {
    throw new Error(
        "Invalid transaction confirmation configuration."
    );
}

if (
    !Number.isSafeInteger(TRANSACTION_TIMEOUT) ||
    TRANSACTION_TIMEOUT <= 0
) {
    throw new Error(
        "Invalid transaction timeout configuration."
    );
}

/**
 * Explorer URLs are read from the central application config.
 *
 * Expected structure:
 * network.explorer.transactionUrl
 * network.explorer.addressUrl
 */
const EXPLORER_CONFIG =
    APP_CONFIG.network?.explorer;

const EXPLORER_TRANSACTION_URL =
    EXPLORER_CONFIG?.transactionUrl;

const EXPLORER_ADDRESS_URL =
    EXPLORER_CONFIG?.addressUrl;

// ============================================================
// 4. SESSION STATE
// ============================================================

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

// ============================================================
// 5. PROVIDER EVENT MANAGEMENT
// ============================================================

/**
 * Removes an event listener from a provider.
 */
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
            provider.removeListener(
                event,
                listener
            );

            return;
        }

        if (typeof provider.off === "function") {
            provider.off(
                event,
                listener
            );
        }
    } catch (error) {
        console.warn(
            "[JosJis Core] Unable to remove provider listener:",
            error?.message || String(error)
        );
    }
}

/**
 * Safely destroys a cached BrowserProvider.
 */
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
            "[JosJis Core] Unable to destroy BrowserProvider:",
            error?.message || String(error)
        );
    }
}

/**
 * Invalidates cached ethers wallet instances.
 *
 * The active wallet provider is preserved.
 */
function invalidateSignerSession() {
    sessionGeneration++;

    const previousBrowserProvider =
        browserProvider;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    browserProviderPromise = null;
    signerPromise = null;

    destroyBrowserProvider(
        previousBrowserProvider
    );
}

/**
 * Handles wallet account changes.
 */
function handleAccountsChanged() {
    invalidateSignerSession();
}

/**
 * Handles wallet network changes.
 */
function handleChainChanged() {
    invalidateSignerSession();
}

/**
 * Handles provider disconnection.
 */
function handleProviderDisconnect() {
    clearWalletSession();
}

/**
 * Attaches provider lifecycle listeners.
 */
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

/**
 * Detaches provider lifecycle listeners.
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

// ============================================================
// 6. WALLET VALIDATION
// ============================================================

/**
 * Validates the active wallet connection and network.
 *
 * @returns {string} Checksummed wallet address.
 */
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

    return validateAddress(address);
}

// ============================================================
// 7. ADDRESS VALIDATION
// ============================================================

/**
 * Validates and normalizes an Ethereum-compatible address.
 *
 * @param {string} address - Address to validate.
 * @returns {string} Checksummed address.
 */
function validateAddress(address) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        throw new Error(
            "Invalid wallet address."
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
// 8. PROVIDER DETECTION
// ============================================================

/**
 * Detects a Reown Universal Provider.
 */
function isUniversalProvider(provider) {
    return Boolean(
        provider &&
        provider.rpcProviders &&
        typeof provider.request === "function"
    );
}

// ============================================================
// 9. PROVIDER ADAPTER
// ============================================================

/**
 * Creates a normalized EIP-1193 provider adapter.
 */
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

    const universal =
        isUniversalProvider(provider);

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
                    POLYGON_CAIP2
                );
            }

            return provider.request(args);
        },

        on(event, listener) {
            provider.on?.(
                event,
                listener
            );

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

    adapterCache.set(
        provider,
        adapter
    );

    return adapter;
}

// ============================================================
// 10. SET WALLET PROVIDER
// ============================================================

/**
 * Sets the active wallet provider.
 *
 * Replacing a provider invalidates the previous session.
 *
 * @param {object} provider - EIP-1193 provider.
 * @returns {boolean} Provider configuration status.
 */
export function setWalletProvider(provider) {
    if (!provider) {
        clearWalletSession();
        return false;
    }

    const adapter =
        createProviderAdapter(provider);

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
// 11. GET WALLET PROVIDER
// ============================================================

/**
 * Returns the active normalized wallet provider.
 */
export function getWalletProvider() {
    return walletProvider;
}

// ============================================================
// 12. CLEAR WALLET SESSION
// ============================================================

/**
 * Clears cached wallet provider and signer references.
 *
 * Does not disconnect the wallet from AppKit.
 */
export function clearWalletSession() {
    const previousProvider =
        rawWalletProvider;

    const previousBrowserProvider =
        browserProvider;

    sessionGeneration++;

    if (previousProvider) {
        detachProviderListeners(
            previousProvider
        );
    }

    rawWalletProvider = null;
    walletProvider = null;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    providerPromise = null;
    browserProviderPromise = null;
    signerPromise = null;

    destroyBrowserProvider(
        previousBrowserProvider
    );
}

// ============================================================
// 13. FIND WALLET PROVIDER
// ============================================================

/**
 * Finds an available wallet provider.
 *
 * Detection order:
 * 1. Existing provider.
 * 2. AppKit provider, when supported.
 * 3. Matching injected provider.
 */
async function findWalletProvider() {
    if (walletProvider) {
        return walletProvider;
    }

    if (providerPromise) {
        return providerPromise;
    }

    const generation =
        sessionGeneration;

    const task = (async () => {
        const expectedAddress =
            getAddress();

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
            const injectedProvider =
                window.ethereum;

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
                expectedAddress &&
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

                setWalletProvider(
                    injectedProvider
                );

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
// 14. GET BROWSER PROVIDER
// ============================================================

/**
 * Returns the ethers BrowserProvider.
 *
 * Concurrent calls share one initialization process.
 */
export async function getBrowserProvider() {
    if (browserProvider) {
        return browserProvider;
    }

    if (browserProviderPromise) {
        return browserProviderPromise;
    }

    const task = (async () => {
        const provider =
            await findWalletProvider();

        const generation =
            sessionGeneration;

        const instance =
            new BrowserProvider(
                provider,
                "any"
            );

        if (
            generation !== sessionGeneration ||
            walletProvider !== provider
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
// 15. GET WALLET SIGNER
// ============================================================

/**
 * Retrieves and validates the active wallet signer.
 *
 * Concurrent calls share one signer initialization process.
 */
export async function getWalletSigner() {
    if (signerPromise) {
        return signerPromise;
    }

    const task = (async () => {
        const provider =
            await getBrowserProvider();

        const generation =
            sessionGeneration;

        const expectedAddress =
            validateWallet();

        const activeProvider =
            walletProvider;

        if (!activeProvider) {
            throw new Error(
                "Wallet provider is unavailable."
            );
        }

        const network =
            await provider.getNetwork();

        if (
            Number(network.chainId) !== NETWORK_CHAIN_ID
        ) {
            throw new Error(
                "Wallet provider is not connected to the configured network."
            );
        }

        const accounts =
            await activeProvider.request({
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
            generation !== sessionGeneration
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
                generation !== sessionGeneration
            ) {
                throw new Error(
                    "Wallet session changed."
                );
            }

            walletSigner = signer;
            signerAddress = actualAddress;
        }

        const finalAddress =
            await signer.getAddress();

        if (
            finalAddress.toLowerCase() !==
            expectedAddress.toLowerCase()
        ) {
            throw new Error(
                "Signer identity validation failed."
            );
        }

        if (
            generation !== sessionGeneration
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
// 16. GET SIGNER SESSION
// ============================================================

/**
 * Returns validated wallet signer session information.
 */
export async function getSignerSession() {
    const signer =
        await getWalletSigner();

    const address =
        await signer.getAddress();

    const provider =
        await getBrowserProvider();

    return {
        signer,
        address,
        provider,
        chainId: NETWORK_CHAIN_ID
    };
}

// ============================================================
// 17. GET WRITABLE ERC20 CONTRACT
// ============================================================

/**
 * Creates an ERC20 contract using a validated signer.
 */
function getWritableToken(
    tokenName,
    signer
) {
    const token =
        CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20" ||
        !token.address ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0
    ) {
        throw new Error(
            "ERC20 token is not registered correctly."
        );
    }

    if (!signer) {
        throw new Error(
            "A validated wallet signer is required."
        );
    }

    return new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );
}

// ============================================================
// 18. PARSE TOKEN AMOUNT
// ============================================================

/**
 * Converts a human-readable token amount into its smallest unit.
 */
function parseTokenAmount(
    tokenName,
    amount
) {
    const token =
        CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {
        throw new Error(
            "ERC20 token is not registered."
        );
    }

    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error(
            "Token amount is unavailable."
        );
    }

    const amountString =
        String(amount).trim();

    if (
        !/^\d+(\.\d+)?$/.test(amountString)
    ) {
        throw new Error(
            "Invalid token amount format."
        );
    }

    const value =
        parseUnits(
            amountString,
            token.decimals
        );

    if (value <= 0n) {
        throw new Error(
            "Token amount must be greater than zero."
        );
    }

    return value;
}

// ============================================================
// 19. PARSE NATIVE POL AMOUNT
// ============================================================

/**
 * Converts a human-readable POL amount into its smallest unit.
 */
function parseNativeAmount(amount) {
    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error(
            "POL amount is unavailable."
        );
    }

    const amountString =
        String(amount).trim();

    if (
        !/^\d+(\.\d+)?$/.test(amountString)
    ) {
        throw new Error(
            "Invalid POL amount format."
        );
    }

    const value =
        parseUnits(
            amountString,
            NATIVE_TOKEN.decimals
        );

    if (value <= 0n) {
        throw new Error(
            "POL amount must be greater than zero."
        );
    }

    return value;
}

// ============================================================
// 20. VALIDATE TRANSACTION SESSION
// ============================================================

/**
 * Validates the active wallet session before transaction creation.
 *
 * Returns the exact signer and session generation that must be
 * used for the transaction.
 */
async function validateTransactionSession() {
    const expectedAddress =
        validateWallet();

    const signer =
        await getWalletSigner();

    const generation =
        sessionGeneration;

    const activeProvider =
        walletProvider;

    if (!activeProvider) {
        throw new Error(
            "Wallet provider is unavailable."
        );
    }

    const actualAddress =
        await signer.getAddress();

    if (
        actualAddress.toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {
        throw new Error(
            "Wallet session changed before transaction submission."
        );
    }

    const accounts =
        await activeProvider.request({
            method: "eth_accounts"
        });

    if (
        generation !== sessionGeneration ||
        !Array.isArray(accounts) ||
        typeof accounts[0] !== "string" ||
        accounts[0].toLowerCase() !==
            expectedAddress.toLowerCase()
    ) {
        throw new Error(
            "Active wallet account changed before transaction submission."
        );
    }

    const provider =
        await getBrowserProvider();

    const network =
        await provider.getNetwork();

    if (
        generation !== sessionGeneration ||
        Number(network.chainId) !== NETWORK_CHAIN_ID ||
        Number(getChainId()) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Wallet network changed before transaction submission."
        );
    }

    if (
        signer !== walletSigner ||
        activeProvider !== walletProvider
    ) {
        throw new Error(
            "Wallet signer changed before transaction submission."
        );
    }

    return {
        signer,
        generation,
        address: expectedAddress
    };
}

/**
 * Performs a final synchronous session check immediately before
 * submitting a wallet transaction.
 */
function assertTransactionSession(
    session
) {
    if (!session?.signer) {
        throw new Error(
            "Validated wallet session is unavailable."
        );
    }

    const currentAddress =
        getAddress();

    if (
        session.generation !== sessionGeneration ||
        !walletProvider ||
        !rawWalletProvider ||
        session.signer !== walletSigner ||
        typeof currentAddress !== "string" ||
        !currentAddress.trim() ||
        currentAddress.toLowerCase() !==
            session.address.toLowerCase() ||
        Number(getChainId()) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Wallet session changed before transaction submission."
        );
    }
}

// ============================================================
// 21. TRANSFER ERC20 TOKEN
// ============================================================

/**
 * Submits an ERC20 token transfer transaction.
 */
export async function transferToken(
    tokenName,
    recipient,
    amount
) {
    const destination =
        validateAddress(recipient);

    const value =
        parseTokenAmount(
            tokenName,
            amount
        );

    const session =
        await validateTransactionSession();

    const contract =
        getWritableToken(
            tokenName,
            session.signer
        );

    assertTransactionSession(session);

    const tx =
        await contract.transfer(
            destination,
            value
        );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 22. TRANSFER NATIVE POL
// ============================================================

/**
 * Submits a native POL transfer transaction.
 */
export async function transferNative(
    recipient,
    amount
) {
    const destination =
        validateAddress(recipient);

    const value =
        parseNativeAmount(amount);

    const session =
        await validateTransactionSession();

    assertTransactionSession(session);

    const tx =
        await session.signer.sendTransaction({
            to: destination,
            value
        });

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 23. APPROVE ERC20 TOKEN
// ============================================================

/**
 * Submits an ERC20 approval transaction.
 */
export async function approveToken(
    tokenName,
    spender,
    amount
) {
    const spenderAddress =
        validateAddress(spender);

    const value =
        parseTokenAmount(
            tokenName,
            amount
        );

    const session =
        await validateTransactionSession();

    const contract =
        getWritableToken(
            tokenName,
            session.signer
        );

    assertTransactionSession(session);

    const tx =
        await contract.approve(
            spenderAddress,
            value
        );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 24. APPROVE UNLIMITED ERC20 TOKEN
// ============================================================

/**
 * Submits an unlimited ERC20 approval transaction.
 */
export async function approveUnlimited(
    tokenName,
    spender
) {
    const spenderAddress =
        validateAddress(spender);

    const session =
        await validateTransactionSession();

    const contract =
        getWritableToken(
            tokenName,
            session.signer
        );

    const maxAmount =
        (1n << 256n) - 1n;

    assertTransactionSession(session);

    const tx =
        await contract.approve(
            spenderAddress,
            maxAmount
        );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 25. CHECK ERC20 ALLOWANCE
// ============================================================

/**
 * Reads ERC20 allowance through the shared RPC Manager.
 *
 * This operation does not require wallet signing.
 */
export async function checkAllowance(
    tokenName,
    owner,
    spender
) {
    const token =
        CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {
        throw new Error(
            "ERC20 token is not registered."
        );
    }

    const ownerAddress =
        validateAddress(owner);

    const spenderAddress =
        validateAddress(spender);

    return getHealthyProvider().then(async provider => {
        const contract =
            new Contract(
                token.address,
                ABIS.ERC20,
                provider
            );

        const allowance =
            await contract.allowance(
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

// ============================================================
// 26. WAIT FOR TRANSACTION
// ============================================================

/**
 * Waits for a transaction to receive configured confirmations.
 *
 * Uses the public RPC provider instead of the wallet provider.
 * Wallet disconnection therefore does not interrupt receipt polling.
 */
export async function waitForTransaction(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    const provider =
        await getHealthyProvider();

    const receipt =
        await provider.waitForTransaction(
            txHash,
            TRANSACTION_CONFIRMATIONS,
            TRANSACTION_TIMEOUT
        );

    if (!receipt) {
        throw new Error(
            "Transaction receipt is not available yet."
        );
    }

    return {
        hash: receipt.hash,

        status: receipt.status === 1
            ? "success"
            : "failed",

        blockNumber: receipt.blockNumber,

        gasUsed: receipt.gasUsed.toString()
    };
}

// ============================================================
// 27. EXPLORER URL HELPERS
// ============================================================

/**
 * Builds an explorer URL from a configured URL prefix.
 *
 * Supports URL templates containing a placeholder.
 */
function buildExplorerUrl(
    configuredUrl,
    value,
    path
) {
    if (
        typeof configuredUrl !== "string" ||
        !configuredUrl.trim()
    ) {
        throw new Error(
            "Blockchain explorer URL is missing from central configuration."
        );
    }

    const template =
        configuredUrl.trim();

    if (
        template.includes("{value}")
    ) {
        return template.replace(
            "{value}",
            value
        );
    }

    if (
        template.includes("{hash}")
    ) {
        return template.replace(
            "{hash}",
            value
        );
    }

    if (
        template.includes("{address}")
    ) {
        return template.replace(
            "{address}",
            value
        );
    }

    const normalized =
        template.replace(/\/+$/, "");

    if (
        normalized.endsWith(path)
    ) {
        return `${normalized}/${value}`;
    }

    if (
        normalized.endsWith(`${path}/`)
    ) {
        return `${normalized}${value}`;
    }

    return `${normalized}/${path}/${value}`;
}

/**
 * Generates a transaction explorer URL.
 */
export function getTransactionUrl(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    return buildExplorerUrl(
        EXPLORER_TRANSACTION_URL,
        txHash,
        "tx"
    );
}

/**
 * Generates a wallet address explorer URL.
 */
export function getAddressUrl(address) {
    const validAddress =
        validateAddress(address);

    return buildExplorerUrl(
        EXPLORER_ADDRESS_URL,
        validAddress,
        "address"
    );
}

// ============================================================
// 28. DIAGNOSE WALLET SIGNER
// ============================================================

/**
 * Diagnoses the active wallet signer session.
 */
export async function diagnoseWalletSigner() {
    try {
        const expectedAddress =
            validateWallet();

        const signer =
            await getWalletSigner();

        const actualAddress =
            await signer.getAddress();

        const provider =
            await getBrowserProvider();

        const network =
            await provider.getNetwork();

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
