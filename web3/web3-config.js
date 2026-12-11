
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: WEB3 CONFIGURATION
 * FILE: web3/web3-config.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Central configuration module for the JosJis Web3 ecosystem.
 *
 * RESPONSIBILITIES:
 * 1. Initialize Reown AppKit for wallet connectivity.
 * 2. Configure the Polygon Mainnet network.
 * 3. Load WalletConnect project configuration.
 * 4. Initialize the shared Polygon RPC provider.
 * 5. Initialize the JJS token read-only contract.
 * 6. Export shared Web3 objects for other modules.
 *
 * DEPENDENCIES:
 * - Reown AppKit (centralized version)
 * - Reown AppKit Ethers Adapter (centralized version)
 * - Ethers.js (centralized version)
 * - Polygon network configuration
 * - JosJis Central Configuration Loader
 * - JosJis Core RPC Manager
 * - JosJis Core Contract Registry
 *
 * ARCHITECTURE:
 * - Application configuration comes from config/app-config.json.
 * - External library versions come from central dependencies.
 * - Smart contract addresses come from Contract Registry.
 * - RPC connections come from Core RPC Manager.
 *
 * IMPORTANT:
 * This module provides shared Web3 instances.
 * Other modules should reuse these exports instead of
 * creating unnecessary duplicate instances.
 *
 * NOTE:
 * Existing application exports are preserved.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../config/config-loader.js";

// Wait until the central configuration is loaded.
await configReady;

// Retrieve the application configuration.
const APP_CONFIG = getConfig();


// ============================================================
// 2. EXTERNAL LIBRARY CONFIGURATION
// ============================================================

/**
 * Retrieve external library sources from app-config.json.
 */
const DEPENDENCIES = APP_CONFIG.dependencies;

const ETHERS_SOURCE = DEPENDENCIES?.ethers?.source;

const APPKIT_SOURCE = DEPENDENCIES?.reownAppKit?.source;

const ETHERS_ADAPTER_SOURCE =
    DEPENDENCIES?.reownEthersAdapter?.source;

/**
 * Validate external library configuration.
 */
const dependencySources = [
    ETHERS_SOURCE,
    APPKIT_SOURCE,
    ETHERS_ADAPTER_SOURCE
];

if (
    dependencySources.some(
        source =>
            typeof source !== "string" ||
            !source.startsWith("https://")
    )
) {
    throw new Error(
        "Invalid Web3 dependency configuration in app-config.json."
    );
}


// ============================================================
// 3. IMPORT EXTERNAL WEB3 LIBRARIES
// ============================================================

/**
 * Dynamically load all Web3 libraries.
 *
 * Library versions are controlled by app-config.json.
 * This avoids repeating version numbers in this module.
 */
const [
    ethersModule,
    appKitModule,
    adapterModule,
    networkModule
] = await Promise.all([

    import(ETHERS_SOURCE),

    import(APPKIT_SOURCE),

    import(ETHERS_ADAPTER_SOURCE),

    import(`${APPKIT_SOURCE}/networks`)

]);

/**
 * Extract required Ethers.js utilities.
 */
const {
    Contract,
    formatUnits
} = ethersModule;

/**
 * Extract Reown AppKit initialization function.
 */
const {
    createAppKit
} = appKitModule;

/**
 * Extract Ethers adapter.
 */
const {
    EthersAdapter
} = adapterModule;

/**
 * Extract Polygon network definition.
 */
const {
    polygon
} = networkModule;

/**
 * Validate required library exports.
 */
if (
    typeof Contract !== "function" ||
    typeof formatUnits !== "function" ||
    typeof createAppKit !== "function" ||
    typeof EthersAdapter !== "function" ||
    !polygon
) {
    throw new Error(
        "Unable to initialize required Web3 library exports."
    );
}


// ============================================================
// 4. IMPORT CORE CONTRACT REGISTRY
// ============================================================

/**
 * Imports the shared ERC20 ABI and contract registry.
 *
 * Contract addresses and token metadata are managed centrally.
 */
import {
    ABIS,
    CONTRACTS
} from "../assets/js/core/contract-registry.js";


// ============================================================
// 5. IMPORT CORE RPC MANAGER
// ============================================================

/**
 * Imports the shared RPC provider from JosJis Core.
 *
 * RPC Manager handles:
 * - Public RPC connections.
 * - Endpoint health checks.
 * - Automatic failover.
 * - Provider management.
 *
 * This module does not create another RPC provider.
 */
import {
    getProvider
} from "../assets/js/core/rpc-manager.js";


// ============================================================
// 6. PROJECT CONFIGURATION
// ============================================================

/**
 * Reown Cloud project identifier.
 *
 * The value is retrieved from app-config.json.
 */
export const PROJECT_ID =
    APP_CONFIG.appKit.projectId;

/**
 * Official JosJis token contract address.
 *
 * Network: Polygon Mainnet.
 * Standard: ERC-20.
 *
 * The address is obtained from Contract Registry.
 */
export const JJS_CONTRACT =
    CONTRACTS.JJS.address;

/**
 * Validate required project configuration.
 */
if (
    typeof PROJECT_ID !== "string" ||
    !PROJECT_ID.trim()
) {
    throw new Error(
        "Invalid Reown project ID in app-config.json."
    );
}

if (
    typeof JJS_CONTRACT !== "string" ||
    !JJS_CONTRACT.trim()
) {
    throw new Error(
        "JJS token contract address is not configured."
    );
}


// ============================================================
// 7. JJS TOKEN CONTRACT ABI
// ============================================================

/**
 * Uses the shared ERC20 ABI from Contract Registry.
 *
 * ABI definitions remain in JavaScript.
 * This module uses the ABI with a read-only RPC provider.
 */
const JJS_ABI = ABIS.ERC20;


// ============================================================
// 8. POLYGON RPC PROVIDER
// ============================================================

/**
 * Gets the shared RPC provider instance.
 *
 * The provider is managed by Core RPC Manager.
 *
 * PURPOSE:
 * - Read blockchain data.
 * - Communicate with Polygon RPC endpoints.
 * - Provide blockchain access to read-only contracts.
 *
 * Wallet connections and transaction signing remain
 * separate from this public RPC provider.
 */
export const rpcProvider = getProvider();


// ============================================================
// 9. JJS TOKEN CONTRACT INSTANCE
// ============================================================

/**
 * Initializes the JJS token contract using the shared provider.
 *
 * CONTRACT ADDRESS:
 * Retrieved from Contract Registry.
 *
 * ABI:
 * Retrieved from Contract Registry.
 *
 * PROVIDER:
 * Shared Polygon RPC provider.
 *
 * NOTE:
 * This instance is configured for read-only blockchain access.
 */
export const token = new Contract(
    JJS_CONTRACT,
    JJS_ABI,
    rpcProvider
);


// ============================================================
// 10. WEBSITE METADATA
// ============================================================

/**
 * Official JosJis website metadata.
 *
 * This information is provided to Reown AppKit and may appear
 * during wallet connection requests.
 *
 * All metadata values are retrieved from app-config.json.
 */
const metadataConfig = APP_CONFIG.appKit.metadata;

const metadata = Object.freeze({

    name: metadataConfig.name,

    description: metadataConfig.description,

    url: metadataConfig.url,

    icons: Object.freeze([
        ...metadataConfig.icons
    ])

});


// ============================================================
// 11. INITIALIZE REOWN APPKIT
// ============================================================

/**
 * Initializes the shared Reown AppKit instance.
 *
 * CONFIGURATION:
 *
 * adapters:
 * Uses the Ethers adapter for wallet integration.
 *
 * networks:
 * Enables Polygon Mainnet.
 *
 * defaultNetwork:
 * Sets Polygon as the default network.
 *
 * projectId:
 * Uses the centralized Reown project identifier.
 *
 * metadata:
 * Uses official JosJis website metadata.
 *
 * enableReconnect:
 * Uses the centralized reconnection setting.
 *
 * features.analytics:
 * Uses the centralized analytics setting.
 *
 * IMPORTANT:
 * Other JosJis modules should reuse this modal instance
 * to maintain a consistent wallet connection session.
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
            APP_CONFIG.appKit.enableAnalytics
    }

});


// ============================================================
// 12. EXPORT SHARED ETHERS UTILITIES
// ============================================================

/**
 * Exports formatUnits for other JosJis modules.
 *
 * This allows other modules to format blockchain token values
 * without importing another Ethers.js instance.
 */
export {
    formatUnits
};
