
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: WEB3 CONFIGURATION
 * FILE: web3/web3-config.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Initializes and exports shared JosJis Web3 instances.
 *
 * RESPONSIBILITIES:
 * 1. Load external Web3 dependencies from central configuration.
 * 2. Initialize Reown AppKit for wallet connectivity.
 * 3. Initialize the shared Polygon RPC provider.
 * 4. Initialize the read-only JJS token contract.
 * 5. Export shared Web3 objects and utilities.
 *
 * ARCHITECTURE:
 * - Application settings come from config/app-config.json.
 * - Configuration loading is handled by config-loader.js.
 * - Blockchain reads use the JosJis Core RPC Manager.
 * - Contract ABIs come from the Core Contract Registry.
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

// ============================================================
// 2. LOAD EXTERNAL WEB3 DEPENDENCIES
// ============================================================

const ETHERS_SOURCE =
    APP_CONFIG.dependencies.ethers.source;

const APPKIT_SOURCE =
    APP_CONFIG.dependencies.reownAppKit.source;

const ADAPTER_SOURCE =
    APP_CONFIG.dependencies.reownEthersAdapter.source;

if (
    !ETHERS_SOURCE.startsWith("https://") ||
    !APPKIT_SOURCE.startsWith("https://") ||
    !ADAPTER_SOURCE.startsWith("https://")
) {
    throw new Error(
        "Invalid external Web3 dependency source."
    );
}

const [
    ethersLibrary,
    appKitLibrary,
    adapterLibrary,
    networkLibrary
] = await Promise.all([
    import(ETHERS_SOURCE),
    import(APPKIT_SOURCE),
    import(ADAPTER_SOURCE),
    import(`${APPKIT_SOURCE}/networks`)
]);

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

// ============================================================
// 3. IMPORT CORE CONTRACT REGISTRY
// ============================================================

import {
    ABIS
} from "../assets/js/core/contract-registry.js";

// ============================================================
// 4. IMPORT CORE RPC MANAGER
// ============================================================

import {
    getProvider
} from "../assets/js/core/rpc-manager.js";

// ============================================================
// 5. PROJECT CONFIGURATION
// ============================================================

/**
 * Reown Cloud project identifier.
 */
export const PROJECT_ID =
    APP_CONFIG.appKit.projectId;

/**
 * Official JJS token contract address.
 */
export const JJS_CONTRACT =
    APP_CONFIG.contracts.JJS_TOKEN;

/**
 * Shared ERC20 ABI from the Core Contract Registry.
 */
const JJS_ABI = ABIS.ERC20;

// ============================================================
// 6. SHARED POLYGON RPC PROVIDER
// ============================================================

/**
 * Uses the provider managed by JosJis Core RPC Manager.
 */
export const rpcProvider = getProvider();

// ============================================================
// 7. SHARED JJS TOKEN CONTRACT
// ============================================================

/**
 * Initializes the read-only JJS token contract.
 */
export const token = new Contract(
    JJS_CONTRACT,
    JJS_ABI,
    rpcProvider
);

// ============================================================
// 8. WEBSITE METADATA
// ============================================================

/**
 * Uses official project metadata from central configuration.
 */
const metadata = {
    name: APP_CONFIG.appKit.metadata.name,
    description: APP_CONFIG.appKit.metadata.description,
    url: APP_CONFIG.appKit.metadata.url,
    icons: APP_CONFIG.appKit.metadata.icons
};

// ============================================================
// 9. INITIALIZE REOWN APPKIT
// ============================================================

/**
 * Creates the shared AppKit instance.
 *
 * Other JosJis modules should reuse this instance.
 */
export const modal = createAppKit({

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
            APP_CONFIG.appKit.analytics
    }

});

// ============================================================
// 10. EXPORT SHARED ETHERS UTILITIES
// ============================================================

export {
    formatUnits
};
