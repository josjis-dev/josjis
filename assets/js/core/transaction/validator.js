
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

export function validateAddress(address) {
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
// 7. TOKEN AMOUNT VALIDATION
// ============================================================

export function parseTokenAmount(tokenName, amount) {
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
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            "Invalid ERC20 token decimals configuration."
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
// 8. NATIVE TOKEN AMOUNT VALIDATION
// ============================================================

export function parseNativeAmount(amount) {
    if (
        amount === null ||
        amount === undefined
    ) {
        throw new Error(
            `${NATIVE_TOKEN_SYMBOL} amount is unavailable.`
        );
    }

    const amountString = String(amount).trim();

    if (!/^\d+(\.\d+)?$/.test(amountString)) {
        throw new Error(
            `Invalid ${NATIVE_TOKEN_SYMBOL} amount format.`
        );
    }

    const value = parseUnits(
        amountString,
        NATIVE_TOKEN_DECIMALS
    );

    if (value <= 0n) {
        throw new Error(
            `${NATIVE_TOKEN_SYMBOL} amount must be greater than zero.`
        );
    }

    return value;
}

// ============================================================
// 9. VALIDATE TRANSACTION SESSION
// ============================================================

export async function validateTransactionSession() {
    const expectedAddress = validateWallet();
    const signer = await getWalletSigner();

    const generation = getSessionGeneration();
    const activeProvider = getWalletProvider();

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
        activeProvider !== getWalletProvider()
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
// 10. ASSERT TRANSACTION SESSION
// ============================================================

export function assertTransactionSession(session) {
    if (!session?.signer) {
        throw new Error(
            "Validated wallet session is unavailable."
        );
    }

    const currentAddress = getAddress();

    if (
        session.generation !== getSessionGeneration() ||
        !getWalletProvider() ||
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
// 11. DEFAULT EXPORT
// ============================================================

export default {
    validateAddress,
    validateWallet,
    parseTokenAmount,
    parseNativeAmount,
    validateTransactionSession,
    assertTransactionSession
};
