
/**
 * Central transaction manager facade.
 *
 * Provides a stable public API while delegating transaction
 * operations to dedicated internal modules.
 */

// ============================================================
// PROVIDER MANAGER
// ============================================================

export {
    setWalletProvider,
    getWalletProvider,
    getRawWalletProvider,
    clearWalletSession
} from "./transaction/provider-manager.js";

// ============================================================
// SIGNER MANAGER
// ============================================================

export {
    getBrowserProvider,
    getWalletSigner,
    getSignerSession
} from "./transaction/signer-manager.js";

// ============================================================
// TOKEN TRANSACTIONS
// ============================================================

export {
    transferToken
} from "./transaction/token-transactions.js";

// ============================================================
// NATIVE TRANSACTIONS
// ============================================================

export {
    transferNative
} from "./transaction/native-transactions.js";

// ============================================================
// APPROVAL MANAGER
// ============================================================

import {
    approveToken,
    approveUnlimited,
    checkAllowance as readAllowance
} from "./transaction/approval-manager.js";

export {
    approveToken,
    approveUnlimited
};

// ============================================================
// TRANSACTION MONITOR
// ============================================================

import {
    waitForTransaction as monitorTransaction
} from "./transaction/transaction-monitor.js";

// ============================================================
// EXPLORER HELPER
// ============================================================

export {
    getTransactionUrl,
    getAddressUrl
} from "./transaction/explorer-helper.js";

// ============================================================
// DIAGNOSTICS
// ============================================================

export {
    diagnoseWalletSigner
} from "./transaction/diagnostics.js";

// ============================================================
// CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    !APP_CONFIG ||
    !APP_CONFIG.dependencies?.ethers?.source
) {
    throw new Error(
        "Ethers dependency is missing from central configuration."
    );
}

const TOKEN_CONFIG = APP_CONFIG.tokens;

if (
    !TOKEN_CONFIG ||
    typeof TOKEN_CONFIG !== "object"
) {
    throw new Error(
        "Token configuration is unavailable."
    );
}

const {
    formatUnits
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

if (typeof formatUnits !== "function") {
    throw new Error(
        "Ethers formatUnits function is unavailable."
    );
}

// ============================================================
// INTERNAL VALIDATION
// ============================================================

function validateTokenName(tokenName) {
    if (
        typeof tokenName !== "string" ||
        !tokenName.trim()
    ) {
        throw new TypeError(
            "A valid token name is required."
        );
    }

    const token = TOKEN_CONFIG[tokenName];

    if (
        !token ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            `Invalid token configuration: ${tokenName}.`
        );
    }

    return token;
}

function validateTransactionHash(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new TypeError(
            "Invalid transaction hash."
        );
    }

    return txHash;
}

// ============================================================
// BACKWARD-COMPATIBLE ALLOWANCE
// ============================================================

export async function checkAllowance(
    tokenName,
    owner,
    spender
) {
    const token = validateTokenName(tokenName);

    const allowance = await readAllowance(
        tokenName,
        owner,
        spender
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
// BACKWARD-COMPATIBLE TRANSACTION MONITOR
// ============================================================

export async function waitForTransaction(txHash) {
    const hash = validateTransactionHash(txHash);

    const receipt = await monitorTransaction(hash);

    if (
        !receipt ||
        typeof receipt !== "object"
    ) {
        throw new Error(
            "Transaction receipt is unavailable."
        );
    }

    if (
        receipt.status !== 0 &&
        receipt.status !== 1 &&
        receipt.status !== 0n &&
        receipt.status !== 1n
    ) {
        throw new Error(
            "Transaction receipt contains an invalid status."
        );
    }

    if (
        receipt.blockNumber === null ||
        receipt.blockNumber === undefined ||
        receipt.gasUsed === null ||
        receipt.gasUsed === undefined
    ) {
        throw new Error(
            "Transaction receipt is incomplete."
        );
    }

    return {
        hash: receipt.hash || hash,

        status: Number(receipt.status) === 1
            ? "success"
            : "failed",

        blockNumber: receipt.blockNumber,

        gasUsed: receipt.gasUsed.toString()
    };
}
