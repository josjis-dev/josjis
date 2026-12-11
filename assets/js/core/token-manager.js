
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: TOKEN MANAGER
 * FILE: assets/js/core/token-manager.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides read-only access to registered ERC20 tokens
 * and the native POL asset.
 *
 * RESPONSIBILITIES:
 * - Create ERC20 contract instances.
 * - Retrieve token metadata.
 * - Retrieve native POL balances.
 * - Retrieve ERC20 token balances.
 * - Retrieve balances for all supported assets.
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
    formatUnits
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
// 4. TOKEN CONFIGURATION VALIDATION
// ============================================================

/**
 * Retrieves and validates a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {object} Registered token configuration.
 */
function getErc20TokenConfig(tokenName) {

    const token = CONTRACTS[tokenName];

    if (!token) {
        throw new Error(
            `Token ${tokenName} is not registered.`
        );
    }

    if (token.type !== "ERC20") {
        throw new Error(
            `${tokenName} is not an ERC20 token.`
        );
    }

    return token;
}

// ============================================================
// 5. ERC20 CONTRACT CREATION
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
// 6. TOKEN INFORMATION
// ============================================================

/**
 * Retrieves metadata for a registered token or native asset.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<object>} Token metadata.
 */
export async function getTokenDetails(tokenName) {

    if (tokenName === "POL") {

        return {
            name: NATIVE_TOKEN.name,
            symbol: NATIVE_TOKEN.symbol,
            decimals: NATIVE_TOKEN.decimals,
            address: null,
            type: "NATIVE"
        };

    }

    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        const [name, symbol, decimals] =
            await Promise.all([
                contract.name(),
                contract.symbol(),
                contract.decimals()
            ]);

        return {
            name,
            symbol,
            decimals: Number(decimals),
            address: token.address,
            type: "ERC20"
        };

    });

}

// ============================================================
// 7. NATIVE POL BALANCE
// ============================================================

/**
 * Retrieves the native POL balance of a wallet.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted balance.
 */
export async function getNativeBalance(address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    return rpcRequest(async provider => {

        const balance = await provider.getBalance(address);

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
// 8. ERC20 TOKEN BALANCE
// ============================================================

/**
 * Retrieves the balance of a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted token balance.
 */
export async function getTokenBalance(tokenName, address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        const balance = await contract.balanceOf(address);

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
// 9. ALL SUPPORTED ASSET BALANCES
// ============================================================

/**
 * Retrieves balances for all supported JosJis assets.
 *
 * Supported assets:
 * - JJS
 * - POL
 * - USDT0
 */
export async function getAllBalances(address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    const results = await Promise.allSettled([

        getTokenBalance("JJS", address),
        getNativeBalance(address),
        getTokenBalance("USDT0", address)

    ]);

    const output = {
        JJS: null,
        POL: null,
        USDT0: null
    };

    const keys = [
        "JJS",
        "POL",
        "USDT0"
    ];

    results.forEach((result, index) => {

        const key = keys[index];

        if (result.status === "fulfilled") {

            output[key] = result.value;

        } else {

            output[key] = {
                error: result.reason?.message ||
                    "Failed to retrieve balance."
            };

        }

    });

    return output;

}

// ============================================================
// 10. TOKEN TOTAL SUPPLY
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
            )
        };

    });

}

// ============================================================
// 11. ERC20 SPENDING ALLOWANCE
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

    if (!owner || !spender) {
        throw new Error(
            "Owner or spender address is not available."
        );
    }

    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        const allowance = await contract.allowance(
            owner,
            spender
        );

        return {
            raw: allowance,
            formatted: formatUnits(
                allowance,
                token.decimals
            )
        };

    });

}

// ============================================================
// 12. TOKEN CONFIGURATION EXPORTS
// ============================================================

/**
 * Re-exports centralized token registry configuration.
 */
export {
    CONTRACTS,
    NATIVE_TOKEN
};
