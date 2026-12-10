
/**
 * JosJis Ecosystem
 * Module: Token Manager
 * File: assets/js/core/token-manager.js
 * Network: Polygon Mainnet
 *
 * PURPOSE:
 * Provides read-only access to ERC20 tokens and the native POL asset
 * on the Polygon network.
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
 * All blockchain read operations are executed through rpcRequest().
 * The RPC Manager handles provider selection and failover.
 *
 * DEPENDENCIES:
 * - ethers.js: Contract and formatUnits.
 * - contract-registry.js: Token addresses, ABIs, and native metadata.
 * - rpc-manager.js: Managed RPC requests.
 *
 * ARCHITECTURE:
 * Token configuration is obtained through Contract Registry.
 * Contract Registry consumes the centralized app-config.js.
 *
 * IMPORTANT:
 * This module performs read-only blockchain operations.
 * It does not send transactions or modify blockchain state.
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

/**
 * Imports centralized contract and token information.
 *
 * CONTRACTS:
 * Registered ERC20 token configurations.
 *
 * ABIS:
 * Shared smart contract ABI definitions.
 *
 * NATIVE_TOKEN:
 * Native Polygon POL metadata.
 */
import {
    CONTRACTS,
    ABIS,
    NATIVE_TOKEN
} from "./contract-registry.js";


/**
 * Imports the centralized RPC request handler.
 *
 * All blockchain read operations must use rpcRequest()
 * instead of creating independent RPC connections.
 */
import {
    rpcRequest
} from "./rpc-manager.js";


// ============================================================
// 3. ERC20 CONTRACT CREATION
// ============================================================

/**
 * Creates an ERC20 contract instance for the requested token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {object} provider - Ethers-compatible RPC provider.
 * @returns {Contract} Connected ERC20 contract instance.
 *
 * @throws {Error} If the token is not registered.
 * @throws {Error} If the token is not an ERC20 asset.
 * @throws {Error} If the RPC provider is unavailable.
 */
export function getTokenContract(tokenName, provider) {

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
// 4. TOKEN INFORMATION
// ============================================================

/**
 * Retrieves metadata for a registered token or native asset.
 *
 * Native asset metadata is obtained from NATIVE_TOKEN.
 * ERC20 metadata is retrieved from the blockchain.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<object>} Token metadata.
 *
 * @throws {Error} If the token is not registered.
 */
export async function getTokenDetails(tokenName) {

    // Native assets use locally registered metadata.
    if (tokenName === "POL") {

        return {
            name: NATIVE_TOKEN.name,
            symbol: NATIVE_TOKEN.symbol,
            decimals: NATIVE_TOKEN.decimals,
            address: null,
            type: "NATIVE"
        };

    }

    const token = CONTRACTS[tokenName];

    if (!token) {
        throw new Error(
            `Token ${tokenName} is not registered.`
        );
    }

    // ERC20 metadata is retrieved through the managed RPC provider.
    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        // Retrieve token metadata concurrently.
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
// 5. NATIVE POL BALANCE
// ============================================================

/**
 * Retrieves the native POL balance of a wallet.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted balance with token symbol.
 *
 * @throws {Error} If the wallet address is unavailable.
 */
export async function getNativeBalance(address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    return rpcRequest(async provider => {

        // Retrieve the native balance in its smallest unit.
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
// 6. ERC20 TOKEN BALANCE
// ============================================================

/**
 * Retrieves the balance of a registered ERC20 token.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Raw and formatted token balance.
 *
 * @throws {Error} If the wallet address is unavailable.
 * @throws {Error} If the token is not registered.
 */
export async function getTokenBalance(tokenName, address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    const token = CONTRACTS[tokenName];

    if (!token) {
        throw new Error(
            `Token ${tokenName} is not registered.`
        );
    }

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        // Retrieve the wallet balance and token decimals concurrently.
        const [balance, decimals] =
            await Promise.all([

                contract.balanceOf(address),

                contract.decimals()

            ]);

        return {
            raw: balance,

            formatted: formatUnits(
                balance,
                decimals
            ),

            symbol: token.symbol,

            address: token.address
        };

    });

}


// ============================================================
// 7. ALL SUPPORTED ASSET BALANCES
// ============================================================

/**
 * Retrieves balances for all supported JosJis dashboard assets.
 *
 * Supported assets:
 * - JJS: JosJis ERC20 token.
 * - POL: Polygon native asset.
 * - USDT0: ERC20 stablecoin.
 *
 * Promise.allSettled() allows individual balance requests to fail
 * without preventing the other asset balances from being returned.
 *
 * @param {string} address - Wallet address.
 * @returns {Promise<object>} Balance results for JJS, POL, and USDT0.
 *
 * @throws {Error} If the wallet address is unavailable.
 */
export async function getAllBalances(address) {

    if (!address) {
        throw new Error(
            "Wallet address is not available."
        );
    }

    // Request all supported asset balances concurrently.
    const results = await Promise.allSettled([

        getTokenBalance("JJS", address),

        getNativeBalance(address),

        getTokenBalance("USDT0", address)

    ]);

    // Initialize the balance response structure.
    const output = {
        JJS: null,
        POL: null,
        USDT0: null
    };

    // Keep result keys aligned with the request order above.
    const keys = [
        "JJS",
        "POL",
        "USDT0"
    ];

    // Store successful results or individual error messages.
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
// 8. TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves the total supply of a registered ERC20 token.
 *
 * The raw supply is converted into a human-readable value
 * using the token's on-chain decimal configuration.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<object>} Raw and formatted total supply.
 */
export async function getTotalSupply(tokenName) {

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        // Retrieve total supply and token decimals concurrently.
        const [supply, decimals] =
            await Promise.all([

                contract.totalSupply(),

                contract.decimals()

            ]);

        return {
            raw: supply,

            formatted: formatUnits(
                supply,
                decimals
            )
        };

    });

}


// ============================================================
// 9. ERC20 SPENDING ALLOWANCE
// ============================================================

/**
 * Retrieves the ERC20 allowance granted by an owner to a spender.
 *
 * This function only reads the current allowance.
 * It does not request or submit an approval transaction.
 *
 * @param {string} tokenName - Registered token identifier.
 * @param {string} owner - Token owner's wallet address.
 * @param {string} spender - Address authorized to spend tokens.
 * @returns {Promise<object>} Raw and formatted allowance.
 *
 * @throws {Error} If the owner or spender address is unavailable.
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

    return rpcRequest(async provider => {

        const contract = getTokenContract(
            tokenName,
            provider
        );

        // Retrieve the allowance and token decimals concurrently.
        const [allowance, decimals] =
            await Promise.all([

                contract.allowance(owner, spender),

                contract.decimals()

            ]);

        return {
            raw: allowance,

            formatted: formatUnits(
                allowance,
                decimals
            )
        };

    });

}


// ============================================================
// 10. TOKEN CONFIGURATION EXPORTS
// ============================================================

/**
 * Re-exports centralized token registry configuration.
 *
 * Other modules can import token configuration through
 * Token Manager without duplicating registry imports.
 */
export {
    CONTRACTS,
    NATIVE_TOKEN
};
