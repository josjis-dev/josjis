
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION VALIDATOR
 * FILE: assets/js/core/transaction/validator.js
 * ============================================================
 *
 * PURPOSE:
 * Validates wallet addresses, token amounts, native amounts,
 * and active transaction sessions.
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
    parseUnits,
    getAddress: ethersGetAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// 2. CORE MODULES
// ============================================================

import {
    CONTRACTS,
    NETWORK,
    NATIVE_TOKEN
} from "../contract-registry.js";

import {
    getAddress,
    getChainId
} from "../wallet-manager.js";

import {
    getWalletProvider,
    getSessionGeneration
} from "./provider-manager.js";

import {
    getWalletSigner,
    getBrowserProvider
} from "./signer-manager.js";

// ============================================================
// 3. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CHAIN_ID = Number(NETWORK?.CHAIN_ID);

if (
    !Number.isSafeInteger(NETWORK_CHAIN_ID) ||
    NETWORK_CHAIN_ID <= 0
) {
    throw new Error(
        "Invalid configured network chain ID."
    );
}

// ============================================================
// 4. NATIVE TOKEN CONFIGURATION
// ============================================================

const NATIVE_TOKEN_SYMBOL = NATIVE_TOKEN?.symbol;

const NATIVE_TOKEN_DECIMALS = Number(
    NATIVE_TOKEN?.decimals
);

if (
    typeof NATIVE_TOKEN_SYMBOL !== "string" ||
    !NATIVE_TOKEN_SYMBOL.trim() ||
    !Number.isInteger(NATIVE_TOKEN_DECIMALS) ||
    NATIVE_TOKEN_DECIMALS < 0 ||
    NATIVE_TOKEN_DECIMALS > 255
) {
    throw new Error(
        "Invalid native token configuration."
    );
}

// ============================================================
// 5. ADDRESS VALIDATION
// ============================================================

const ZERO_ADDRESS =
    "0x0000000000000000000000000000000000000000";

export function validateAddress(address) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        throw new Error(
            "Invalid wallet address."
        );
    }

    if (
        address.toLowerCase() ===
        ZERO_ADDRESS.toLowerCase()
    ) {
        throw new Error(
            "Zero address is not allowed."
        );
    }

    try {
        return ethersGetAddress(address);
    } catch {
        throw new Error(
            "Invalid wallet address checksum."
        );
    }
}

// ============================================================
// 6. WALLET VALIDATION
// ============================================================

export function validateWallet() {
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
// 7. TOKEN CONFIGURATION VALIDATION
// ============================================================

function getERC20Token(tokenName) {
    if (
        typeof tokenName !== "string" ||
        !tokenName.trim() ||
        !Object.prototype.hasOwnProperty.call(
            CONTRACTS,
            tokenName
        )
    ) {
        throw new Error(
            "ERC20 token is not registered."
        );
    }

    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20" ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            "Invalid ERC20 token configuration."
        );
    }

    return token;
}

// ============================================================
// 8. AMOUNT INPUT VALIDATION
// ============================================================

function normalizeAmount(amount, symbol) {
    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error(
            `${symbol} amount is unavailable.`
        );
    }

    if (
        typeof amount !== "string" &&
        typeof amount !== "number" &&
        typeof amount !== "bigint"
    ) {
        throw new Error(
            `Invalid ${symbol} amount format.`
        );
    }

    if (
        typeof amount === "number" &&
        !Number.isFinite(amount)
    ) {
        throw new Error(
            `Invalid ${symbol} amount format.`
        );
    }

    const amountString = String(amount).trim();

    if (
        !/^\d+(\.\d+)?$/.test(amountString)
    ) {
        throw new Error(
            `Invalid ${symbol} amount format.`
        );
    }

    return amountString;
}

function parsePositiveAmount(
    amount,
    decimals,
    symbol
) {
    const amountString = normalizeAmount(
        amount,
        symbol
    );

    let value;

    try {
        value = parseUnits(
            amountString,
            decimals
        );
    } catch {
        throw new Error(
            `Invalid ${symbol} amount precision.`
        );
    }

    if (value <= 0n) {
        throw new Error(
            `${symbol} amount must be greater than zero.`
        );
    }

    return value;
}

// ============================================================
// 9. TOKEN AMOUNT VALIDATION
// ============================================================

export function parseTokenAmount(
    tokenName,
    amount
) {
    const token = getERC20Token(tokenName);

    return parsePositiveAmount(
        amount,
        token.decimals,
        token.symbol || tokenName
    );
}

// ============================================================
// 10. NATIVE TOKEN AMOUNT VALIDATION
// ============================================================

export function parseNativeAmount(amount) {
    return parsePositiveAmount(
        amount,
        NATIVE_TOKEN_DECIMALS,
        NATIVE_TOKEN_SYMBOL
    );
}

// ============================================================
// 11. VALIDATE TRANSACTION SESSION
// ============================================================

export async function validateTransactionSession() {
    const expectedAddress = validateWallet();

    const generation = getSessionGeneration();

    const activeProvider = getWalletProvider();

    if (!activeProvider) {
        throw new Error(
            "Wallet provider is unavailable."
        );
    }

    const signer = await getWalletSigner();

    if (
        generation !== getSessionGeneration() ||
        activeProvider !== getWalletProvider()
    ) {
        throw new Error(
            "Wallet session changed during validation."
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
        generation !== getSessionGeneration() ||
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
        generation !== getSessionGeneration() ||
        Number(network.chainId) !== NETWORK_CHAIN_ID ||
        Number(getChainId()) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Wallet network changed before transaction submission."
        );
    }

    if (
        signer !== await getWalletSigner() ||
        activeProvider !== getWalletProvider() ||
        generation !== getSessionGeneration()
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

// ============================================================
// 12. ASSERT TRANSACTION SESSION
// ============================================================

export function assertTransactionSession(session) {
    if (
        !session ||
        typeof session !== "object" ||
        !session.signer ||
        !Number.isSafeInteger(session.generation)
    ) {
        throw new Error(
            "Validated wallet session is unavailable."
        );
    }

    const currentAddress = getAddress();

    if (
        typeof currentAddress !== "string" ||
        !currentAddress.trim()
    ) {
        throw new Error(
            "Wallet is not connected."
        );
    }

    const normalizedSessionAddress =
        validateAddress(session.address);

    const normalizedCurrentAddress =
        validateAddress(currentAddress);

    if (
        session.generation !== getSessionGeneration() ||
        !getWalletProvider() ||
        normalizedCurrentAddress.toLowerCase() !==
            normalizedSessionAddress.toLowerCase() ||
        Number(getChainId()) !== NETWORK_CHAIN_ID
    ) {
        throw new Error(
            "Wallet session changed before transaction submission."
        );
    }
}

// ============================================================
// 13. DEFAULT EXPORT
// ============================================================

export default {
    validateAddress,
    validateWallet,
    parseTokenAmount,
    parseNativeAmount,
    validateTransactionSession,
    assertTransactionSession
};
