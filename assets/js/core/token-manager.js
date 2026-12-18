
/**
 * Provides read-only access to registered ERC20 tokens
 * and the native network asset.
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

import {
    CONTRACTS,
    ABIS,
    NATIVE_TOKEN
} from "./contract-registry.js";

import {
    rpcRequest
} from "./rpc-manager.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    typeof APP_CONFIG?.dependencies?.ethers?.source !== "string" ||
    !APP_CONFIG.dependencies.ethers.source.trim()
) {
    throw new Error(
        "Ethers dependency is missing from central configuration."
    );
}

const {
    Contract,
    formatUnits,
    isAddress
} = await import(
    APP_CONFIG.dependencies.ethers.source
);

// ============================================================
// INTERNAL STATE
// ============================================================

const decimalsCache = new WeakMap();

// ============================================================
// TOKEN CONFIGURATION
// ============================================================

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

    if (
        typeof token.address !== "string" ||
        !isAddress(token.address)
    ) {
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

// ============================================================
// NATIVE TOKEN VALIDATION
// ============================================================

function validateNativeToken() {
    if (
        !NATIVE_TOKEN ||
        typeof NATIVE_TOKEN.name !== "string" ||
        !NATIVE_TOKEN.name.trim() ||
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

    return NATIVE_TOKEN;
}

// ============================================================
// SUPPORTED ASSETS
// ============================================================

export function getSupportedAssetNames() {
    const nativeToken = validateNativeToken();
    const tokenNames = Object.keys(CONTRACTS);

    if (
        tokenNames.some(
            name => name.toUpperCase() === nativeToken.symbol.toUpperCase()
        )
    ) {
        throw new Error(
            "Native asset identifier conflicts with an ERC20 token."
        );
    }

    for (const tokenName of tokenNames) {
        getErc20TokenConfig(tokenName);
    }

    return [
        ...tokenNames,
        nativeToken.symbol
    ];
}

// ============================================================
// ADDRESS VALIDATION
// ============================================================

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
// PROVIDER VALIDATION
// ============================================================

function validateProvider(provider) {
    if (
        !provider ||
        typeof provider !== "object"
    ) {
        throw new Error(
            "RPC provider is not available."
        );
    }

    return provider;
}

// ============================================================
// CONTRACT CREATION
// ============================================================

export function getTokenContract(tokenName, provider) {
    const token = getErc20TokenConfig(tokenName);
    const validProvider = validateProvider(provider);

    if (
        !Array.isArray(ABIS?.ERC20) ||
        ABIS.ERC20.length === 0
    ) {
        throw new Error(
            "ERC20 ABI is unavailable."
        );
    }

    return new Contract(
        token.address,
        ABIS.ERC20,
        validProvider
    );
}

// ============================================================
// ON-CHAIN DECIMAL VALIDATION
// ============================================================

async function validateOnChainDecimals(
    contract,
    tokenName,
    provider
) {
    if (
        !contract ||
        typeof contract.decimals !== "function"
    ) {
        throw new Error(
            `Decimals method is unavailable for ${tokenName}.`
        );
    }

    const token = getErc20TokenConfig(tokenName);
    const validProvider = validateProvider(provider);

    let providerCache = decimalsCache.get(validProvider);

    if (!providerCache) {
        providerCache = new Map();
        decimalsCache.set(validProvider, providerCache);
    }

    const cacheKey = token.address.toLowerCase();

    if (providerCache.has(cacheKey)) {
        return providerCache.get(cacheKey);
    }

    const validationPromise = (async () => {
        const onChainValue = await contract.decimals();
        const onChainDecimals = Number(onChainValue);

        if (
            !Number.isInteger(onChainDecimals) ||
            onChainDecimals < 0 ||
            onChainDecimals > 255
        ) {
            throw new Error(
                `Invalid on-chain decimals for ${tokenName}.`
            );
        }

        if (onChainDecimals !== token.decimals) {
            throw new Error(
                `Decimal mismatch for ${tokenName}. Configured: ${token.decimals}, on-chain: ${onChainDecimals}.`
            );
        }

        return onChainDecimals;
    })();

    providerCache.set(
        cacheKey,
        validationPromise
    );

    try {
        return await validationPromise;
    } catch (error) {
        providerCache.delete(cacheKey);
        throw error;
    }
}

// ============================================================
// TOKEN METADATA
// ============================================================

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
    const nativeToken = validateNativeToken();

    if (normalizedName === nativeToken.symbol) {
        return {
            name: nativeToken.name,
            symbol: nativeToken.symbol,
            decimals: nativeToken.decimals,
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

        const [
            name,
            symbol,
            decimals
        ] = await Promise.all([
            contract.name(),
            contract.symbol(),
            validateOnChainDecimals(
                contract,
                normalizedName,
                provider
            )
        ]);

        if (
            typeof name !== "string" ||
            !name.trim()
        ) {
            throw new Error(
                `Invalid on-chain name for ${normalizedName}.`
            );
        }

        if (
            typeof symbol !== "string" ||
            !symbol.trim()
        ) {
            throw new Error(
                `Invalid on-chain symbol for ${normalizedName}.`
            );
        }

        return {
            name,
            symbol,
            decimals,
            address: token.address,
            type: "ERC20"
        };
    });
}

// ============================================================
// NATIVE ASSET BALANCE
// ============================================================

export async function getNativeBalance(address) {
    const walletAddress = validateAddress(address);
    const nativeToken = validateNativeToken();

    return rpcRequest(async provider => {
        const balance = await provider.getBalance(
            walletAddress
        );

        return {
            raw: balance,
            formatted: formatUnits(
                balance,
                nativeToken.decimals
            ),
            symbol: nativeToken.symbol
        };
    });
}

// ============================================================
// ERC20 TOKEN BALANCE
// ============================================================

export async function getTokenBalance(tokenName, address) {
    const walletAddress = validateAddress(address);
    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            tokenName,
            provider
        );

        await validateOnChainDecimals(
            contract,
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
// ALL REGISTERED ASSET BALANCES
// ============================================================

export async function getAllBalances(address) {
    const walletAddress = validateAddress(address);
    const nativeToken = validateNativeToken();
    const assetNames = getSupportedAssetNames();

    const tasks = assetNames.map(assetName => {
        if (assetName === nativeToken.symbol) {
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
                error:
                    result.reason?.message ||
                    "Failed to retrieve balance."
            };
        }
    });

    return output;
}

// ============================================================
// TOKEN TOTAL SUPPLY
// ============================================================

export async function getTotalSupply(tokenName) {
    const token = getErc20TokenConfig(tokenName);

    return rpcRequest(async provider => {
        const contract = getTokenContract(
            tokenName,
            provider
        );

        await validateOnChainDecimals(
            contract,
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
// ERC20 SPENDING ALLOWANCE
// ============================================================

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

        await validateOnChainDecimals(
            contract,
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
// TOKEN CONFIGURATION EXPORTS
// ============================================================

export {
    CONTRACTS,
    NATIVE_TOKEN
};
