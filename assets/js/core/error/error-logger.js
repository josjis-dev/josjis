
import { ERROR_TYPES } from "./error-constants.js";

import {
    classifyError
} from "./error-classifier.js";

import {
    normalizeError
} from "./error-normalizer.js";

export function logError(error, context = "josjis") {
    const normalized = normalizeError(error);

    console.error(`[${context}]`, {
        type: normalized.type,
        message: normalized.message,
        originalMessage: normalized.originalMessage,
        code: normalized.code,
        timestamp: normalized.timestamp
    });

    return normalized;
}

export function handleError(error, context = "josjis") {
    return logError(error, context);
}

export function createAppError(
    message,
    type = ERROR_TYPES.UNKNOWN
) {
    const validType = Object.values(ERROR_TYPES).includes(type)
        ? type
        : ERROR_TYPES.UNKNOWN;

    const error = new Error(
        String(message || "Unknown application error.")
    );

    error.name = "JosJisAppError";
    error.errorType = validType;

    return error;
}

export function isUserRejected(error) {
    return classifyError(error) === ERROR_TYPES.USER_REJECTED;
}

export function isRPCError(error) {
    return classifyError(error) === ERROR_TYPES.RPC;
}

export function isTransactionError(error) {
    const type = classifyError(error);

    return (
        type === ERROR_TYPES.TRANSACTION ||
        type === ERROR_TYPES.INSUFFICIENT_FUNDS ||
        type === ERROR_TYPES.USER_REJECTED
    );
}
