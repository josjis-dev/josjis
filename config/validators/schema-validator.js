File: "config/validators/schema-validator.js"

/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: SCHEMA VALIDATOR
 * FILE: config/validators/schema-validator.js
 * ============================================================
 *
 * PURPOSE:
 * Validates JSON Schema definitions, references, and values.
 *
 * ============================================================
 */

import {
    isValidUrl,
    isNonNegativeInteger,
    isValidDate,
    isPlainObject
} from "../config-utils.js";

const SUPPORTED_SCHEMA_KEYWORDS = new Set([
    "$schema",
    "$id",
    "$defs",
    "title",
    "description",
    "$ref",
    "anyOf",
    "type",
    "const",
    "enum",
    "minLength",
    "maxLength",
    "pattern",
    "format",
    "minimum",
    "maximum",
    "minItems",
    "maxItems",
    "uniqueItems",
    "items",
    "required",
    "properties",
    "additionalProperties"
]);

const SUPPORTED_SCHEMA_TYPES = new Set([
    "object",
    "array",
    "string",
    "integer",
    "number",
    "boolean",
    "null"
]);

const SUPPORTED_SCHEMA_FORMATS = new Set([
    "uri",
    "date"
]);

function schemaError(path, message) {
    throw new Error(
        `Configuration schema error at "${path}": ${message}`
    );
}

function resolveSchemaReference(rootSchema, reference) {
    if (
        typeof reference !== "string" ||
        !reference.startsWith("#/")
    ) {
        throw new Error("Unsupported schema reference.");
    }

    const parts = reference
        .slice(2)
        .split("/")
        .map((part) =>
            part.replace(/~1/g, "/").replace(/~0/g, "~")
        );

    return parts.reduce((current, key) => {
        if (
            current === null ||
            typeof current !== "object" ||
            !Object.prototype.hasOwnProperty.call(current, key)
        ) {
            throw new Error(
                `Unresolved schema reference: ${reference}.`
            );
        }

        return current[key];
    }, rootSchema);
}

function matchesType(value, type) {
    switch (type) {
        case "object":
            return isPlainObject(value);

        case "array":
            return Array.isArray(value);

        case "string":
            return typeof value === "string";

        case "integer":
            return Number.isSafeInteger(value);

        case "number":
            return (
                typeof value === "number" &&
                Number.isFinite(value)
            );

        case "boolean":
            return typeof value === "boolean";

        case "null":
            return value === null;

        default:
            return false;
    }
}

function matchesFormat(value, format) {
    if (typeof value !== "string") {
        return false;
    }

    switch (format) {
        case "uri":
            return isValidUrl(value, [
                "https:",
                "http:"
            ]);

        case "date":
            return isValidDate(value);

        default:
            return false;
    }
}

function valuesEqual(valueA, valueB) {
    if (Object.is(valueA, valueB)) {
        return true;
    }

    if (
        valueA === null ||
        valueB === null ||
        typeof valueA !== "object" ||
        typeof valueB !== "object"
    ) {
        return false;
    }

    if (Array.isArray(valueA) !== Array.isArray(valueB)) {
        return false;
    }

    if (Array.isArray(valueA)) {
        return (
            valueA.length === valueB.length &&
            valueA.every((item, index) =>
                valuesEqual(item, valueB[index])
            )
        );
    }

    if (
        !isPlainObject(valueA) ||
        !isPlainObject(valueB)
    ) {
        return false;
    }

    const keysA = Object.keys(valueA);
    const keysB = Object.keys(valueB);

    if (keysA.length !== keysB.length) {
        return false;
    }

    return keysA.every(
        (key) =>
            Object.prototype.hasOwnProperty.call(valueB, key) &&
            valuesEqual(valueA[key], valueB[key])
    );
}

function validateSchemaDefinition(
    schema,
    path = "$schema"
) {
    if (!isPlainObject(schema)) {
        schemaError(path, "Invalid schema definition.");
    }

    for (const key of Object.keys(schema)) {
        if (!SUPPORTED_SCHEMA_KEYWORDS.has(key)) {
            schemaError(
                path,
                `Unsupported schema keyword: ${key}.`
            );
        }
    }

    for (const key of [
        "$schema",
        "$id",
        "title",
        "description"
    ]) {
        if (
            schema[key] !== undefined &&
            typeof schema[key] !== "string"
        ) {
            schemaError(
                path,
                `Invalid ${key} metadata.`
            );
        }
    }

    if (schema.$defs !== undefined) {
        if (!isPlainObject(schema.$defs)) {
            schemaError(
                path,
                "Invalid $defs definition."
            );
        }

        for (const [key, definition] of Object.entries(schema.$defs)) {
            if (!key.trim()) {
                schemaError(
                    path,
                    "Schema definition keys cannot be empty."
                );
            }

            validateSchemaDefinition(
                definition,
                `${path}.$defs.${key}`
            );
        }
    }

    if (schema.type !== undefined) {
        const types = Array.isArray(schema.type)
            ? schema.type
            : [schema.type];

        if (
            types.length === 0 ||
            !types.every((type) =>
                typeof type === "string" &&
                SUPPORTED_SCHEMA_TYPES.has(type)
            ) ||
            new Set(types).size !== types.length
        ) {
            schemaError(
                path,
                "Invalid schema type definition."
            );
        }
    }

    if (schema.anyOf !== undefined) {
        if (
            !Array.isArray(schema.anyOf) ||
            schema.anyOf.length === 0
        ) {
            schemaError(
                path,
                "Invalid anyOf definition."
            );
        }

        schema.anyOf.forEach((item, index) => {
            validateSchemaDefinition(
                item,
                `${path}.anyOf[${index}]`
            );
        });
    }

    if (schema.items !== undefined) {
        validateSchemaDefinition(
            schema.items,
            `${path}.items`
        );
    }

    if (schema.properties !== undefined) {
        if (!isPlainObject(schema.properties)) {
            schemaError(
                path,
                "Invalid properties definition."
            );
        }

        for (const [key, value] of Object.entries(schema.properties)) {
            if (!key.trim()) {
                schemaError(
                    path,
                    "Property names cannot be empty."
                );
            }

            validateSchemaDefinition(
                value,
                `${path}.properties.${key}`
            );
        }
    }

    if (schema.required !== undefined) {
        if (
            !Array.isArray(schema.required) ||
            !schema.required.every(
                (item) =>
                    typeof item === "string" &&
                    item.length > 0
            ) ||
            new Set(schema.required).size !== schema.required.length
        ) {
            schemaError(
                path,
                "Invalid required properties definition."
            );
        }

        if (schema.properties !== undefined) {
            for (const key of schema.required) {
                if (
                    !Object.prototype.hasOwnProperty.call(
                        schema.properties,
                        key
                    )
                ) {
                    schemaError(
                        path,
                        `Required property "${key}" is missing from properties.`
                    );
                }
            }
        }
    }

    if (
        schema.additionalProperties !== undefined &&
        typeof schema.additionalProperties !== "boolean"
    ) {
        schemaError(
            path,
            "Unsupported additionalProperties definition."
        );
    }

    for (const key of [
        "minLength",
        "maxLength",
        "minItems",
        "maxItems"
    ]) {
        if (
            schema[key] !== undefined &&
            !isNonNegativeInteger(schema[key])
        ) {
            schemaError(
                path,
                `Invalid ${key} constraint.`
            );
        }
    }

    for (const key of ["minimum", "maximum"]) {
        if (
            schema[key] !== undefined &&
            (
                typeof schema[key] !== "number" ||
                !Number.isFinite(schema[key])
            )
        ) {
            schemaError(
                path,
                `Invalid ${key} constraint.`
            );
        }
    }

    const constraintPairs = [
        ["minLength", "maxLength"],
        ["minItems", "maxItems"],
        ["minimum", "maximum"]
    ];

    for (const [minimumKey, maximumKey] of constraintPairs) {
        if (
            schema[minimumKey] !== undefined &&
            schema[maximumKey] !== undefined &&
            schema[minimumKey] > schema[maximumKey]
        ) {
            schemaError(
                path,
                `${minimumKey} cannot exceed ${maximumKey}.`
            );
        }
    }

    if (schema.pattern !== undefined) {
        if (typeof schema.pattern !== "string") {
            schemaError(
                path,
                "Invalid pattern definition."
            );
        }

        try {
            new RegExp(schema.pattern);
        } catch {
            schemaError(
                path,
                "Invalid regular expression in pattern."
            );
        }
    }

    if (
        schema.format !== undefined &&
        !SUPPORTED_SCHEMA_FORMATS.has(schema.format)
    ) {
        schemaError(
            path,
            `Unsupported schema format: ${schema.format}.`
        );
    }

    if (
        schema.uniqueItems !== undefined &&
        typeof schema.uniqueItems !== "boolean"
    ) {
        schemaError(
            path,
            "Invalid uniqueItems definition."
        );
    }

    if (
        schema.enum !== undefined &&
        (
            !Array.isArray(schema.enum) ||
            schema.enum.length === 0
        )
    ) {
        schemaError(
            path,
            "Invalid enum definition."
        );
    }

    if (schema.enum !== undefined) {
        for (let index = 0; index < schema.enum.length; index++) {
            for (
                let comparisonIndex = index + 1;
                comparisonIndex < schema.enum.length;
                comparisonIndex++
            ) {
                if (
                    valuesEqual(
                        schema.enum[index],
                        schema.enum[comparisonIndex]
                    )
                ) {
                    schemaError(
                        path,
                        "Enum values cannot contain duplicates."
                    );
                }
            }
        }
    }

    if (
        Object.prototype.hasOwnProperty.call(schema, "const") &&
        schema.enum !== undefined &&
        !schema.enum.some((item) =>
            valuesEqual(item, schema.const)
        )
    ) {
        schemaError(
            path,
            "The const value must be included in enum."
        );
    }

    if (
        schema.$ref !== undefined &&
        (
            typeof schema.$ref !== "string" ||
            !schema.$ref.startsWith("#/")
        )
    ) {
        schemaError(
            path,
            "Unsupported schema reference."
        );
    }
}

function validateSchemaReferences(
    schema,
    rootSchema,
    path = "$schema",
    visitedReferences = new Set()
) {
    if (!isPlainObject(schema)) {
        schemaError(
            path,
            "Invalid schema definition."
        );
    }

    if (schema.$ref !== undefined) {
        let referencedSchema;

        try {
            referencedSchema = resolveSchemaReference(
                rootSchema,
                schema.$ref
            );
        } catch (error) {
            schemaError(
                path,
                error instanceof Error
                    ? error.message
                    : "Unable to resolve schema reference."
            );
        }

        if (!isPlainObject(referencedSchema)) {
            schemaError(
                path,
                `Referenced schema is invalid: ${schema.$ref}.`
            );
        }

        if (!visitedReferences.has(schema.$ref)) {
            visitedReferences.add(schema.$ref);

            validateSchemaReferences(
                referencedSchema,
                rootSchema,
                `${path}.$ref`,
                visitedReferences
            );
        }
    }

    if (schema.$defs !== undefined) {
        for (const [key, definition] of Object.entries(schema.$defs)) {
            validateSchemaReferences(
                definition,
                rootSchema,
                `${path}.$defs.${key}`,
                visitedReferences
            );
        }
    }

    if (schema.properties !== undefined) {
        for (const [key, propertySchema] of Object.entries(schema.properties)) {
            validateSchemaReferences(
                propertySchema,
                rootSchema,
                `${path}.properties.${key}`,
                visitedReferences
            );
        }
    }

    if (schema.items !== undefined) {
        validateSchemaReferences(
            schema.items,
            rootSchema,
            `${path}.items`,
            visitedReferences
        );
    }

    if (schema.anyOf !== undefined) {
        schema.anyOf.forEach((item, index) => {
            validateSchemaReferences(
                item,
                rootSchema,
                `${path}.anyOf[${index}]`,
                visitedReferences
            );
        });
    }
}

function validateSchemaValue(
    value,
    schema,
    rootSchema,
    path = "$",
    referenceStack = new Set()
) {
    if (!isPlainObject(schema)) {
        schemaError(
            path,
            "Invalid schema definition."
        );
    }

    if (schema.$ref !== undefined) {
        const reference = schema.$ref;

        if (referenceStack.has(reference)) {
            schemaError(
                path,
                `Circular schema reference detected: ${reference}.`
            );
        }

        const referencedSchema = resolveSchemaReference(
            rootSchema,
            reference
        );

        const nextStack = new Set(referenceStack);
        nextStack.add(reference);

        validateSchemaValue(
            value,
            referencedSchema,
            rootSchema,
            path,
            nextStack
        );
    }

    if (schema.anyOf !== undefined) {
        let matched = false;

        for (const alternative of schema.anyOf) {
            try {
                validateSchemaValue(
                    value,
                    alternative,
                    rootSchema,
                    path,
                    new Set(referenceStack)
                );

                matched = true;
                break;
            } catch {
                continue;
            }
        }

        if (!matched) {
            schemaError(
                path,
                "Value does not match any allowed schema."
            );
        }
    }

    if (schema.type !== undefined) {
        const types = Array.isArray(schema.type)
            ? schema.type
            : [schema.type];

        if (!types.some((type) => matchesType(value, type))) {
            schemaError(
                path,
                `Expected type: ${types.join(" or ")}.`
            );
        }
    }

    if (
        Object.prototype.hasOwnProperty.call(schema, "const") &&
        !valuesEqual(value, schema.const)
    ) {
        schemaError(
            path,
            "Value does not match the required constant."
        );
    }

    if (
        schema.enum !== undefined &&
        !schema.enum.some((item) =>
            valuesEqual(value, item)
        )
    ) {
        schemaError(
            path,
            "Value is not included in the allowed values."
        );
    }

    if (typeof value === "string") {
        if (
            schema.minLength !== undefined &&
            value.length < schema.minLength
        ) {
            schemaError(
                path,
                "String is shorter than the minimum length."
            );
        }

        if (
            schema.maxLength !== undefined &&
            value.length > schema.maxLength
        ) {
            schemaError(
                path,
                "String exceeds the maximum length."
            );
        }

        if (schema.pattern !== undefined) {
            const pattern = new RegExp(schema.pattern);

            if (!pattern.test(value)) {
                schemaError(
                    path,
                    "String does not match the required pattern."
                );
            }
        }

        if (
            schema.format !== undefined &&
            !matchesFormat(value, schema.format)
        ) {
            schemaError(
                path,
                `Invalid ${schema.format} value.`
            );
        }
    }

    if (
        typeof value === "number" &&
        Number.isFinite(value)
    ) {
        if (
            schema.minimum !== undefined &&
            value < schema.minimum
        ) {
            schemaError(
                path,
                "Number is below the minimum value."
            );
        }

        if (
            schema.maximum !== undefined &&
            value > schema.maximum
        ) {
            schemaError(
                path,
                "Number exceeds the maximum value."
            );
        }
    }

    if (Array.isArray(value)) {
        if (
            schema.minItems !== undefined &&
            value.length < schema.minItems
        ) {
            schemaError(
                path,
                "Array contains too few items."
            );
        }

        if (
            schema.maxItems !== undefined &&
            value.length > schema.maxItems
        ) {
            schemaError(
                path,
                "Array contains too many items."
            );
        }

        if (schema.uniqueItems === true) {
            for (let index = 0; index < value.length; index++) {
                for (
                    let comparisonIndex = index + 1;
                    comparisonIndex < value.length;
                    comparisonIndex++
                ) {
                    if (
                        valuesEqual(
                            value[index],
                            value[comparisonIndex]
                        )
                    ) {
                        schemaError(
                            path,
                            "Array contains duplicate items."
                        );
                    }
                }
            }
        }

        if (schema.items !== undefined) {
            value.forEach((item, index) => {
                validateSchemaValue(
                    item,
                    schema.items,
                    rootSchema,
                    `${path}[${index}]`,
                    new Set(referenceStack)
                );
            });
        }
    }

    if (isPlainObject(value)) {
        if (schema.required !== undefined) {
            for (const key of schema.required) {
                if (!Object.prototype.hasOwnProperty.call(value, key)) {
                    schemaError(
                        `${path}.${key}`,
                        "Required property is missing."
                    );
                }
            }
        }

        if (schema.properties !== undefined) {
            for (const [key, propertySchema] of Object.entries(schema.properties)) {
                if (Object.prototype.hasOwnProperty.call(value, key)) {
                    validateSchemaValue(
                        value[key],
                        propertySchema,
                        rootSchema,
                        `${path}.${key}`,
                        new Set(referenceStack)
                    );
                }
            }
        }

        if (schema.additionalProperties === false) {
            const allowedProperties = new Set(
                Object.keys(schema.properties || {})
            );

            for (const key of Object.keys(value)) {
                if (!allowedProperties.has(key)) {
                    schemaError(
                        `${path}.${key}`,
                        "Additional property is not allowed."
                    );
                }
            }
        }
    }
}

/**
 * Validate configuration against the supplied schema.
 *
 * @param {Object} config
 * @param {Object} schema
 * @returns {boolean}
 */
export function validateSchema(config, schema) {
    if (!isPlainObject(config)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (!isPlainObject(schema)) {
        throw new Error(
            "Invalid configuration schema."
        );
    }

    validateSchemaDefinition(schema);

    validateSchemaReferences(
        schema,
        schema
    );

    validateSchemaValue(
        config,
        schema,
        schema
    );

    return true;
}
