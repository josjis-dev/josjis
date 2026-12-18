
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: NATIVE TRANSACTIONS
 * FILE: assets/js/core/transaction/native-transactions.js
 * ============================================================
 *
 * PURPOSE:
 * Executes native blockchain token transfers.
 *
 * SECURITY:
 * - Requires a validated wallet signer.
 * - Validates recipient addresses and amounts.
 * - Rechecks the wallet session before submission.
 * - Never uses public RPC as a transaction signer.
 */

// ============================================================
// 1. CORE MODULES
// ============================================================

import {
    getWalletSigner
} from "./signer-manager.js";

import {
    validateAddress,
    parseNativeAmount,
    validateTransactionSession,
    assertTransactionSession
} from "./validator.js";

// ============================================================
// 2. TRANSFER NATIVE TOKEN
// ============================================================

export async function transferNative(
    recipient,
    amount
) {
    const destination = validateAddress(recipient);

    const value = parseNativeAmount(amount);

    const session = await validateTransactionSession();

    const signer = session.signer;

    if (!signer) {
        throw new Error(
            "A validated wallet signer is required."
        );
    }

    assertTransactionSession(session);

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
// 3. DEFAULT EXPORT
// ============================================================

export default {
    transferNative
};
