
/**
 * Centralized Reown AppKit initialization.
 *
 * This module is a Core foundation module.
 * It must not import wallet-manager.js, web3-config.js,
 * or core/index.js.
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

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
            `Required AppKit dependency is unavailable: ${name}.`
        );
    }
}

function validateConfiguration() {
    const dependencies = APP_CONFIG?.dependencies;
    const appKitConfig = APP_CONFIG?.appKit;
    const networkConfig = APP_CONFIG?.network;

    if (
        !dependencies ||
        !appKitConfig ||
        !networkConfig
    ) {
        throw new Error(
            "Required AppKit configuration sections are missing."
        );
    }

    const sources = [
        dependencies.reownAppKit?.source,
        dependencies.reownEthersAdapter?.source
    ];

    for (const source of sources) {
        if (!isValidHttpsUrl(source)) {
            throw new Error(
                "Invalid AppKit dependency source."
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
}

validateConfiguration();

// ============================================================
// LOAD APPKIT DEPENDENCIES
// ============================================================

const APPKIT_SOURCE =
    APP_CONFIG.dependencies.reownAppKit.source;

const ADAPTER_SOURCE =
    APP_CONFIG.dependencies.reownEthersAdapter.source;

const NETWORK_SOURCE =
    `${APPKIT_SOURCE.replace(/\/+$/, "")}/networks`;

const [
    appKitLibrary,
    adapterLibrary,
    networkLibrary
] = await Promise.all([
    import(APPKIT_SOURCE),
    import(ADAPTER_SOURCE),
    import(NETWORK_SOURCE)
]);

const {
    createAppKit
} = appKitLibrary;

const {
    EthersAdapter
} = adapterLibrary;

requireFunction(
    createAppKit,
    "Reown createAppKit"
);

requireFunction(
    EthersAdapter,
    "Reown EthersAdapter"
);

// ============================================================
// RESOLVE NETWORK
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
// APPKIT METADATA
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
// APPKIT OPTIONS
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
        APP_CONFIG.appKit.projectId,

    metadata,

    enableReconnect:
        APP_CONFIG.appKit.enableReconnect,

    features: {
        analytics:
            APP_CONFIG.appKit.enableAnalytics
    }
};

// ============================================================
// SINGLE SHARED APPKIT INSTANCE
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

export const PROJECT_ID =
    APP_CONFIG.appKit.projectId;

export const APP_NETWORK_CONFIG = Object.freeze({
    name: NETWORK_NAME,
    chainId: CONFIGURED_CHAIN_ID
});

export default modal;
