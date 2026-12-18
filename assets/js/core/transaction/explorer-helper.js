
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: EXPLORER HELPER
 * FILE: assets/js/core/transaction/explorer-helper.js
 * ============================================================
 *
 * PURPOSE:
 * Generates blockchain explorer URLs from central configuration.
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
// 2. EXPLORER CONFIGURATION
// ============================================================

const EXPLORER_CONFIG =
    APP_CONFIG?.network?.explorer ?? {};

const EXPLORER_TRANSACTION_URL =
    EXPLORER_CONFIG.transactionUrl;

const EXPLORER_ADDRESS_URL =
    EXPLORER_CONFIG.addressUrl;

// ============================================================
// 3. URL TEMPLATE HELPER
// ============================================================

function buildExplorerUrl(baseUrl, value, type) {
    if (
        typeof baseUrl !== "string" ||
        !baseUrl.trim()
    ) {
        throw new Error(
            "Blockchain explorer URL is not configured."
        );
    }

    const normalizedValue = String(value).trim();

    if (!normalizedValue) {
        throw new Error(
            "Explorer resource identifier is required."
        );
    }

    const encodedValue = encodeURIComponent(
        normalizedValue
    );

    if (baseUrl.includes("{value}")) {
        return baseUrl.replaceAll(
            "{value}",
            encodedValue
        );
    }

    if (type === "transaction") {
        if (baseUrl.includes("{hash}")) {
            return baseUrl.replaceAll(
                "{hash}",
                encodedValue
            );
        }
    }

    if (type === "address") {
        if (baseUrl.includes("{address}")) {
            return baseUrl.replaceAll(
                "{address}",
                encodedValue
            );
        }
    }

    return `${baseUrl.replace(/\/+$/, "")}/${encodedValue}`;
}

// ============================================================
// 4. TRANSACTION URL
// ============================================================

export function getTransactionUrl(txHash) {
    if (
        typeof txHash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(txHash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    return buildExplorerUrl(
        EXPLORER_TRANSACTION_URL,
        txHash,
        "transaction"
    );
}

// ============================================================
// 5. ADDRESS URL
// ============================================================

export function getAddressUrl(address) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        throw new Error(
            "Invalid wallet address."
        );
    }

    return buildExplorerUrl(
        EXPLORER_ADDRESS_URL,
        address,
        "address"
    );
}

// ============================================================
// 6. DEFAULT EXPORT
// ============================================================

export default {
    getTransactionUrl,
    getAddressUrl
};
