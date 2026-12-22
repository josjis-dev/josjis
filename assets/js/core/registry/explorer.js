
import {
    isValidAddress,
    normalizeAddress
} from "./validators.js";

import { NETWORK } from "./network-registry.js";

import {
    getContract
} from "./token-registry.js";

import {
    getRegisteredContractAddress
} from "./smart-contract-registry.js";

export function getExplorerAddress(name) {
    const address = getRegisteredContractAddress(name);

    return `${NETWORK.EXPLORER_ADDRESS}${address}`;
}

export function getExplorerTransaction(hash) {
    if (
        typeof hash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(hash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    return `${NETWORK.EXPLORER_TRANSACTION}${hash}`;
}

export function getExplorerToken(name) {
    const contract = getContract(name);

    return (
        NETWORK.EXPLORER_TOKEN +
        normalizeAddress(contract.address)
    );
}

export function getExplorerAddressByAddress(address) {
    if (!isValidAddress(address)) {
        throw new Error(
            "Invalid blockchain address."
        );
    }

    return (
        NETWORK.EXPLORER_ADDRESS +
        normalizeAddress(address)
    );
}

export default {
    getExplorerAddress,
    getExplorerTransaction,
    getExplorerToken,
    getExplorerAddressByAddress
};
