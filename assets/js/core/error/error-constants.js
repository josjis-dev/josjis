
import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
const NETWORK_NAME = APP_CONFIG.network?.name;

if (
    typeof NETWORK_NAME !== "string" ||
    !NETWORK_NAME.trim()
) {
    throw new Error(
        "Network name is missing from central configuration."
    );
}

export const ERROR_TYPES = Object.freeze({
    RPC: "RPC_ERROR",
    WALLET: "WALLET_ERROR",
    NETWORK: "NETWORK_ERROR",
    CONTRACT: "CONTRACT_ERROR",
    TRANSACTION: "TRANSACTION_ERROR",
    USER_REJECTED: "USER_REJECTED",
    INSUFFICIENT_FUNDS: "INSUFFICIENT_FUNDS",
    UNKNOWN: "UNKNOWN_ERROR"
});

export const ERROR_MESSAGES = Object.freeze({
    [ERROR_TYPES.RPC]:
        "Blockchain connection failed. Please try again.",

    [ERROR_TYPES.WALLET]:
        "Wallet is not connected or cannot be accessed.",

    [ERROR_TYPES.NETWORK]:
        `Incorrect network. Please switch to ${NETWORK_NAME}.`,

    [ERROR_TYPES.CONTRACT]:
        "The smart contract rejected the request.",

    [ERROR_TYPES.TRANSACTION]:
        "The transaction could not be processed. Please try again.",

    [ERROR_TYPES.USER_REJECTED]:
        "The transaction was rejected by the user.",

    [ERROR_TYPES.INSUFFICIENT_FUNDS]:
        "Insufficient balance to cover the transaction and gas fees.",

    [ERROR_TYPES.UNKNOWN]:
        "An unknown error occurred."
});

export const ERROR_MONITOR_CONFIG = Object.freeze({
    MAX_HISTORY: 100,
    MAX_MESSAGE_LENGTH: 1000,
    MAX_STACK_LENGTH: 5000,
    MAX_SOURCE_LENGTH: 2000,
    MAX_NAME_LENGTH: 100
});
