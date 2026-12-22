
export function isPlainObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

export function hasOwn(object, key) {
    return (
        isPlainObject(object) &&
        Object.prototype.hasOwnProperty.call(object, key)
    );
}

export function isValidAddress(address, allowZero = false) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        return false;
    }

    return allowZero || !/^0x0{40}$/i.test(address);
}

export function normalizeAddress(address) {
    if (!isValidAddress(address)) {
        throw new Error("Invalid blockchain address.");
    }

    return address.toLowerCase();
}

export function addressesEqual(first, second) {
    return (
        isValidAddress(first) &&
        isValidAddress(second) &&
        first.toLowerCase() === second.toLowerCase()
    );
}

export function isPositiveInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value > 0
    );
}

export function isNonNegativeInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

export function isValidUrl(value) {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

export function validateRequiredAddress(address, name) {
    if (!isValidAddress(address)) {
        throw new Error(
            `Invalid or missing contract address: ${name}.`
        );
    }
}

export function validateOptionalAddress(address, name) {
    if (
        address !== null &&
        !isValidAddress(address)
    ) {
        throw new Error(
            `Invalid optional contract address: ${name}.`
        );
    }
}

export function validateUrl(value, name) {
    if (!isValidUrl(value)) {
        throw new Error(
            `Invalid HTTPS URL: ${name}.`
        );
    }
}

export function validateConfigSections(config, sections) {
    if (!isPlainObject(config)) {
        throw new Error(
            "Application configuration is unavailable."
        );
    }

    for (const section of sections) {
        if (!isPlainObject(config[section])) {
            throw new Error(
                `Missing configuration section: ${section}.`
            );
        }
    }

    return true;
}

export function deepFreeze(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Object.isFrozen(value)
    ) {
        return value;
    }

    Object.freeze(value);

    for (const item of Object.values(value)) {
        deepFreeze(item);
    }

    return value;
}
