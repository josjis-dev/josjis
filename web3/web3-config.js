
/**
 * Shared Web3 integration facade.
 *
 * Core owns AppKit, RPC, wallet, and contract registry.
 * This module exposes shared application-level Web3 utilities.
 */

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

import {
    AppKit
} from "../assets/js/core/public/appkit.js";

import {
    Registry
} from "../assets/js/core/public/registry.js";

import {
    RPC
} from "../assets/js/core/public/rpc.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    !APP_CONFIG ||
    typeof APP_CONFIG !== "object" ||
    Array.isArray(APP_CONFIG)
) {
    throw new Error(
        "Central application configuration is unavailable."
    );
}

// ============================================================
// CONFIGURATION
// ============================================================

function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address) &&
        !/^0x0{40}$/i.test(address)
    );
}

const JJS_CONTRACT =
    APP_CONFIG.contracts?.JJS_TOKEN;

if (!isValidAddress(JJS_CONTRACT)) {
    throw new Error(
        "Invalid JJS token contract address."
    );
}

export {
    JJS_CONTRACT
};

// ============================================================
// CORE APPKIT
// ============================================================

export const modal = AppKit.modal;

export const PROJECT_ID =
    AppKit.PROJECT_ID;

// ============================================================
// CORE RPC PROVIDER
// ============================================================

export const rpcProvider = RPC.getProvider();

if (
    !rpcProvider ||
    typeof rpcProvider.getNetwork !== "function"
) {
    throw new Error(
        "Core RPC Manager did not provide a valid RPC provider."
    );
}

// ============================================================
// NETWORK VALIDATION
// ============================================================

const CONFIGURED_CHAIN_ID =
    Number(APP_CONFIG.network?.chainId);

if (
    !Number.isSafeInteger(CONFIGURED_CHAIN_ID) ||
    CONFIGURED_CHAIN_ID <= 0
) {
    throw new Error(
        "Invalid configured network chain ID."
    );
}

const rpcNetwork =
    await rpcProvider.getNetwork();

if (
    Number(rpcNetwork.chainId) !==
    CONFIGURED_CHAIN_ID
) {
    throw new Error(
        "Core RPC provider is connected to an unexpected blockchain network."
    );
}

// ============================================================
// CONTRACT ABI
// ============================================================

const JJS_ABI =
    Registry.ABIS?.ERC20;

if (
    !Array.isArray(JJS_ABI) ||
    JJS_ABI.length === 0
) {
    throw new Error(
        "ERC20 ABI is unavailable from Core Contract Registry."
    );
}

// ============================================================
// ETHERS DEPENDENCY
// ============================================================

const ETHERS_SOURCE =
    APP_CONFIG.dependencies?.ethers?.source;

if (
    typeof ETHERS_SOURCE !== "string" ||
    !ETHERS_SOURCE.startsWith("https://")
) {
    throw new Error(
        "Invalid Ethers.js dependency source."
    );
}

const ethersLibrary =
    await import(ETHERS_SOURCE);

const {
    Contract,
    formatUnits
} = ethersLibrary;

if (
    typeof Contract !== "function" ||
    typeof formatUnits !== "function"
) {
    throw new Error(
        "Required Ethers.js functions are unavailable."
    );
}

// ============================================================
// SHARED READ-ONLY JJS CONTRACT
// ============================================================

export const token = new Contract(
    JJS_CONTRACT,
    JJS_ABI,
    rpcProvider
);

if (
    !token ||
    typeof token.balanceOf !== "function" ||
    typeof token.decimals !== "function" ||
    typeof token.totalSupply !== "function"
) {
    throw new Error(
        "Unable to initialize the shared JJS token contract."
    );
}

// ============================================================
// ETHERS UTILITIES
// ============================================================

export {
    formatUnits
};
