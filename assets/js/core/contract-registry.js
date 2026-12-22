
import { deepFreeze } from "./registry/validators.js";

import {
    NETWORK
} from "./registry/network-registry.js";

import {
    CONTRACTS,
    NATIVE_TOKENS,
    NATIVE_TOKEN,
    getContract,
    getContractAddress,
    getTokenDecimals,
    getTokenSymbol,
    getTokenInfo,
    getAllContracts,
    getNativeToken,
    getAllNativeTokens
} from "./registry/token-registry.js";

import {
    SMART_CONTRACTS,
    getSmartContract,
    getRegisteredContractAddress,
    isRegisteredContract
} from "./registry/smart-contract-registry.js";

import {
    STAKING,
    LIQUIDITY,
    DEPENDENCIES,
    APPKIT_CONFIG,
    RPC_CONFIG,
    DONATION_CONFIG,
    getProtocolConfigVersion
} from "./registry/protocol-registry.js";

import {
    ABIS
} from "./registry/abi-registry.js";

import {
    getExplorerAddress,
    getExplorerTransaction,
    getExplorerToken
} from "./registry/explorer.js";

// Preserve the original public API.
export {
    NETWORK,
    CONTRACTS,
    NATIVE_TOKENS,
    SMART_CONTRACTS,
    STAKING,
    LIQUIDITY,
    NATIVE_TOKEN,
    DEPENDENCIES,
    APPKIT_CONFIG,
    RPC_CONFIG,
    DONATION_CONFIG,
    ABIS,
    getContract,
    getContractAddress,
    getTokenDecimals,
    getTokenSymbol,
    getTokenInfo,
    getAllContracts,
    getNativeToken,
    getAllNativeTokens,
    getSmartContract,
    getRegisteredContractAddress,
    getExplorerAddress,
    getExplorerTransaction,
    getExplorerToken,
    isRegisteredContract
};

// Preserve the original function name.
export function getRegistryConfigVersion() {
    return getProtocolConfigVersion();
}

// Preserve the original default export structure.
const ContractRegistry = {
    NETWORK,
    CONTRACTS,
    NATIVE_TOKENS,
    SMART_CONTRACTS,
    STAKING,
    LIQUIDITY,
    NATIVE_TOKEN,
    DEPENDENCIES,
    APPKIT_CONFIG,
    RPC_CONFIG,
    DONATION_CONFIG,
    ABIS,
    getContract,
    getContractAddress,
    getTokenDecimals,
    getTokenSymbol,
    getTokenInfo,
    getAllContracts,
    getNativeToken,
    getAllNativeTokens,
    getSmartContract,
    getRegisteredContractAddress,
    getExplorerAddress,
    getExplorerTransaction,
    getExplorerToken,
    isRegisteredContract,
    getRegistryConfigVersion
};

export default deepFreeze(ContractRegistry);
