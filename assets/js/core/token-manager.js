
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: TOKEN MANAGER
 * FILE: assets/js/core/token-manager.js
 * NETWORK: Configured Network
 * ============================================================
 *
 * PURPOSE:
 * Provides read-only access to registered ERC20 tokens
 * and the native network asset.
 *
 * RESPONSIBILITIES:
 * - Create ERC20 contract instances.
 * - Retrieve token metadata.
 * - Retrieve native asset balances.
 * - Retrieve ERC20 token balances.
 * - Retrieve balances for all registered assets.
 * - Retrieve token total supply.
 * - Retrieve ERC20 spending allowances.
 *
 * CONFIGURATION:
 * - Ethers dependency: Central App Configuration.
 * - Token addresses and metadata: Contract Registry.
 * - RPC operations: RPC Manager.
 *
 * IMPORTANT:
 * This module performs read-only blockchain operations.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG?.dependencies?.ethers?.source) {
    throw new Error(
        "Ethers dependency is missing from central configuration."
    );
}

// ============================================================
// 2. EXTERNAL DEPENDENCIES
// ============================================================

const {
    Contract,
    formatUnits,
    isAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// 3. CORE DEPENDENCIES
// ============================================================

import {
    CONTRACTS,
    ABIS,
    NATIVE_TOKEN
} from "./contract-registry.js";

import {
    rpcRequest
} from "./rpc-manager.js";

// ============================================================
// 4. TOKEN CONFIGURATION
// ============================================================

/**
 * Retrieves and validates a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {object} Registered token configuration.
 */
function getErc20TokenConfig(tokenName) {
    if (
        typeof tokenName !== "string" ||
        !tokenName.trim()
    ) {
        throw new TypeError(
            "Token identifier must be a valid string."
        );
    }

    const normalizedName = tokenName.trim();
    const token = CONTRACTS[normalizedName];

    if (!token) {
        throw new Error(
            `Token ${normalizedName} is not registered.`
        );
    }

    if (token.type !== "ERC20") {
        throw new Error(
            `${normalizedName} is not an ERC20 token.`
        );
    }

    if (!isAddress(token.address)) {
        throw new Error(
            `Invalid contract address for ${normalizedName}.`
        );
    }

    if (
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            `Invalid decimal configuration for ${normalizedName}.`
        );
    }

    if (
        typeof token.symbol !== "string" ||
        !token.symbol.trim()
    ) {
        throw new Error(
            `Invalid token symbol for ${normalizedName}.`
        );
    }

    return token;
}

/**
 * Returns identifiers for all registered supported assets.
 *
 * ERC20 assets are obtained from Contract Registry.
 * The native asset is obtained from Native Token configuration.
 *
 * @returns {string[]} Supported asset identifiers.
 */
export function getSupportedAssetNames() {
    const tokenNames = Object.keys(CONTRACTS);

    if (
        tokenNames.some(
            name => name.toUpperCase() === "POL"
        )
    ) {
        throw new Error(
            "The POL identifier is reserved for the native asset."
        );
    }

    if (
        !NATIVE_TOKEN ||
        typeof NATIVE_TOKEN.symbol !== "string" ||
        !NATIVE_TOKEN.symbol.trim() ||
        !Number.isInteger(NATIVE_TOKEN.decimals) ||
        NATIVE_TOKEN.decimals < 0 ||
        NATIVE_TOKEN.decimals > 255
    ) {
        throw new Error(
            "Native asset configuration is invalid."
        );
    }

    for (const tokenName of tokenNames) {
        getErc20TokenConfig(tokenName);
    }

    return [
        ...tokenNames,
        "POL"
    ];
}

// ============================================================
// 5. WALLET ADDRESS VALIDATION
// ============================================================

/**
 * Validates an Ethereum-compatible wallet address.
 *
 * @param {string} address - Wallet address.
 * @param {string} label - Address description.
 * @returns {string} Validated address.
 */
function validateAddress(address, label = "Wallet") {
    if (
        typeof address !== "string" ||
        !isAddress(address.trim())
    ) {
        throw new Error(
            `Invalid ${label.toLowerCase()} address.`
        );
    }

    return address.trim();
}

// ============================================================
// 6. ERC20 CONTRACT CREATION
// ============================================================

/**
 * Creates an ERC20 contract instance.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {object} provider - Ethers-compatible RPC provider.
 * @returns {Contract} Connected ERC20 contract instance.
 */
export function getTokenContract(tokenName, provider) {
    const token = getErc20TokenConfig(tokenName);

    if (!provider) {
        throw new Error(
            "RPC provider is not available."
        );
    }

    return new Contract(
        token.address,
        ABIS.ERC20,
        provider
    );
}

// ============================================================
// 7. TOKEN INFORMATION
// ============================================================

/**
 * Retrieves metadata for a registered token or native asset.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<object>} Token metadata.
 */
export async function getTokenDetails(tokenName) {
    if (
        typeof tokenName !== "string" ||
        !tokenName.trim()
    ) {
        throw new TypeError(
            "Token identifier must be a valid string."
        );
    }

    const normalizedName = tokenName.trim();

    if (normalizedName === "POL") {
        return {
            name: NATIVE_TOKEN.name,
            symbol: NATIVE_TOKEN.symbol,
            decimals: NATIVE_TOKEN.decimals,
            address: null,
            type: "NATIVE"
        };
    }

    const token = getErc20TokenConfig(normalizedName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            normalizedName,
            provider
        );

        const [name, symbol, decimals] =
            await Promise.all([
                contract.name(),
                contract.symbol(),
                contract.decimals()
            ]);

        const normalizedDecimals = Number(decimals);

        if (
            !Number.isInteger(normalizedDecimals) ||
            normalizedDecimals < 0 ||
            normalizedDecimals > 255
        ) {
            throw new Error(
                `Invalid on-chain decimals for ${normalizedName}.`
            );
        }

        return {
            name: String(name),
            symbol: String(symbol),
            decimals: normalizedDecimals,
            address: token.address,
            type: "ERC20"
        };
    });
}

// ============================================================
// 8. NATIVE ASSET BALANCE
// ============================================================

/**
 * Retrieves the native asset balance of a wallet.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted balance.
 */
export async function getNativeBalance(address) {
    const walletAddress = validateAddress(address);

    return rpcRequest(async provider => {
        const balance = await provider.getBalance(
            walletAddress
        );

        return {
            raw: balance,
            formatted: formatUnits(
                balance,
                NATIVE_TOKEN.decimals
            ),
            symbol: NATIVE_TOKEN.symbol
        };
    });
}

// ============================================================
// 9. ERC20 TOKEN BALANCE
// ============================================================

/**
 * Retrieves the balance of a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted token balance.
 */
export async function getTokenBalance(tokenName, address) {
    const walletAddress = validateAddress(address);
    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            tokenName,
            provider
        );

        const balance = await contract.balanceOf(
            walletAddress
        );

        return {
            raw: balance,
            formatted: formatUnits(
                balance,
                token.decimals
            ),
            symbol: token.symbol,
            address: token.address
        };
    });
}

// ============================================================
// 10. ALL REGISTERED ASSET BALANCES
// ============================================================

/**
 * Retrieves balances for all registered supported assets.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Asset balance collection.
 */
export async function getAllBalances(address) {
    const walletAddress = validateAddress(address);
    const assetNames = getSupportedAssetNames();

    const tasks = assetNames.map(assetName => {
        if (assetName === "POL") {
            return getNativeBalance(walletAddress);
        }

        return getTokenBalance(
            assetName,
            walletAddress
        );
    });

    const results = await Promise.allSettled(tasks);
    const output = {};

    results.forEach((result, index) => {
        const assetName = assetNames[index];

        if (result.status === "fulfilled") {
            output[assetName] = result.value;
        } else {
            output[assetName] = {
                error: result.reason?.message ||
                    "Failed to retrieve balance."
            };
        }
    });

    return output;
}

// ============================================================
// 11. TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves the total supply of a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<object>} Raw and formatted total supply.
 */
export async function getTotalSupply(tokenName) {
    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            tokenName,
            provider
        );

        const supply = await contract.totalSupply();

        return {
            raw: supply,
            formatted: formatUnits(
                supply,
                token.decimals
            ),
            symbol: token.symbol
        };
    });
}

// ============================================================
// 12. ERC20 SPENDING ALLOWANCE
// ============================================================

/**
 * Retrieves the ERC20 allowance granted by an owner to a spender.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} owner - Token owner's wallet address.
 * @param {string} spender - Authorized spender address.
 * @returns {Promise<object>} Raw and formatted allowance.
 */
export async function getAllowance(
    tokenName,
    owner,
    spender
) {
    const ownerAddress = validateAddress(
        owner,
        "Owner"
    );

    const spenderAddress = validateAddress(
        spender,
        "Spender"
    );

    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            tokenName,
            provider
        );

        const allowance = await contract.allowance(
            ownerAddress,
            spenderAddress
        );

        return {
            raw: allowance,
            formatted: formatUnits(
                allowance,
                token.decimals
            ),
            symbol: token.symbol
        };
    });
}

// ============================================================
// 13. TOKEN CONFIGURATION EXPORTS
// ============================================================

/**
 * Re-exports centralized token registry configuration.
 */
export {
    CONTRACTS,
    NATIVE_TOKEN
};
