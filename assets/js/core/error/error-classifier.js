
import { ERROR_TYPES } from "./error-constants.js";

export function getNestedValue(source, paths) {
    if (!source || typeof source !== "object") {
        return null;
    }

    for (const path of paths) {
        try {
            const value = path.split(".").reduce(
                (current, key) => current?.[key],
                source
            );

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {
                return value;
            }
        } catch {
            continue;
        }
    }

    return null;
}

export function safeString(value, maxLength = 1000) {
    if (value === null || value === undefined) {
        return "";
    }

    let result;

    try {
        result = String(value);
    } catch {
        result = "Unprintable error value.";
    }

    return result.slice(0, maxLength);
}

export function getErrorMessage(error) {
    if (!error || typeof error !== "object") {
        return typeof error === "string"
            ? error.toLowerCase()
            : "";
    }

    const paths = [
        "message",
        "shortMessage",
        "reason",
        "info.error.message",
        "info.payload.method",
        "error.message",
        "error.reason",
        "data.message",
        "data.reason",
        "cause.message",
        "cause.reason"
    ];

    const messages = paths
        .map(path => getNestedValue(error, [path]))
        .filter(value => typeof value === "string")
        .map(value => value.trim())
        .filter(Boolean);

    return messages.join(" ").toLowerCase();
}

export function getErrorCode(error) {
    return getNestedValue(error, [
        "code",
        "info.error.code",
        "error.code",
        "data.code",
        "cause.code"
    ]);
}

export function getOriginalMessage(error) {
    if (typeof error === "string") {
        return error;
    }

    const message = getNestedValue(error, [
        "shortMessage",
        "message",
        "reason",
        "info.error.message",
        "error.message",
        "data.message",
        "cause.message"
    ]);

    return message !== null
        ? String(message)
        : "Unknown error";
}

export function matchesCode(code, expectedCodes) {
    if (code === null || code === undefined) {
        return false;
    }

    return expectedCodes.includes(
        String(code).toUpperCase()
    );
}

export function classifyError(error) {
    if (!error) {
        return ERROR_TYPES.UNKNOWN;
    }

    if (typeof error !== "object") {
        error = {
            message: String(error)
        };
    }

    const message = getErrorMessage(error);
    const code = getErrorCode(error);

    if (
        error.errorType &&
        Object.values(ERROR_TYPES).includes(error.errorType)
    ) {
        return error.errorType;
    }

    if (
        matchesCode(code, [
            "4001",
            "ACTION_REJECTED",
            "USER_REJECTED"
        ]) ||
        message.includes("user rejected") ||
        message.includes("user denied") ||
        message.includes("user cancelled") ||
        message.includes("user canceled") ||
        message.includes("action rejected")
    ) {
        return ERROR_TYPES.USER_REJECTED;
    }

    if (
        matchesCode(code, ["INSUFFICIENT_FUNDS"]) ||
        message.includes("insufficient funds") ||
        message.includes("insufficient balance") ||
        message.includes("not enough funds")
    ) {
        return ERROR_TYPES.INSUFFICIENT_FUNDS;
    }

    if (
        message.includes("wrong network") ||
        message.includes("unsupported network") ||
        message.includes("chain mismatch") ||
        message.includes("chain id mismatch") ||
        message.includes("incorrect chain") ||
        message.includes("network changed") ||
        message.includes("unknown chain")
    ) {
        return ERROR_TYPES.NETWORK;
    }

    if (
        message.includes("rpc error") ||
        message.includes("timeout") ||
        message.includes("timed out") ||
        message.includes("failed to fetch") ||
        message.includes("could not detect network") ||
        message.includes("connection refused") ||
        message.includes("connection reset") ||
        message.includes("server response") ||
        message.includes("missing response")
    ) {
        return ERROR_TYPES.RPC;
    }

    if (
        matchesCode(code, [
            "ACTION_REQUIRED",
            "UNAUTHORIZED",
            "UNSUPPORTED_OPERATION",
            "4900",
            "4901"
        ]) ||
        message.includes("wallet not connected") ||
        message.includes("wallet is not connected") ||
        message.includes("wallet connection") ||
        message.includes("wallet disconnected") ||
        message.includes("provider not found") ||
        message.includes("provider is unavailable") ||
        message.includes("no provider") ||
        message.includes("not connected") ||
        message.includes("account not found") ||
        message.includes("no accounts") ||
        message.includes("disconnected")
    ) {
        return ERROR_TYPES.WALLET;
    }

    if (
        message.includes("execution reverted") ||
        message.includes("call exception") ||
        message.includes("revert") ||
        message.includes("contract call") ||
        message.includes("missing revert data") ||
        message.includes("bad data")
    ) {
        return ERROR_TYPES.CONTRACT;
    }

    if (
        message.includes("transaction") ||
        message.includes("gas") ||
        message.includes("nonce") ||
        message.includes("replacement fee") ||
        message.includes("underpriced") ||
        message.includes("already known") ||
        message.includes("receipt status")
    ) {
        return ERROR_TYPES.TRANSACTION;
    }

    return ERROR_TYPES.UNKNOWN;
}
