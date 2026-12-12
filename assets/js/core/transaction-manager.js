/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: TRANSACTION MANAGER
 * FILE: assets/js/core/transaction-manager.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides centralized wallet-connected blockchain transactions.
 *
 * RESPONSIBILITIES:
 * - Validate wallet connection and network.
 * - Detect and adapt EIP-1193 wallet providers.
 * - Manage BrowserProvider and wallet signer instances.
 * - Invalidate cached sessions when wallet state changes.
 * - Verify signer identity against the active AppKit account.
 * - Execute ERC20 and native POL transfers.
 * - Execute ERC20 approval transactions.
 * - Read ERC20 allowances through RPC Manager.
 * - Wait for transaction confirmations.
 * - Generate PolygonScan URLs.
 * - Diagnose wallet signer connectivity.
 *
 * CONFIGURATION:
 * - Ethers dependency: Central App Configuration.
 * - Network information: Contract Registry.
 * - Wallet connection: Wallet Manager.
 * - Read-only RPC: RPC Manager.
 *
 * SECURITY:
 * - Validate wallet and recipient addresses.
 * - Verify the active Polygon network.
 * - Verify signer identity before transactions.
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

// ============================================================
// 2. EXTERNAL DEPENDENCIES
// ============================================================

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
// 3. IMPORT CONTRACT REGISTRY
// ============================================================

import {
    CONTRACTS,
    ABIS,
    NETWORK,
    NATIVE_TOKEN
} from "./contract-registry.js";

// ============================================================
// 4. IMPORT WALLET MANAGER
// ============================================================

import {
    getAddress,
    getChainId
} from "./wallet-manager.js";

// ============================================================
// 5. IMPORT RPC MANAGER
// ============================================================

import {
    rpcRequest
} from "./rpc-manager.js";

// ============================================================
// 6. IMPORT SHARED APPKIT INSTANCE
// ============================================================

import {
    modal
} from "../../../web3/web3-config.js";

// ============================================================
// 7. PROVIDER CONFIGURATION
// ============================================================

/**
 * CAIP-2 network identifier for Polygon Mainnet.
 */
const POLYGON_CAIP2 = `eip155:${NETWORK.CHAIN_ID}`;

/**
 * Active wallet provider references.
 */
let rawWalletProvider = null;

let walletProvider = null;

/**
 * Cached ethers.js wallet instances.
 */
let browserProvider = null;

let walletSigner = null;

let signerAddress = null;

/**
 * WeakMap prevents duplicate provider adapters.
 */
const adapterCache = new WeakMap();

/**
 * Identifies provider adapters created by this module.
 */
const ADAPTER_MARKER = Symbol.for(
    "JOSJIS_CORE_EIP1193_ADAPTER"
);

// ============================================================
// 8. PROVIDER SESSION INVALIDATION
// ============================================================

/**
 * Invalidates cached ethers wallet instances.
 *
 * The active provider is preserved.
 * A new signer will be created when needed.
 */
function invalidateSignerSession() {

    browserProvider = null;

    walletSigner = null;

    signerAddress = null;

}

/**
 * Removes an event listener from an EIP-1193 provider.
 *
 * @param {object} provider - Original wallet provider.
 * @param {string} event - Event name.
 * @param {Function} listener - Event callback.
 */
function removeProviderListener(
    provider,
    event,
    listener
) {

    if (!provider) {
        return;
    }

    if (
        typeof provider.removeListener === "function"
    ) {

        provider.removeListener(
            event,
            listener
        );

    } else if (
        typeof provider.off === "function"
    ) {

        provider.off(
            event,
            listener
        );

    }

}

/**
 * Handles wallet account changes.
 *
 * Cached signer instances must not survive an account change.
 */
function handleAccountsChanged() {

    invalidateSignerSession();

}

/**
 * Handles wallet network changes.
 *
 * The next transaction request must validate the new network.
 */
function handleChainChanged() {

    invalidateSignerSession();

}

/**
 * Handles wallet provider disconnection.
 */
function handleProviderDisconnect() {

    clearWalletSession();

}

/**
 * Registers provider lifecycle listeners.
 *
 * @param {object} provider - Original wallet provider.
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
 * Removes provider lifecycle listeners.
 *
 * @param {object} provider - Original wallet provider.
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
// 9. WALLET VALIDATION
// ============================================================

/**
 * Validates the active wallet connection and network.
 *
 * @returns {string} Active wallet address.
 */
function validateWallet() {

    const address = getAddress();

    if (!address) {
        throw new Error("Wallet is not connected.");
    }

    if (
        Number(getChainId()) !== NETWORK.CHAIN_ID
    ) {

        throw new Error(
            "Please switch to Polygon Mainnet."
        );

    }

    return address;

}

// ============================================================
// 10. ADDRESS VALIDATION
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
// 11. PROVIDER DETECTION
// ============================================================

/**
 * Detects a Reown Universal Provider.
 *
 * @param {object} provider - Wallet provider.
 * @returns {boolean} Universal Provider status.
 */
function isUniversalProvider(provider) {

    return Boolean(
        provider &&
        provider.rpcProviders &&
        typeof provider.request === "function"
    );

}

// ============================================================
// 12. CREATE PROVIDER ADAPTER
// ============================================================

/**
 * Creates a normalized EIP-1193 provider adapter.
 *
 * Universal Provider requests include the Polygon CAIP-2 identifier.
 *
 * @param {object} provider - Original wallet provider.
 * @returns {object} Normalized provider adapter.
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

    const universal = isUniversalProvider(provider);

    const adapter = {

        [ADAPTER_MARKER]: true,

        /**
         * Forwards JSON-RPC requests.
         *
         * @param {object} args - JSON-RPC arguments.
         * @returns {Promise<*>} Provider response.
         */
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

        /**
         * Registers an event listener.
         *
         * @param {string} event - Event name.
         * @param {Function} listener - Event callback.
         * @returns {object} Adapter instance.
         */
        on(event, listener) {

            provider.on?.(event, listener);

            return adapter;

        },

        /**
         * Removes an event listener.
         *
         * @param {string} event - Event name.
         * @param {Function} listener - Event callback.
         * @returns {object} Adapter instance.
         */
        removeListener(event, listener) {

            removeProviderListener(
                provider,
                event,
                listener
            );

            return adapter;

        },

        /**
         * Alternative event listener removal method.
         *
         * @param {string} event - Event name.
         * @param {Function} listener - Event callback.
         * @returns {object} Adapter instance.
         */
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
// 13. SET WALLET PROVIDER
// ============================================================

/**
 * Sets the active wallet provider.
 *
 * Replacing the provider invalidates cached wallet instances
 * and removes listeners from the previous provider.
 *
 * @param {object} provider - EIP-1193 wallet provider.
 * @returns {boolean} Provider configuration status.
 */
export function setWalletProvider(provider) {

    if (!provider) {

        clearWalletSession();

        return false;

    }

    const adapter = createProviderAdapter(provider);

    if (walletProvider === adapter) {
        return true;
    }

    clearWalletSession();

    rawWalletProvider = provider;

    walletProvider = adapter;

    attachProviderListeners(provider);

    return true;

}

// ============================================================
// 14. GET WALLET PROVIDER
// ============================================================

/**
 * Returns the active normalized wallet provider.
 *
 * @returns {object|null} Wallet provider adapter.
 */
export function getWalletProvider() {

    return walletProvider;

}

// ============================================================
// 15. CLEAR WALLET SESSION
// ============================================================

/**
 * Clears cached wallet provider and signer references.
 *
 * Removes provider event listeners.
 * Does not disconnect the user's wallet from AppKit.
 */
export function clearWalletSession() {

    if (rawWalletProvider) {

        detachProviderListeners(
            rawWalletProvider
        );

    }

    rawWalletProvider = null;

    walletProvider = null;

    invalidateSignerSession();

}

// ============================================================
// 16. FIND WALLET PROVIDER
// ============================================================

/**
 * Finds an available wallet provider.
 *
 * Detection order:
 * 1. Reuse an existing configured provider.
 * 2. Request a provider from AppKit.
 * 3. Use window.ethereum only when its account matches AppKit.
 *
 * @returns {Promise<object>} Normalized wallet provider.
 */
async function findWalletProvider() {

    if (walletProvider) {
        return walletProvider;
    }

    const expectedAddress = getAddress();

    // --------------------------------------------------------
    // TRY APPKIT PROVIDER
    // --------------------------------------------------------

    if (
        typeof modal.getWalletProvider === "function"
    ) {

        try {

            const provider = await modal.getWalletProvider();

            if (provider) {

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

    // --------------------------------------------------------
    // TRY MATCHING INJECTED PROVIDER
    // --------------------------------------------------------

    if (
        typeof window !== "undefined" &&
        window.ethereum
    ) {

        const provider = window.ethereum;

        if (
            typeof provider.request === "function"
        ) {

            const accounts = await provider.request({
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

                setWalletProvider(provider);

                return walletProvider;

            }

        }

    }

    throw new Error(
        "Transaction provider is unavailable. Connect your wallet through AppKit."
    );

}

// ============================================================
// 17. GET BROWSER PROVIDER
// ============================================================

/**
 * Returns the ethers.js BrowserProvider.
 *
 * @returns {Promise<BrowserProvider>} Wallet BrowserProvider.
 */
export async function getBrowserProvider() {

    const provider = await findWalletProvider();

    if (!browserProvider) {

        browserProvider = new BrowserProvider(
            provider,
            "any"
        );

    }

    return browserProvider;

}

// ============================================================
// 18. GET WALLET SIGNER
// ============================================================

/**
 * Retrieves and validates the active wallet signer.
 *
 * Account and network checks are performed before returning
 * the signer, including when a signer instance is cached.
 *
 * @returns {Promise<object>} Validated wallet signer.
 */
export async function getWalletSigner() {

    const expectedAddress = validateWallet();

    const provider = await getBrowserProvider();

    // --------------------------------------------------------
    // VERIFY PROVIDER NETWORK
    // --------------------------------------------------------

    const network = await provider.getNetwork();

    if (
        Number(network.chainId) !== NETWORK.CHAIN_ID
    ) {

        clearWalletSession();

        throw new Error(
            "Wallet provider is not connected to Polygon Mainnet."
        );

    }

    // --------------------------------------------------------
    // VERIFY PROVIDER ACCOUNT
    // --------------------------------------------------------

    const accounts = await walletProvider.request({
        method: "eth_accounts"
    });

    if (
        !Array.isArray(accounts) ||
        typeof accounts[0] !== "string"
    ) {

        clearWalletSession();

        throw new Error(
            "Wallet account is unavailable."
        );

    }

    if (
        accounts[0].toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {

        clearWalletSession();

        throw new Error(
            "Wallet address does not match the active AppKit account."
        );

    }

    // --------------------------------------------------------
    // CREATE OR REUSE SIGNER
    // --------------------------------------------------------

    if (
        !walletSigner ||
        !signerAddress ||
        signerAddress.toLowerCase() !==
            expectedAddress.toLowerCase()
    ) {

        walletSigner = await provider.getSigner();

        signerAddress = await walletSigner.getAddress();

    }

    // --------------------------------------------------------
    // FINAL SIGNER VALIDATION
    // --------------------------------------------------------

    if (
        signerAddress.toLowerCase() !==
        expectedAddress.toLowerCase()
    ) {

        clearWalletSession();

        throw new Error(
            "Signer does not match the active wallet address."
        );

    }

    return walletSigner;

}

// ============================================================
// 19. GET SIGNER SESSION
// ============================================================

/**
 * Returns validated wallet signer session information.
 *
 * @returns {Promise<object>} Signer session.
 */
export async function getSignerSession() {

    const signer = await getWalletSigner();

    return {

        signer,

        address: await signer.getAddress(),

        provider: await getBrowserProvider(),

        chainId: NETWORK.CHAIN_ID

    };

}

// ============================================================
// 20. GET WRITABLE ERC20 CONTRACT
// ============================================================

/**
 * Creates an ERC20 contract connected to the wallet signer.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<Contract>} Writable ERC20 contract.
 */
async function getWritableToken(tokenName) {

    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20"
    ) {

        throw new Error(
            "ERC20 token is not registered."
        );

    }

    const signer = await getWalletSigner();

    return new Contract(
        token.address,
        ABIS.ERC20,
        signer
    );

}

// ============================================================
// 21. PARSE TOKEN AMOUNT
// ============================================================

/**
 * Converts a human-readable token amount into its smallest unit.
 *
 * Uses exact decimal parsing without floating-point arithmetic.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string|number} amount - Human-readable token amount.
 * @returns {bigint} Parsed token amount.
 */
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

    if (
        !/^\d+(\.\d+)?$/.test(amountString)
    ) {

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
// 22. PARSE NATIVE POL AMOUNT
// ============================================================

/**
 * Converts a human-readable POL amount into its smallest unit.
 *
 * @param {string|number} amount - Human-readable POL amount.
 * @returns {bigint} Parsed POL amount.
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

    const amountString = String(amount).trim();

    if (
        !/^\d+(\.\d+)?$/.test(amountString)
    ) {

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
// 23. TRANSFER ERC20 TOKEN
// ============================================================

/**
 * Submits an ERC20 token transfer transaction.
 *
 * @param {string} tokenName - Registered ERC20 token identifier.
 * @param {string} recipient - Destination wallet address.
 * @param {string|number} amount - Human-readable token amount.
 * @returns {Promise<object>} Transaction information.
 */
export async function transferToken(
    tokenName,
    recipient,
    amount
) {

    validateWallet();

    const destination = validateAddress(recipient);

    const value = parseTokenAmount(
        tokenName,
        amount
    );

    const contract = await getWritableToken(tokenName);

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
// 24. TRANSFER NATIVE POL
// ============================================================

/**
 * Submits a native POL transfer transaction.
 *
 * @param {string} recipient - Destination wallet address.
 * @param {string|number} amount - Human-readable POL amount.
 * @returns {Promise<object>} Transaction information.
 */
export async function transferNative(
    recipient,
    amount
) {

    validateWallet();

    const destination = validateAddress(recipient);

    const value = parseNativeAmount(amount);

    const signer = await getWalletSigner();

    const tx = await signer.sendTransaction({

        to: destination,

        value

    });

    return {

        hash: tx.hash,

        wait: () => tx.wait()

    };

}

// ============================================================
// 25. APPROVE ERC20 TOKEN
// ============================================================

/**
 * Submits an ERC20 approval transaction.
 *
 * @param {string} tokenName - Registered ERC20 token identifier.
 * @param {string} spender - Authorized spender address.
 * @param {string|number} amount - Human-readable approval amount.
 * @returns {Promise<object>} Transaction information.
 */
export async function approveToken(
    tokenName,
    spender,
    amount
) {

    validateWallet();

    const spenderAddress = validateAddress(spender);

    const value = parseTokenAmount(
        tokenName,
        amount
    );

    const contract = await getWritableToken(tokenName);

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
// 26. APPROVE UNLIMITED ERC20 TOKEN
// ============================================================

/**
 * Submits an unlimited ERC20 approval transaction.
 *
 * This operation explicitly authorizes the maximum uint256 amount.
 *
 * @param {string} tokenName - Registered ERC20 token identifier.
 * @param {string} spender - Authorized spender address.
 * @returns {Promise<object>} Transaction information.
 */
export async function approveUnlimited(
    tokenName,
    spender
) {

    validateWallet();

    const spenderAddress = validateAddress(spender);

    const contract = await getWritableToken(tokenName);

    const maxAmount =
        0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffn;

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
// 27. CHECK ERC20 ALLOWANCE
// ============================================================

/**
 * Reads ERC20 allowance through the shared RPC Manager.
 *
 * This operation does not require wallet signing.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} owner - Token owner address.
 * @param {string} spender - Authorized spender address.
 * @returns {Promise<object>} Raw and formatted allowance.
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

        throw new Error(
            "ERC20 token is not registered."
        );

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

// ============================================================
// 28. WAIT FOR TRANSACTION
// ============================================================

/**
 * Waits for a transaction to receive one confirmation.
 *
 * @param {string} txHash - Transaction hash.
 * @returns {Promise<object>} Normalized transaction receipt.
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

    const provider = await getBrowserProvider();

    const receipt = await provider.waitForTransaction(
        txHash,
        1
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
// 29. GENERATE POLYGONSCAN TRANSACTION URL
// ============================================================

/**
 * Generates a PolygonScan transaction URL.
 *
 * @param {string} txHash - Transaction hash.
 * @returns {string} PolygonScan transaction URL.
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

    return `${NETWORK.EXPLORER}/tx/${txHash}`;

}

// ============================================================
// 30. GENERATE POLYGONSCAN ADDRESS URL
// ============================================================

/**
 * Generates a PolygonScan wallet address URL.
 *
 * @param {string} address - Wallet address.
 * @returns {string} PolygonScan address URL.
 */
export function getAddressUrl(address) {

    const validAddress = validateAddress(address);

    return `${NETWORK.EXPLORER}/address/${validAddress}`;

}

// ============================================================
// 31. DIAGNOSE WALLET SIGNER
// ============================================================

/**
 * Diagnoses the active wallet signer session.
 *
 * @returns {Promise<object>} Wallet signer diagnostic report.
 */
export async function diagnoseWalletSigner() {

    try {

        const expectedAddress = validateWallet();

        const signer = await getWalletSigner();

        const actualAddress = await signer.getAddress();

        const provider = await getBrowserProvider();

        const network = await provider.getNetwork();

        return {

            success: true,

            walletAddress: expectedAddress,

            signerAddress: actualAddress,

            chainId: Number(network.chainId),

            matched:
                expectedAddress.toLowerCase() ===
                actualAddress.toLowerCase(),

            correctNetwork:
                Number(network.chainId) === NETWORK.CHAIN_ID

        };

    } catch (error) {

        return {

            success: false,

            error: error?.message || String(error)

        };

    }

}
