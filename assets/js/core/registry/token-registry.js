
import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

import {
    isPlainObject,
    validateRequiredAddress,
    deepFreeze
} from "./validators.js";

await configReady;

const APP_CONFIG = getConfig();

if (!isPlainObject(APP_CONFIG?.tokens)) {
    throw new Error(
        "Token configuration is unavailable."
    );
}

const TOKEN_CONFIG = APP_CONFIG.tokens;

const tokenRegistry = {};
const nativeTokenRegistry = {};

for (const [tokenName, token] of Object.entries(TOKEN_CONFIG)) {
    if (!isPlainObject(token)) {
        throw new Error(
            `Invalid token configuration: ${tokenName}.`
        );
    }

    if (token.standard === "NATIVE") {
        if (token.address !== null) {
            throw new Error(
                `Native token address must be null: ${tokenName}.`
            );
        }

        if (
            typeof token.name !== "string" ||
            !token.name.trim() ||
            typeof token.symbol !== "string" ||
            !token.symbol.trim() ||
            !Number.isInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(
                `Invalid native token metadata: ${tokenName}.`
            );
        }

        nativeTokenRegistry[tokenName] = {
            name: token.name,
            symbol: token.symbol,
            decimals: token.decimals,
            type: token.standard,
            address: null
        };

        continue;
    }

    if (token.standard !== "ERC20") {
        throw new Error(
            `Unsupported token standard: ${tokenName}.`
        );
    }

    validateRequiredAddress(
        token.address,
        `tokens.${tokenName}.address`
    );

    if (
        typeof token.name !== "string" ||
        !token.name.trim() ||
        typeof token.symbol !== "string" ||
        !token.symbol.trim() ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            `Invalid ERC20 metadata: ${tokenName}.`
        );
    }

    tokenRegistry[tokenName] = {
        name: token.name,
        symbol: token.symbol,
        address: token.address,
        decimals: token.decimals,
        type: token.standard,
        description: token.description
    };
}

if (Object.keys(tokenRegistry).length === 0) {
    throw new Error(
        "No valid ERC20 tokens are registered."
    );
}

if (Object.keys(nativeTokenRegistry).length !== 1) {
    throw new Error(
        "Exactly one native token must be registered."
    );
}

export const CONTRACTS = deepFreeze(tokenRegistry);

export const NATIVE_TOKENS = deepFreeze(
    nativeTokenRegistry
);

const nativeTokenName = Object.keys(NATIVE_TOKENS)[0];

export const NATIVE_TOKEN = deepFreeze({
    ...NATIVE_TOKENS[nativeTokenName],
    registryName: nativeTokenName
});

export function getContract(name) {
    if (
        typeof name !== "string" ||
        !Object.prototype.hasOwnProperty.call(CONTRACTS, name)
    ) {
        throw new Error(
            `Contract ${name} is not registered.`
        );
    }

    return CONTRACTS[name];
}

export function getContractAddress(name) {
    return getContract(name).address;
}

export function getTokenDecimals(name) {
    return getContract(name).decimals;
}

export function getTokenSymbol(name) {
    return getContract(name).symbol;
}

export function getTokenInfo(name) {
    return getContract(name);
}

export function getAllContracts() {
    return Object.entries(CONTRACTS).map(
        ([key, contract]) => ({
            id: key,
            ...contract
        })
    );
}

export function getNativeToken(name = nativeTokenName) {
    if (
        typeof name !== "string" ||
        !Object.prototype.hasOwnProperty.call(
            NATIVE_TOKENS,
            name
        )
    ) {
        throw new Error(
            `Native token ${name} is not registered.`
        );
    }

    return NATIVE_TOKENS[name];
}

export function getAllNativeTokens() {
    return Object.entries(NATIVE_TOKENS).map(
        ([key, token]) => ({
            id: key,
            ...token
        })
    );
}

export default deepFreeze({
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
});
