
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TRANSACTION DIAGNOSTICS
 * FILE: assets/js/core/transaction/diagnostics.js
 * ============================================================
 *
 * PURPOSE:
 * Provides wallet signer diagnostics.
 */

// ============================================================
// 1. SIGNER DIAGNOSTICS
// ============================================================

import {
    diagnoseWalletSigner as diagnoseSigner
} from "./signer-manager.js";

// ============================================================
// 2. DIAGNOSE WALLET SIGNER
// ============================================================

export async function diagnoseWalletSigner() {
    try {
        const result = await diagnoseSigner();

        return {
            success: result.success === true,
            walletAddress: result.walletAddress ?? null,
            signerAddress: result.signerAddress ?? null,
            chainId: result.chainId ?? null,
            matched: result.matched === true,
            correctNetwork: result.correctNetwork === true,
            error: result.error ?? null
        };
    } catch (error) {
        return {
            success: false,
            walletAddress: null,
            signerAddress: null,
            chainId: null,
            matched: false,
            correctNetwork: false,
            error: error?.message || String(error)
        };
    }
}

// ============================================================
// 3. DEFAULT EXPORT
// ============================================================

export default {
    diagnoseWalletSigner
};
