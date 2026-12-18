
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: APPROVAL MANAGER
 * FILE: assets/js/core/transaction/approval-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Manages ERC20 token approvals and allowance checks.
 *
 * SECURITY:
 * - Requires a validated wallet signer for approvals.
 * - Uses public RPC only for read operations.
 * - Validates token addresses and spender addresses.
 * - Rechecks wallet sessions before approval submission.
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
    Contract,
    MaxUint256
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
    getHealthyProvider
} from "../rpc-manager.js";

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
// 3. GET ERC20 TOKEN CONFIGURATION
// ============================================================

function getTokenConfig(tokenName) {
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

    return token;
}

// ============================================================
// 4. CREATE READ-ONLY TOKEN CONTRACT
// ============================================================

async function getReadOnlyToken(tokenName) {
    const token = getTokenConfig(tokenName);
    const provider = await getHealthyProvider();

    if (!provider) {
        throw new Error(
            "A healthy read-only RPC provider is unavailable."
        );
    }

    return new Contract(
        token.address,
        ABIS.ERC20,
        provider
    );
}

// ============================================================
// 5. CREATE SIGNER TOKEN CONTRACT
// ============================================================

function getWritableToken(tokenName, signer) {
    const token = getTokenConfig(tokenName);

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
// 6. APPROVE TOKEN
// ============================================================

export async function approveToken(
    tokenName,
    spender,
    amount
) {
    const destination = validateAddress(spender);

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
        destination,
        value
    );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 7. APPROVE UNLIMITED
// ============================================================

export async function approveUnlimited(
    tokenName,
    spender
) {
    const destination = validateAddress(spender);

    getTokenConfig(tokenName);

    const session = await validateTransactionSession();

    const contract = getWritableToken(
        tokenName,
        session.signer
    );

    assertTransactionSession(session);

    const tx = await contract.approve(
        destination,
        MaxUint256
    );

    return {
        hash: tx.hash,
        wait: () => tx.wait()
    };
}

// ============================================================
// 8. CHECK ALLOWANCE
// ============================================================

export async function checkAllowance(
    tokenName,
    owner,
    spender
) {
    const ownerAddress = validateAddress(owner);
    const spenderAddress = validateAddress(spender);

    const contract = await getReadOnlyToken(tokenName);

    const allowance = await contract.allowance(
        ownerAddress,
        spenderAddress
    );

    return allowance;
}

// ============================================================
// 9. DEFAULT EXPORT
// ============================================================

export default {
    approveToken,
    approveUnlimited,
    checkAllowance
};
