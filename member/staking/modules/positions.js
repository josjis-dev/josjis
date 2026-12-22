
/**
 * Staking position retrieval, processing, caching, and summaries.
 *
 * Blockchain reads use josjis Core RPC Manager.
 * Contract settings and ABIs come from central configuration.
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

const { Contract } = await import(
    APP_CONFIG.dependencies.ethers.source
);

import {
    CONFIG,
    STAKING_ABI
} from "./config.js";

import {
    RPC
} from "../../../assets/js/core/index.js";

import {
    formatJJS,
    formatDate,
    formatCountdown,
    isValidAddress
} from "./helpers.js";

// ============================================================
// SCAN CONFIGURATION
// ============================================================

const EVENT_SCAN_CHUNK_SIZE = Math.max(
    1,
    Number(CONFIG.logChunkSize) || 10000
);

const DEFAULT_FROM_BLOCK = Number(
    CONFIG.deploymentBlock
);

const EVENT_SCAN_OVERLAP = Math.max(
    0,
    Number(CONFIG.eventScanOverlap) || 12
);

const EVENT_SCAN_CONCURRENCY = Math.max(
    1,
    Number(CONFIG.eventScanConcurrency) || 4
);

const POSITION_BATCH_SIZE = Math.max(
    1,
    Number(CONFIG.positionBatchSize) || 5
);

const CACHE_DURATION = Math.max(
    0,
    Number(CONFIG.cacheDuration) || 15000
);

const CACHE_STORAGE_KEY =
    "josjis_staking_positions";

const positionIdsCache = new Map();
const positionScanPromises = new Map();

// ============================================================
// ADDRESS VALIDATION
// ============================================================

function normalizeAddress(address) {
    if (
        typeof address !== "string" ||
        !isValidAddress(address)
    ) {
        throw new Error("Invalid wallet address.");
    }

    return address.toLowerCase();
}

// ============================================================
// CACHE HELPERS
// ============================================================

function createCacheKey(walletAddress, startBlock) {
    return [
        CONFIG.stakingAddress.toLowerCase(),
        normalizeAddress(walletAddress),
        startBlock
    ].join(":");
}

function isValidCacheEntry(cached) {
    if (
        !cached ||
        typeof cached !== "object" ||
        !Array.isArray(cached.ids) ||
        !Number.isSafeInteger(cached.latestBlock) ||
        cached.latestBlock < DEFAULT_FROM_BLOCK ||
        !Number.isFinite(cached.timestamp)
    ) {
        return false;
    }

    return cached.ids.every(id => {
        if (
            typeof id !== "string" ||
            !/^\d+$/.test(id)
        ) {
            return false;
        }

        try {
            return BigInt(id) >= 0n;
        } catch {
            return false;
        }
    });
}

function readPersistentCache(cacheKey) {
    try {
        if (typeof localStorage === "undefined") {
            return null;
        }

        const raw = localStorage.getItem(
            CACHE_STORAGE_KEY
        );

        if (!raw) return null;

        const storage = JSON.parse(raw);

        if (
            !storage ||
            typeof storage !== "object" ||
            Array.isArray(storage)
        ) {
            return null;
        }

        const cached = storage[cacheKey];

        if (!isValidCacheEntry(cached)) {
            return null;
        }

        return cached;

    } catch (error) {
        console.warn(
            "[Staking Positions] Cache read failed:",
            error
        );

        return null;
    }
}

function writePersistentCache(cacheKey, data) {
    try {
        if (typeof localStorage === "undefined") {
            return;
        }

        const raw = localStorage.getItem(
            CACHE_STORAGE_KEY
        );

        let storage = {};

        if (raw) {
            try {
                const parsed = JSON.parse(raw);

                if (
                    parsed &&
                    typeof parsed === "object" &&
                    !Array.isArray(parsed)
                ) {
                    storage = parsed;
                }
            } catch {
                storage = {};
            }
        }

        storage[cacheKey] = data;

        localStorage.setItem(
            CACHE_STORAGE_KEY,
            JSON.stringify(storage)
        );

    } catch (error) {
        console.warn(
            "[Staking Positions] Cache write failed:",
            error
        );
    }
}

// ============================================================
// BLOCK VALIDATION
// ============================================================

function validateStartingBlock(fromBlock) {
    const startBlock = Number(fromBlock);

    if (
        !Number.isSafeInteger(startBlock) ||
        startBlock < DEFAULT_FROM_BLOCK
    ) {
        throw new Error("Invalid starting block.");
    }

    return startBlock;
}

function validateBlockNumber(blockNumber) {
    const block = Number(blockNumber);

    if (
        !Number.isSafeInteger(block) ||
        block < 0
    ) {
        throw new Error("Invalid block number.");
    }

    return block;
}

// ============================================================
// POSITION ID VALIDATION
// ============================================================

function validatePositionId(positionId) {
    let id;

    try {
        id = BigInt(positionId);
    } catch {
        throw new Error("Invalid position ID.");
    }

    if (id < 0n) {
        throw new Error("Invalid position ID.");
    }

    return id;
}

// ============================================================
// CONTRACT INSTANCE
// ============================================================

function createReadContract(provider) {
    return new Contract(
        CONFIG.stakingAddress,
        STAKING_ABI,
        provider
    );
}

// ============================================================
// READ POSITION DETAILS
// ============================================================

export async function getPositionDetails(positionId) {
    const id = validatePositionId(positionId);

    const position = await RPC.rpcRequest(provider => {
        const stakingContract = createReadContract(
            provider
        );

        return stakingContract.positions(id);
    });

    return {
        id,
        user: position.user,
        amount: position.amount,
        reward: position.reward,
        unlockTime: position.unlockTime,
        principalWithdrawn: position.principalWithdrawn,
        rewardClaimed: position.rewardClaimed
    };
}

// ============================================================
// FORMAT POSITION
// ============================================================

export function formatPosition(position) {
    if (!position || typeof position !== "object") {
        throw new Error("Invalid position data.");
    }

    const amount = BigInt(position.amount);
    const reward = BigInt(position.reward);
    const unlockTime = BigInt(position.unlockTime);

    if (
        amount < 0n ||
        reward < 0n ||
        unlockTime < 0n
    ) {
        throw new Error("Invalid position values.");
    }

    const now = BigInt(
        Math.floor(Date.now() / 1000)
    );

    const unlocked = now >= unlockTime;

    const principalWithdrawn =
        Boolean(position.principalWithdrawn);

    const rewardClaimed =
        Boolean(position.rewardClaimed);

    return {
        id: position.id.toString(),
        user: position.user,

        amount,
        reward,

        amountFormatted: formatJJS(amount),
        rewardFormatted: formatJJS(reward),

        unlockTime,
        unlockDate: formatDate(unlockTime),

        principalWithdrawn,
        rewardClaimed,

        unlocked,

        countdown: unlocked
            ? "Unlocked"
            : formatCountdown(unlockTime),

        canWithdraw:
            unlocked &&
            !principalWithdrawn,

        canClaim:
            !rewardClaimed &&
            reward > 0n
    };
}

// ============================================================
// EVENT SCANNING
// ============================================================

async function scanStakedEvents(
    walletAddress,
    fromBlock,
    toBlock
) {
    return RPC.rpcRequest(provider => {
        const stakingContract = createReadContract(
            provider
        );

        const filter = stakingContract.filters.Staked(
            null,
            walletAddress
        );

        return stakingContract.queryFilter(
            filter,
            fromBlock,
            toBlock
        );
    });
}

function createBlockRanges(fromBlock, latestBlock) {
    const ranges = [];

    for (
        let start = fromBlock;
        start <= latestBlock;
        start += EVENT_SCAN_CHUNK_SIZE
    ) {
        ranges.push({
            fromBlock: start,
            toBlock: Math.min(
                start + EVENT_SCAN_CHUNK_SIZE - 1,
                latestBlock
            )
        });
    }

    return ranges;
}

async function scanPositionRange(
    walletAddress,
    fromBlock,
    latestBlock,
    positionIds
) {
    if (fromBlock > latestBlock) {
        return;
    }

    const ranges = createBlockRanges(
        fromBlock,
        latestBlock
    );

    for (
        let index = 0;
        index < ranges.length;
        index += EVENT_SCAN_CONCURRENCY
    ) {
        const batch = ranges.slice(
            index,
            index + EVENT_SCAN_CONCURRENCY
        );

        const results = await Promise.all(
            batch.map(range =>
                scanStakedEvents(
                    walletAddress,
                    range.fromBlock,
                    range.toBlock
                )
            )
        );

        for (const events of results) {
            for (const event of events) {
                const positionId = event.args?.id;

                if (positionId !== undefined) {
                    positionIds.add(
                        positionId.toString()
                    );
                }
            }
        }
    }
}

// ============================================================
// GET USER POSITION IDS
// ============================================================

export async function getUserPositionIds(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const normalizedAddress =
        normalizeAddress(walletAddress);

    const startBlock = validateStartingBlock(
        fromBlock
    );

    const cacheKey = createCacheKey(
        normalizedAddress,
        startBlock
    );

    if (positionScanPromises.has(cacheKey)) {
        return positionScanPromises.get(cacheKey);
    }

    const scanPromise = (async () => {
        const latestBlock = validateBlockNumber(
            await RPC.rpcRequest(
                provider => provider.getBlockNumber()
            )
        );

        if (startBlock > latestBlock) {
            return [];
        }

        let cached = positionIdsCache.get(cacheKey);

        if (!isValidCacheEntry(cached)) {
            cached = readPersistentCache(cacheKey);
        }

        if (!isValidCacheEntry(cached)) {
            cached = null;
        }

        if (
            cached &&
            cached.latestBlock === latestBlock &&
            Date.now() - cached.timestamp < CACHE_DURATION
        ) {
            positionIdsCache.set(cacheKey, cached);

            return cached.ids.map(
                id => BigInt(id)
            );
        }

        const positionIds = new Set(
            cached?.ids || []
        );

        let scanFromBlock = startBlock;

        if (cached) {
            if (latestBlock < cached.latestBlock) {
                positionIds.clear();
                scanFromBlock = startBlock;

            } else {
                scanFromBlock = Math.max(
                    startBlock,
                    cached.latestBlock -
                        EVENT_SCAN_OVERLAP + 1
                );
            }
        }

        await scanPositionRange(
            normalizedAddress,
            scanFromBlock,
            latestBlock,
            positionIds
        );

        const sortedIds = Array.from(positionIds)
            .map(id => BigInt(id))
            .sort((a, b) => {
                if (a < b) return -1;
                if (a > b) return 1;
                return 0;
            });

        const updatedCache = {
            ids: sortedIds.map(
                id => id.toString()
            ),
            latestBlock,
            timestamp: Date.now()
        };

        positionIdsCache.set(
            cacheKey,
            updatedCache
        );

        writePersistentCache(
            cacheKey,
            updatedCache
        );

        return sortedIds;
    })();

    positionScanPromises.set(
        cacheKey,
        scanPromise
    );

    try {
        return await scanPromise;

    } finally {
        if (
            positionScanPromises.get(cacheKey) ===
            scanPromise
        ) {
            positionScanPromises.delete(cacheKey);
        }
    }
}

// ============================================================
// LIMITED CONCURRENT EXECUTION
// ============================================================

async function processInBatches(
    items,
    batchSize,
    callback
) {
    const results = [];

    for (
        let index = 0;
        index < items.length;
        index += batchSize
    ) {
        const batch = items.slice(
            index,
            index + batchSize
        );

        const batchResults = await Promise.all(
            batch.map(item => callback(item))
        );

        results.push(...batchResults);
    }

    return results;
}

// ============================================================
// GET USER POSITIONS
// ============================================================

export async function getUserPositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const normalizedAddress =
        normalizeAddress(walletAddress);

    const ids = await getUserPositionIds(
        normalizedAddress,
        fromBlock
    );

    const positions = await processInBatches(
        ids,
        POSITION_BATCH_SIZE,
        id => getPositionDetails(id)
    );

    return positions
        .filter(position =>
            position.user.toLowerCase() ===
            normalizedAddress
        )
        .map(formatPosition);
}

// ============================================================
// GET ACTIVE POSITIONS
// ============================================================

export async function getActivePositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const positions = await getUserPositions(
        walletAddress,
        fromBlock
    );

    return positions.filter(position =>
        !position.principalWithdrawn ||
        !position.rewardClaimed
    );
}

// ============================================================
// GET WITHDRAWABLE POSITIONS
// ============================================================

export async function getWithdrawablePositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const positions = await getUserPositions(
        walletAddress,
        fromBlock
    );

    return positions.filter(position =>
        position.canWithdraw
    );
}

// ============================================================
// GET CLAIMABLE POSITIONS
// ============================================================

export async function getClaimablePositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const positions = await getUserPositions(
        walletAddress,
        fromBlock
    );

    return positions.filter(position =>
        position.canClaim
    );
}

// ============================================================
// GET COMPLETED POSITIONS
// ============================================================

export async function getCompletedPositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const positions = await getUserPositions(
        walletAddress,
        fromBlock
    );

    return positions.filter(position =>
        position.principalWithdrawn &&
        position.rewardClaimed
    );
}

// ============================================================
// GET POSITION SUMMARY
// ============================================================

export async function getPositionSummary(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    const positions = await getUserPositions(
        walletAddress,
        fromBlock
    );

    let totalStaked = 0n;
    let totalRewards = 0n;

    let totalWithdrawn = 0;
    let totalClaimed = 0;

    for (const position of positions) {
        if (!position.principalWithdrawn) {
            totalStaked += position.amount;
        } else {
            totalWithdrawn++;
        }

        if (!position.rewardClaimed) {
            totalRewards += position.reward;
        } else {
            totalClaimed++;
        }
    }

    return {
        totalPositions: positions.length,

        totalStaked,
        totalRewards,

        totalWithdrawn,
        totalClaimed,

        totalStakedFormatted: formatJJS(totalStaked),
        totalRewardsFormatted: formatJJS(totalRewards),

        positions
    };
}
