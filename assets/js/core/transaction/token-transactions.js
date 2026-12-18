
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TOKEN TRANSACTIONS
 * FILE: assets/js/core/transaction/token-transactions.js
 * ============================================================
 *
 * PURPOSE:
 * Executes ERC20 token transfers.
 *
 * SECURITY:
 * - Requires a validated wallet signer.
 * - Validates recipient addresses.
 * - Validates token registration and amounts.
 * - Rechecks the wallet session before submission.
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
    Contract
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// 2. CORE MODULES
// ============================================================

import {
    CONTRACTS,
    ABIS
} from "../contract-registry.js";

import {
    getWalletSigner
} from "./signer-manager.js";

import {
    validateAddress,
    parseTokenAmount,
    validateTransactionSession,
    assertTransactionSession
} from "./validator.js";

// ============================================================
// 3. GET WRITABLE ERC20 CONTRACT
// ============================================================

function getWritableToken(tokenName, signer) {
    const token = CONTRACTS[tokenName];

    if (
        !token ||
        token.type !== "ERC20" ||
        !token.address ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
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
// 4. TRANSFER ERC20 TOKEN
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
// 5. DEFAULT EXPORT
// ============================================================

export default {
    transferToken
};
