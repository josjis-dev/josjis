
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION MANAGER FACADE
 * FILE: assets/js/core/transaction-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Provides backward-compatible transaction exports.
 *
 * IMPLEMENTATION:
 * Transaction logic is delegated to dedicated modules.
 */

// ============================================================
// 1. PROVIDER MANAGER
// ============================================================

export {
    setWalletProvider,
    getWalletProvider,
    getRawWalletProvider,
    clearWalletSession
} from "./transaction/provider-manager.js";

// ============================================================
// 2. SIGNER MANAGER
// ============================================================

export {
    getBrowserProvider,
    getWalletSigner,
    getSignerSession
} from "./transaction/signer-manager.js";

// ============================================================
// 3. TOKEN TRANSACTIONS
// ============================================================

export {
    transferToken
} from "./transaction/token-transactions.js";

// ============================================================
// 4. NATIVE TRANSACTIONS
// ============================================================

export {
    transferNative
} from "./transaction/native-transactions.js";

// ============================================================
// 5. APPROVAL MANAGER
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
// 6. TRANSACTION MONITOR
// ============================================================

import {
    waitForTransaction as monitorTransaction
} from "./transaction/transaction-monitor.js";

// ============================================================
// 7. EXPLORER HELPER
// ============================================================

export {
    getTransactionUrl,
    getAddressUrl
} from "./transaction/explorer-helper.js";

// ============================================================
// 8. DIAGNOSTICS
// ============================================================

export {
    diagnoseWalletSigner
} from "./transaction/diagnostics.js";

// ============================================================
// 9. CENTRAL CONFIGURATION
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
    formatUnits
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// 10. BACKWARD-COMPATIBLE ALLOWANCE
// ============================================================

export async function checkAllowance(
    tokenName,
    owner,
    spender
) {
    const allowance = await readAllowance(
        tokenName,
        owner,
        spender
    );

    const token = getConfig().tokens?.[tokenName];

    if (
        !token ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            "Token decimals configuration is invalid."
        );
    }

    return {
        raw: allowance,
        formatted: formatUnits(
            allowance,
            token.decimals
        )
    };
}

// ============================================================
// 11. BACKWARD-COMPATIBLE TRANSACTION MONITOR
// ============================================================

export async function waitForTransaction(txHash) {
    const receipt = await monitorTransaction(txHash);

    return {
        hash: receipt.hash,
        status: Number(receipt.status) === 1
            ? "success"
            : "failed",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
    };
}
