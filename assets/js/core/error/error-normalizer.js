
import {
    ERROR_MESSAGES,
    ERROR_TYPES
} from "./error-constants.js";

import {
    classifyError,
    getErrorCode,
    getOriginalMessage
} from "./error-classifier.js";

export function normalizeError(error) {
    const type = classifyError(error);

    return {
        type,
        message: ERROR_MESSAGES[type] || ERROR_MESSAGES[ERROR_TYPES.UNKNOWN],
        originalMessage: getOriginalMessage(error),
        code: getErrorCode(error),
        timestamp: Date.now()
    };
}

export function getFriendlyMessage(error) {
    return normalizeError(error).message;
}
