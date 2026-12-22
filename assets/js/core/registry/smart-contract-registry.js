
import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

import {
    isPlainObject,
    isValidAddress,
    addressesEqual,
    normalizeAddress,
    validateOptionalAddress,
    validateRequiredAddress,
    deepFreeze
} from "./validators.js";

import { NETWORK } from "./network-registry.js";
import { CONTRACTS } from "./token-registry.js";

await configReady;

const APP_CONFIG = getConfig();

if (
    !isPlainObject(APP_CONFIG?.contracts) ||
    !isPlainObject(APP_CONFIG?.staking)
) {
    throw new Error(
        "Smart contract configuration is unavailable."
    );
}

const CONTRACT_CONFIG = APP_CONFIG.contracts;

const smartContractDefinitions = {
    JJS_TOKEN: {
        type: "ERC20",
        address: CONTRACT_CONFIG.JJS_TOKEN
    },
    JJS_STAKING: {
        type: "STAKING",
        address: CONTRACT_CONFIG.JJS_STAKING
    },
    JJS_LOCKER: {
        type: "LIQUIDITY_LOCKER",
        address: CONTRACT_CONFIG.JJS_LOCKER
    },
    JJS_LIQUIDITY: {
        type: "LIQUIDITY",
        address: CONTRACT_CONFIG.JJS_LIQUIDITY
    }
};

for (const [name, contract] of Object.entries(
    smartContractDefinitions
)) {
    validateOptionalAddress(
        contract.address,
        `contracts.${name}`
    );
}

validateRequiredAddress(
    CONTRACT_CONFIG.JJS_TOKEN,
    "contracts.JJS_TOKEN"
);

if (
    !addressesEqual(
        CONTRACT_CONFIG.JJS_TOKEN,
        CONTRACTS.JJS?.address
    )
) {
    throw new Error(
        "JJS token address does not match the token registry."
    );
}

if (
    !addressesEqual(
        CONTRACT_CONFIG.JJS_STAKING,
        APP_CONFIG.staking.contractAddress
    )
) {
    throw new Error(
        "Staking contract address does not match the staking configuration."
    );
}

export const SMART_CONTRACTS = deepFreeze({
    JJS_TOKEN: {
        address: CONTRACT_CONFIG.JJS_TOKEN,
        type: "ERC20",
        network: NETWORK.NAME
    },
    JJS_STAKING: {
        address: CONTRACT_CONFIG.JJS_STAKING,
        type: "STAKING",
        network: NETWORK.NAME
    },
    JJS_LOCKER: {
        address: CONTRACT_CONFIG.JJS_LOCKER,
        type: "LIQUIDITY_LOCKER",
        network: NETWORK.NAME
    },
    JJS_LIQUIDITY: {
        address: CONTRACT_CONFIG.JJS_LIQUIDITY,
        type: "LIQUIDITY",
        network: NETWORK.NAME
    }
});

export function getSmartContract(name) {
    if (
        typeof name !== "string" ||
        !Object.prototype.hasOwnProperty.call(
            SMART_CONTRACTS,
            name
        )
    ) {
        throw new Error(
            `Smart contract ${name} is not registered.`
        );
    }

    return SMART_CONTRACTS[name];
}

export function getRegisteredContractAddress(name) {
    if (
        typeof name !== "string" ||
        !name.trim()
    ) {
        throw new Error(
            "A valid contract name is required."
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            CONTRACTS,
            name
        )
    ) {
        return normalizeAddress(
            CONTRACTS[name].address
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            SMART_CONTRACTS,
            name
        )
    ) {
        const address = SMART_CONTRACTS[name].address;

        if (!isValidAddress(address)) {
            throw new Error(
                `Contract address is not configured: ${name}.`
            );
        }

        return normalizeAddress(address);
    }

    throw new Error(
        `Contract ${name} is not registered.`
    );
}

export function isRegisteredContract(address) {
    if (!isValidAddress(address)) {
        return false;
    }

    const normalized = address.toLowerCase();

    const tokenMatch = Object.values(CONTRACTS).some(
        contract =>
            contract.address.toLowerCase() === normalized
    );

    if (tokenMatch) {
        return true;
    }

    return Object.values(SMART_CONTRACTS).some(
        contract =>
            isValidAddress(contract.address) &&
            contract.address.toLowerCase() === normalized
    );
}

export default deepFreeze({
    SMART_CONTRACTS,
    getSmartContract,
    getRegisteredContractAddress,
    isRegisteredContract
});
