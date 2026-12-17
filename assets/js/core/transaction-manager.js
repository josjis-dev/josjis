
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION MANAGER
 * FILE: assets/js/core/transaction-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Centralizes wallet-connected blockchain transactions.
 *
 * RESPONSIBILITIES:
 * - Validate wallet connection and network.
 * - Manage EIP-1193 wallet providers.
 * - Manage ethers BrowserProvider and signer instances.
 * - Protect wallet sessions against account and network changes.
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
 * - Verify signer identity before transaction submission.
 * - Detect wallet session changes.
 * - Parse token amounts without floating-point arithmetic.
 * - Never use public RPC as a transaction signer.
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
// 3. NETWORK CONFIGURATION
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

const NETWORK_CAIP2 =
    `eip155:${NETWORK_CHAIN_ID}`;

// Support a general transaction section while retaining
// compatibility with the existing staking configuration.
const TRANSACTION_CONFIG =
    APP_CONFIG.transaction ??
    APP_CONFIG.staking?.transaction ??
    {};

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
    sessionGeneration++;

    const previousProvider = browserProvider;

    browserProvider = null;
    walletSigner = null;
    signerAddress = null;

    browserProviderPromise = null;
    signerPromise = null;

    destroyBrowserProvider(previousProvider);
}

function handleAccountsChanged() {
    invalidateSignerSession();
}

function handleChainChanged() {
    invalidateSignerSession();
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
// 6. ADDRESS VALIDATION
// ============================================================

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
// 7. WALLET VALIDATION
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

    return validateAddress(address);
}


// ============================================================
// 8. PROVIDER DETECTION
// ============================================================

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
// 10. SET WALLET PROVIDER
// ============================================================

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

export function getWalletProvider() {
    return walletProvider;
}


// ============================================================
// 12. CLEAR WALLET SESSION
// ============================================================

export function clearWalletSession() {
    const previousProvider = rawWalletProvider;
    const previousBrowserProvider = browserProvider;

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

    destroyBrowserProvider(previousBrowserProvider);
}


// ============================================================
// 13. FIND WALLET PROVIDER
// ============================================================

async function findWalletProvider() {
    if (walletProvider) {
        return walletProvider;
    }

    if (providerPromise) {
        return providerPromise;
    }

    const generation = sessionGeneration;

    const task = (async () => {
        const expectedAddress = getAddress();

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
// 14. GET BROWSER PROVIDER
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
        const generation = sessionGeneration;

        const instance = new BrowserProvider(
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

export async function getWalletSigner() {
    if (signerPromise) {
        return signerPromise;
    }

    const task = (async () => {
        const provider = await getBrowserProvider();
        const generation = sessionGeneration;
        const expectedAddress = validateWallet();
        const activeProvider = walletProvider;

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

        if (generation !== sessionGeneration) {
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

            if (generation !== sessionGeneration) {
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

        if (generation !== sessionGeneration) {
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
// 17. GET WRITABLE ERC20 CONTRACT
// ============================================================

function getWritableToken(tokenName, signer) {
    const token = CONTRACTS[tokenName];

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

function parseTokenAmount(tokenName, amount) {
    const token = CONTRACTS[tokenName];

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

    const amountString = String(amount).trim();

    if (!/^\d+(\.\d+)?$/.test(amountString)) {
        throw new Error(
            "Invalid token amount format."
        );
    }

    const value = parseUnits(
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

function parseNativeAmount(amount) {
    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error(
            "POL amount is unavailable."
        );
    }

    const amountString = String(amount).trim();

    if (!/^\d+(\.\d+)?$/.test(amountString)) {
        throw new Error(
            "Invalid POL amount format."
        );
    }

    const value = parseUnits(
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

async function validateTransactionSession() {
    const expectedAddress = validateWallet();
    const signer = await getWalletSigner();

    const generation = sessionGeneration;
    const activeProvider = walletProvider;

    if (!activeProvider) {
        throw new Error(
            "Wallet provider is unavailable."
        );
    }

    const actualAddress = await signer.getAddress();

    if (
        actualAddress.toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {
        throw new Error(
            "Wallet session changed before transaction submission."
        );
    }

    const accounts = await activeProvider.request({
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

    const provider = await getBrowserProvider();
    const network = await provider.getNetwork();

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

function assertTransactionSession(session) {
    if (!session?.signer) {
        throw new Error(
            "Validated wallet session is unavailable."
        );
    }

    const currentAddress = getAddress();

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

    const session = await validateTransactionSession();

    const contract = getWritableToken(
        tokenName,
        session.signer
    );

    assertTransactionSession(session);

    const tx = await contract.transfer(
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

export async function transferNative(
    recipient,
    amount
) {
    const destination = validateAddress(recipient);
    const value = parseNativeAmount(amount);

    const session = await validateTransactionSession();

    assertTransactionSession(session);

    const tx = await session.signer.sendTransaction({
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

    const session = await validateTransactionSession();

    const contract = getWritableToken(
        tokenName,
        session.signer
    );

    assertTransactionSession(session);

    const tx = await contract.approve(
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

export async function approveUnlimited(
    tokenName,
    spender
) {
    const spenderAddress = validateAddress(spender);

    const session = await validateTransactionSession();

    const contract = getWritableToken(
        tokenName,
        session.signer
    );

    const maxAmount = (1n << 256n) - 1n;

    assertTransactionSession(session);

    const tx = await contract.approve(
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
        throw new Error(
            "ERC20 token is not registered."
        );
    }

    const ownerAddress = validateAddress(owner);
    const spenderAddress = validateAddress(spender);

    const provider = await getHealthyProvider();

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
}


// ============================================================
// 26. WAIT FOR TRANSACTION
// ============================================================

export async function waitForTransaction(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    const provider = await getHealthyProvider();

    const receipt = await provider.waitForTransaction(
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

    const template = configuredUrl.trim();

    if (template.includes("{value}")) {
        return template.replace("{value}", value);
    }

    if (template.includes("{hash}")) {
        return template.replace("{hash}", value);
    }

    if (template.includes("{address}")) {
        return template.replace("{address}", value);
    }

    const normalized = template.replace(/\/+$/, "");

    if (
        normalized.endsWith(`/${path}`) ||
        normalized.endsWith(path)
    ) {
        return `${normalized}/${value}`;
    }

    return `${normalized}/${path}/${value}`;
}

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

export function getAddressUrl(address) {
    const validAddress = validateAddress(address);

    return buildExplorerUrl(
        EXPLORER_ADDRESS_URL,
        validAddress,
        "address"
    );
}


// ============================================================
// 28. DIAGNOSE WALLET SIGNER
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
