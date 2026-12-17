
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: WEB3 CONFIGURATION
 * FILE: web3/web3-config.js
 * ============================================================
 *
 * PURPOSE:
 * Initializes and exports shared JosJis Web3 instances.
 *
 * RESPONSIBILITIES:
 * - Load external Web3 dependencies from central configuration.
 * - Initialize the shared Reown AppKit instance.
 * - Initialize the shared Polygon RPC provider.
 * - Initialize the read-only JJS token contract.
 * - Export shared Web3 objects and utilities.
 *
 * ARCHITECTURE:
 * - Application settings come from central configuration.
 * - Blockchain reads use JosJis Core RPC Manager.
 * - Contract ABIs come from Core Contract Registry.
 * - All wallet modules reuse the same AppKit instance.
 * ============================================================
 */

// ============================================================
// 1. LOAD CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    !APP_CONFIG ||
    typeof APP_CONFIG !== "object"
) {
    throw new Error(
        "Central application configuration is unavailable."
    );
}

// ============================================================
// 2. IMPORT CORE MODULES
// ============================================================

import {
    ABIS
} from "../assets/js/core/contract-registry.js";

import {
    getProvider
} from "../assets/js/core/rpc-manager.js";

// ============================================================
// 3. VALIDATE CENTRAL CONFIGURATION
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

        if (
            typeof source !== "string" ||
            !source.startsWith("https://")
        ) {
            throw new Error(
                "Invalid external Web3 dependency source."
            );
        }
    }

    if (
        typeof appKitConfig.projectId !== "string" ||
        !appKitConfig.projectId.trim()
    ) {
        throw new Error(
            "Reown project ID is missing from central configuration."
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

    if (
        !appKitConfig.metadata ||
        typeof appKitConfig.metadata.name !== "string" ||
        typeof appKitConfig.metadata.description !== "string" ||
        typeof appKitConfig.metadata.url !== "string" ||
        !Array.isArray(appKitConfig.metadata.icons)
    ) {
        throw new Error(
            "Invalid Reown application metadata."
        );
    }

    if (
        !Number.isSafeInteger(
            Number(networkConfig.chainId)
        ) ||
        Number(networkConfig.chainId) <= 0
    ) {
        throw new Error(
            "Invalid network chain ID in central configuration."
        );
    }

    if (
        typeof contracts.JJS_TOKEN !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(
            contracts.JJS_TOKEN
        )
    ) {
        throw new Error(
            "Invalid JJS token contract address."
        );
    }
}

validateConfiguration();

// ============================================================
// 4. LOAD EXTERNAL WEB3 DEPENDENCIES
// ============================================================

const ETHERS_SOURCE =
    APP_CONFIG.dependencies.ethers.source;

const APPKIT_SOURCE =
    APP_CONFIG.dependencies.reownAppKit.source;

const ADAPTER_SOURCE =
    APP_CONFIG.dependencies.reownEthersAdapter.source;

const [
    ethersLibrary,
    appKitLibrary,
    adapterLibrary,
    networkLibrary
] = await Promise.all([

    import(ETHERS_SOURCE),

    import(APPKIT_SOURCE),

    import(ADAPTER_SOURCE),

    import(
        `${APPKIT_SOURCE.replace(/\/+$/, "")}/networks`
    )

]);

// ============================================================
// 5. VALIDATE EXTERNAL DEPENDENCIES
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

const {
    polygon
} = networkLibrary;

if (
    typeof Contract !== "function" ||
    typeof formatUnits !== "function"
) {
    throw new Error(
        "Ethers dependency is missing required exports."
    );
}

if (typeof createAppKit !== "function") {
    throw new Error(
        "Reown AppKit createAppKit function is unavailable."
    );
}

if (typeof EthersAdapter !== "function") {
    throw new Error(
        "Reown Ethers Adapter is unavailable."
    );
}

if (
    !polygon ||
    !Number.isSafeInteger(Number(polygon.id))
) {
    throw new Error(
        "Polygon network configuration is unavailable."
    );
}

// ============================================================
// 6. VALIDATE POLYGON NETWORK
// ============================================================

const CONFIGURED_CHAIN_ID =
    Number(APP_CONFIG.network.chainId);

if (
    Number(polygon.id) !== CONFIGURED_CHAIN_ID
) {
    throw new Error(
        "Reown Polygon network does not match central configuration."
    );
}

// ============================================================
// 7. PROJECT CONFIGURATION
// ============================================================

export const PROJECT_ID =
    APP_CONFIG.appKit.projectId;

export const JJS_CONTRACT =
    APP_CONFIG.contracts.JJS_TOKEN;

const JJS_ABI =
    ABIS?.ERC20;

if (
    !JJS_ABI ||
    !Array.isArray(JJS_ABI)
) {
    throw new Error(
        "ERC20 ABI is unavailable from Core Contract Registry."
    );
}

// ============================================================
// 8. SHARED POLYGON RPC PROVIDER
// ============================================================

export const rpcProvider =
    getProvider();

if (
    !rpcProvider ||
    typeof rpcProvider.getNetwork !== "function"
) {
    throw new Error(
        "Core RPC Manager did not provide a valid RPC provider."
    );
}

// ============================================================
// 9. SHARED JJS TOKEN CONTRACT
// ============================================================

export const token = new Contract(
    JJS_CONTRACT,
    JJS_ABI,
    rpcProvider
);

// ============================================================
// 10. WEBSITE METADATA
// ============================================================

const metadata = {

    name: APP_CONFIG.appKit.metadata.name,

    description: APP_CONFIG.appKit.metadata.description,

    url: APP_CONFIG.appKit.metadata.url,

    icons: APP_CONFIG.appKit.metadata.icons

};

// ============================================================
// 11. INITIALIZE SHARED REOWN APPKIT
// ============================================================

const appKitOptions = {

    adapters: [
        new EthersAdapter()
    ],

    networks: [
        polygon
    ],

    defaultNetwork: polygon,

    projectId: PROJECT_ID,

    metadata,

    enableReconnect:
        APP_CONFIG.appKit.enableReconnect,

    features: {
        analytics:
            APP_CONFIG.appKit.enableAnalytics
    }

};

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
// 12. EXPORT SHARED ETHERS UTILITIES
// ============================================================

export {
    formatUnits
};
