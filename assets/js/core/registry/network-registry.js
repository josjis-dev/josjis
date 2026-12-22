
import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

import {
    isPlainObject,
    isPositiveInteger,
    validateUrl,
    deepFreeze
} from "./validators.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    !isPlainObject(APP_CONFIG) ||
    !isPlainObject(APP_CONFIG.network) ||
    !isPlainObject(APP_CONFIG.app)
) {
    throw new Error(
        "Network configuration is unavailable."
    );
}

const NETWORK_CONFIG = APP_CONFIG.network;
const NATIVE_CURRENCY = NETWORK_CONFIG.nativeCurrency;
const EXPLORER_CONFIG = NETWORK_CONFIG.explorer;
const APP_INFO_CONFIG = APP_CONFIG.app;

if (
    !isPlainObject(NATIVE_CURRENCY) ||
    !isPlainObject(EXPLORER_CONFIG)
) {
    throw new Error(
        "Network configuration is incomplete."
    );
}

if (
    !isPositiveInteger(NETWORK_CONFIG.chainId) ||
    NETWORK_CONFIG.chainHex !==
        `0x${NETWORK_CONFIG.chainId.toString(16)}` ||
    typeof NETWORK_CONFIG.name !== "string" ||
    !NETWORK_CONFIG.name.trim() ||
    typeof NETWORK_CONFIG.rpcNetwork !== "string" ||
    !NETWORK_CONFIG.rpcNetwork.trim()
) {
    throw new Error(
        "Invalid blockchain network configuration."
    );
}

if (
    !isPositiveInteger(APP_INFO_CONFIG.defaultChainId) ||
    APP_INFO_CONFIG.defaultChainId !== NETWORK_CONFIG.chainId
) {
    throw new Error(
        "Application default chain ID does not match the network configuration."
    );
}

if (
    typeof NATIVE_CURRENCY.symbol !== "string" ||
    !NATIVE_CURRENCY.symbol.trim() ||
    !Number.isInteger(NATIVE_CURRENCY.decimals) ||
    NATIVE_CURRENCY.decimals < 0 ||
    NATIVE_CURRENCY.decimals > 255
) {
    throw new Error(
        "Invalid native currency configuration."
    );
}

validateUrl(
    EXPLORER_CONFIG.baseUrl,
    "network.explorer.baseUrl"
);

validateUrl(
    EXPLORER_CONFIG.addressUrl,
    "network.explorer.addressUrl"
);

validateUrl(
    EXPLORER_CONFIG.tokenUrl,
    "network.explorer.tokenUrl"
);

validateUrl(
    EXPLORER_CONFIG.transactionUrl,
    "network.explorer.transactionUrl"
);

export const NETWORK = deepFreeze({
    NAME: NETWORK_CONFIG.name,
    CHAIN_ID: NETWORK_CONFIG.chainId,
    CHAIN_HEX: NETWORK_CONFIG.chainHex,
    SYMBOL: NATIVE_CURRENCY.symbol,
    DECIMALS: NATIVE_CURRENCY.decimals,
    RPC_NETWORK: NETWORK_CONFIG.rpcNetwork,
    EXPLORER: EXPLORER_CONFIG.baseUrl,
    EXPLORER_ADDRESS: EXPLORER_CONFIG.addressUrl,
    EXPLORER_TOKEN: EXPLORER_CONFIG.tokenUrl,
    EXPLORER_TRANSACTION: EXPLORER_CONFIG.transactionUrl
});

export default NETWORK;
