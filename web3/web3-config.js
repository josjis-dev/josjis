/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: WEB3 CONFIGURATION
 * FILE: web3/web3-config.js
 * ============================================================
 *
 * PURPOSE:
 * Provides shared Web3 instances and initializes Reown AppKit.
 *
 * RESPONSIBILITIES:
 * - Load centralized application configuration.
 * - Load configured Web3 dependencies.
 * - Resolve and validate the configured network.
 * - Use Core RPC Manager for read-only blockchain access.
 * - Use Core Contract Registry for contract ABIs.
 * - Initialize one shared Reown AppKit instance.
 * - Export shared Web3 utilities and instances.
 *
 * ARCHITECTURE:
 *
 * config/config-loader.js
 *          |
 *          v
 * Central Application Configuration
 *          |
 *          +-----------------------------+
 *          |                             |
 *          v                             v
 * Core Contract Registry           Core RPC Manager
 *          |                             |
 *          v                             v
 *       Contract ABI                 RPC Provider
 *          |                             |
 *          +--------------+--------------+
 *                         |
 *                         v
 *                  web3-config.js
 *                         |
 *             +-----------+-----------+
 *             |                       |
 *             v                       v
 *       Read-only Web3            Reown AppKit
 *             |                       |
 *             v                       v
 *       Application Reads        Wallet Sessions
 *
 * IMPORTANT:
 * - Application configuration must come from config-loader.js.
 * - Read-only RPC access must use Core RPC Manager.
 * - Contract ABIs must come from Core Contract Registry.
 * - Transaction signing must use the wallet provider.
 * - Public RPC must never be used as a transaction signer.
 * - This module must not contain application business logic.
 *
 * PUBLIC EXPORTS:
 * PROJECT_ID
 * JJS_CONTRACT
 * rpcProvider
 * token
 * modal
 * formatUnits
 *
 * ============================================================
 */

// ============================================================
// 1. MODULE IMPORTS
// ============================================================

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

import {
    ABIS
} from "../assets/js/core/contract-registry.js";

import {
    getProvider
} from "../assets/js/core/rpc-manager.js";

// ============================================================
// 2. LOAD CENTRAL CONFIGURATION
// ============================================================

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
// 3. VALIDATION HELPERS
// ============================================================

function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address) &&
        !/^0x0{40}$/i.test(address)
    );
}

function isValidHttpsUrl(value) {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

function requireFunction(value, name) {
    if (typeof value !== "function") {
        throw new Error(
            `Required Web3 function is unavailable: ${name}.`
        );
    }
}

// ============================================================
// 4. VALIDATE CENTRAL CONFIGURATION
// ============================================================

function validateConfiguration() {
    const dependencies = APP_CONFIG.dependencies;
    const appKitConfig = APP_CONFIG.appKit;
    const networkConfig = APP_CONFIG.network;
    const contracts = APP_CONFIG.contracts;

    if (
        !dependencies ||
        !appKitConfig ||
        !networkConfig ||
        !contracts
    ) {
        throw new Error(
            "Required central Web3 configuration sections are missing."
        );
    }

    const dependencySources = [
        dependencies.ethers?.source,
        dependencies.reownAppKit?.source,
        dependencies.reownEthersAdapter?.source
    ];

    for (const source of dependencySources) {
        if (!isValidHttpsUrl(source)) {
            throw new Error(
                "Invalid external Web3 dependency source."
            );
        }
    }

    if (
        typeof appKitConfig.projectId !== "string" ||
        !/^[a-fA-F0-9]{32}$/.test(
            appKitConfig.projectId
        )
    ) {
        throw new Error(
            "Invalid Reown project ID."
        );
    }

    if (
        typeof appKitConfig.enableReconnect !== "boolean" ||
        typeof appKitConfig.enableAnalytics !== "boolean"
    ) {
        throw new Error(
            "Invalid Reown AppKit feature configuration."
        );
    }

    const metadata = appKitConfig.metadata;

    if (
        !metadata ||
        typeof metadata !== "object" ||
        typeof metadata.name !== "string" ||
        !metadata.name.trim() ||
        typeof metadata.description !== "string" ||
        !metadata.description.trim() ||
        !isValidHttpsUrl(metadata.url) ||
        !Array.isArray(metadata.icons) ||
        metadata.icons.length === 0 ||
        metadata.icons.some(
            icon => !isValidHttpsUrl(icon)
        )
    ) {
        throw new Error(
            "Invalid Reown application metadata."
        );
    }

    if (
        typeof networkConfig.rpcNetwork !== "string" ||
        !networkConfig.rpcNetwork.trim() ||
        !Number.isSafeInteger(networkConfig.chainId) ||
        networkConfig.chainId <= 0
    ) {
        throw new Error(
            "Invalid network configuration."
        );
    }

    if (
        appKitConfig.network !== networkConfig.rpcNetwork
    ) {
        throw new Error(
            "Reown network does not match central network configuration."
        );
    }

    if (!isValidAddress(contracts.JJS_TOKEN)) {
        throw new Error(
            "Invalid JJS token contract address."
        );
    }
}

validateConfiguration();

// ============================================================
// 5. LOAD EXTERNAL WEB3 DEPENDENCIES
// ============================================================

const ETHERS_SOURCE =
    APP_CONFIG.dependencies.ethers.source;

const APPKIT_SOURCE =
    APP_CONFIG.dependencies.reownAppKit.source;

const ADAPTER_SOURCE =
    APP_CONFIG.dependencies.reownEthersAdapter.source;

const NETWORK_SOURCE =
    `${APPKIT_SOURCE.replace(/\/+$/, "")}/networks`;

const [
    ethersLibrary,
    appKitLibrary,
    adapterLibrary,
    networkLibrary
] = await Promise.all([
    import(ETHERS_SOURCE),
    import(APPKIT_SOURCE),
    import(ADAPTER_SOURCE),
    import(NETWORK_SOURCE)
]);

// ============================================================
// 6. VALIDATE EXTERNAL DEPENDENCIES
// ============================================================

const {
    Contract,
    formatUnits
} = ethersLibrary;

const {
    createAppKit
} = appKitLibrary;

const {
    EthersAdapter
} = adapterLibrary;

requireFunction(
    Contract,
    "ethers.Contract"
);

requireFunction(
    formatUnits,
    "ethers.formatUnits"
);

requireFunction(
    createAppKit,
    "Reown createAppKit"
);

requireFunction(
    EthersAdapter,
    "Reown EthersAdapter"
);

// ============================================================
// 7. RESOLVE CONFIGURED NETWORK
// ============================================================

const NETWORK_NAME =
    APP_CONFIG.network.rpcNetwork;

const CONFIGURED_CHAIN_ID =
    APP_CONFIG.network.chainId;

const APP_NETWORK =
    networkLibrary[NETWORK_NAME];

if (
    !APP_NETWORK ||
    !Number.isSafeInteger(Number(APP_NETWORK.id))
) {
    throw new Error(
        `Configured network is unavailable in Reown AppKit: ${NETWORK_NAME}.`
    );
}

if (
    Number(APP_NETWORK.id) !== CONFIGURED_CHAIN_ID
) {
    throw new Error(
        "Reown network chain ID does not match central configuration."
    );
}

// ============================================================
// 8. PROJECT CONFIGURATION
// ============================================================

export const PROJECT_ID =
    APP_CONFIG.appKit.projectId;

export const JJS_CONTRACT =
    APP_CONFIG.contracts.JJS_TOKEN;

// ============================================================
// 9. LOAD CONTRACT ABI FROM CORE REGISTRY
// ============================================================

const JJS_ABI = ABIS?.ERC20;

if (
    !Array.isArray(JJS_ABI) ||
    JJS_ABI.length === 0
) {
    throw new Error(
        "ERC20 ABI is unavailable from Core Contract Registry."
    );
}

// ============================================================
// 10. SHARED CORE RPC PROVIDER
// ============================================================

export const rpcProvider = getProvider();

if (
    !rpcProvider ||
    typeof rpcProvider.getNetwork !== "function"
) {
    throw new Error(
        "Core RPC Manager did not provide a valid RPC provider."
    );
}

// ============================================================
// 11. VALIDATE RPC NETWORK
// ============================================================

const rpcNetwork = await rpcProvider.getNetwork();

const RPC_CHAIN_ID =
    Number(rpcNetwork.chainId);

if (
    !Number.isSafeInteger(RPC_CHAIN_ID) ||
    RPC_CHAIN_ID !== CONFIGURED_CHAIN_ID
) {
    throw new Error(
        "Core RPC provider is connected to an unexpected blockchain network."
    );
}

// ============================================================
// 12. SHARED READ-ONLY JJS TOKEN CONTRACT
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
// 13. REOWN APPLICATION METADATA
// ============================================================

const metadata = Object.freeze({
    name: APP_CONFIG.appKit.metadata.name,

    description:
        APP_CONFIG.appKit.metadata.description,

    url:
        APP_CONFIG.appKit.metadata.url,

    icons: [
        ...APP_CONFIG.appKit.metadata.icons
    ]
});

// ============================================================
// 14. REOWN APPKIT OPTIONS
// ============================================================

const appKitOptions = {
    adapters: [
        new EthersAdapter()
    ],

    networks: [
        APP_NETWORK
    ],

    defaultNetwork:
        APP_NETWORK,

    projectId:
        PROJECT_ID,

    metadata,

    enableReconnect:
        APP_CONFIG.appKit.enableReconnect,

    features: {
        analytics:
            APP_CONFIG.appKit.enableAnalytics
    }
};

// ============================================================
// 15. INITIALIZE SHARED REOWN APPKIT
// ============================================================

export const modal = createAppKit(
    appKitOptions
);

if (
    !modal ||
    typeof modal.open !== "function" ||
    typeof modal.getState !== "function" ||
    typeof modal.getAddress !== "function" ||
    typeof modal.getChainId !== "function"
) {
    throw new Error(
        "Reown AppKit initialization failed."
    );
}

// ============================================================
// 16. EXPORT SHARED ETHERS UTILITIES
// ============================================================

export {
    formatUnits
};
