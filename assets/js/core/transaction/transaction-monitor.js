
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION MONITOR
 * FILE: assets/js/core/transaction/transaction-monitor.js
 * ============================================================
 *
 * PURPOSE:
 * Monitors blockchain transactions and waits for confirmations.
 *
 * SECURITY:
 * - Uses public RPC only for transaction monitoring.
 * - Does not sign or submit transactions.
 * - Uses transaction settings from central configuration.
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

// ============================================================
// 2. RPC MODULE
// ============================================================

import {
    getHealthyProvider
} from "../rpc-manager.js";

// ============================================================
// 3. TRANSACTION SETTINGS
// ============================================================

const TRANSACTION_CONFIG =
    APP_CONFIG.transaction ??
    APP_CONFIG.staking?.transaction ??
    {};

const CONFIRMATIONS = Number(
    TRANSACTION_CONFIG.confirmations ?? 1
);

const TIMEOUT = Number(
    TRANSACTION_CONFIG.timeout ?? 180000
);

if (
    !Number.isSafeInteger(CONFIRMATIONS) ||
    CONFIRMATIONS < 1
) {
    throw new Error(
        "Invalid transaction confirmation configuration."
    );
}

if (
    !Number.isSafeInteger(TIMEOUT) ||
    TIMEOUT <= 0
) {
    throw new Error(
        "Invalid transaction timeout configuration."
    );
}

// ============================================================
// 4. VALIDATE TRANSACTION HASH
// ============================================================

function validateTransactionHash(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    return txHash;
}

// ============================================================
// 5. WAIT FOR TRANSACTION
// ============================================================

export async function waitForTransaction(txHash) {
    const hash = validateTransactionHash(txHash);

    const provider = await getHealthyProvider();

    if (!provider) {
        throw new Error(
            "A healthy read-only RPC provider is unavailable."
        );
    }

    let receipt;

    try {
        receipt = await provider.waitForTransaction(
            hash,
            CONFIRMATIONS,
            TIMEOUT
        );
    } catch (error) {
        throw new Error(
            error?.message ||
            "Unable to monitor transaction."
        );
    }

    if (!receipt) {
        throw new Error(
            "Transaction confirmation timed out."
        );
    }

    if (Number(receipt.status) !== 1) {
        throw new Error(
            "Transaction execution failed."
        );
    }

    return receipt;
}

// ============================================================
// 6. DEFAULT EXPORT
// ============================================================

export default {
    waitForTransaction
};
