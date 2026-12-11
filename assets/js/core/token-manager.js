
/**
 * JosJis Ecosystem
 * Module: Token Manager
 * File: assets/js/core/token-manager.js
 * Network: Polygon Mainnet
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
 * RPC HANDLING:
 * All blockchain read operations use rpcRequest().
 * The RPC Manager handles provider selection and failover.
 *
 * ARCHITECTURE:
 * Token addresses, symbols, and decimals are obtained
 * from the centralized Contract Registry.
 *
 * IMPORTANT:
 * This module performs read-only blockchain operations.
 */

// ============================================================
// 1. EXTERNAL DEPENDENCIES
// ============================================================

import {
    Contract,
    formatUnits
} from "https://esm.sh/ethers@6.15.0";


// ============================================================
// 2. CORE DEPENDENCIES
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
// 3. TOKEN CONFIGURATION VALIDATION
// ============================================================

/**
 * Retrieves and validates a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {object} Registered token configuration.
 *
 * @throws {Error} If the token is not registered.
 * @throws {Error} If the token is not an ERC20 asset.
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
// 4. ERC20 CONTRACT CREATION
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
// 5. TOKEN INFORMATION
// ============================================================

/**
 * Retrieves metadata for a registered token or native asset.
 *
 * Native asset metadata comes from the Contract Registry.
 * ERC20 metadata is retrieved from the blockchain.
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
// 6. NATIVE POL BALANCE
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
// 7. ERC20 TOKEN BALANCE
// ============================================================

/**
 * Retrieves the balance of a registered ERC20 token.
 *
 * Token decimals are obtained from the Contract Registry
 * to avoid unnecessary on-chain decimals() requests.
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
// 8. ALL SUPPORTED ASSET BALANCES
// ============================================================

/**
 * Retrieves balances for all supported JosJis assets.
 *
 * Supported assets:
 * - JJS
 * - POL
 * - USDT0
 *
 * Promise.allSettled() allows individual asset requests
 * to fail without preventing other results from returning.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Balance results.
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
// 9. TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves the total supply of a registered ERC20 token.
 *
 * Token decimals are obtained from the Contract Registry.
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
// 10. ERC20 SPENDING ALLOWANCE
// ============================================================

/**
 * Retrieves the ERC20 allowance granted by an owner to a spender.
 *
 * This function only reads the current allowance.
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
// 11. TOKEN CONFIGURATION EXPORTS
// ============================================================

/**
 * Re-exports centralized token registry configuration.
 */
export {
    CONTRACTS,
    NATIVE_TOKEN
};
