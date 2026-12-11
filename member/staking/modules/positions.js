
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: STAKING POSITIONS
 * FILE: member/staking/modules/positions.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Retrieves, processes, caches, and summarizes user staking
 * positions from the deployed JosJis staking contract.
 *
 * RESPONSIBILITIES:
 * 1. Retrieve individual staking position details.
 * 2. Discover position IDs through Staked events.
 * 3. Persist discovered position IDs across page reloads.
 * 4. Scan blockchain blocks incrementally and concurrently.
 * 5. Limit concurrent RPC requests.
 * 6. Format staking position information.
 * 7. Filter active, withdrawable, claimable, and completed
 *    positions.
 * 8. Calculate user staking summaries.
 *
 * ARCHITECTURE:
 * - JosJis Core RPC Manager handles blockchain reads.
 * - Staking configuration provides contract settings and ABI.
 * - Helpers provide formatting and address validation.
 *
 * IMPORTANT:
 * This module performs read-only blockchain operations.
 * It does not create its own RPC provider or sign transactions.
 * ============================================================
 */

// ============================================================
// EXTERNAL DEPENDENCIES
// ============================================================

import {
    Contract
} from "https://esm.sh/ethers@6.15.0";

// ============================================================
// STAKING CONFIGURATION
// ============================================================

import {
    CONFIG,
    STAKING_ABI
} from "./config.js";

// ============================================================
// JOSJIS CORE
// ============================================================

import {
    RPC
} from "../../../assets/js/core/index.js";

// ============================================================
// STAKING HELPERS
// ============================================================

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

/**
 * Number of previous blocks included in incremental scans.
 */
const EVENT_SCAN_OVERLAP = 12;

/**
 * Maximum concurrent event scan requests.
 */
const EVENT_SCAN_CONCURRENCY = 4;

/**
 * Maximum concurrent position detail requests.
 */
const POSITION_BATCH_SIZE = 5;

/**
 * Cache validity duration in milliseconds.
 */
const CACHE_DURATION = 15000;

/**
 * Persistent cache identifier.
 */
const CACHE_STORAGE_KEY = "josjis_staking_positions";

/**
 * In-memory position ID cache.
 */
const positionIdsCache = new Map();

/**
 * Prevents duplicate scans for the same wallet.
 */
const positionScanPromises = new Map();

// ============================================================
// CACHE STORAGE
// ============================================================

/**
 * Creates a unique cache key for a wallet and contract.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number} startBlock - Starting block.
 * @returns {string} Cache key.
 */
function createCacheKey(walletAddress, startBlock) {
    return [
        CONFIG.stakingAddress.toLowerCase(),
        walletAddress.toLowerCase(),
        startBlock
    ].join(":");
}

/**
 * Reads persistent cache from browser storage.
 *
 * @param {string} cacheKey - Cache identifier.
 * @returns {object|null} Cached data.
 */
function readPersistentCache(cacheKey) {
    try {
        const raw = localStorage.getItem(
            CACHE_STORAGE_KEY
        );

        if (!raw) return null;

        const storage = JSON.parse(raw);

        const cached = storage[cacheKey];

        if (
            !cached ||
            !Array.isArray(cached.ids) ||
            !Number.isSafeInteger(cached.latestBlock) ||
            cached.latestBlock < DEFAULT_FROM_BLOCK
        ) {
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

/**
 * Saves discovered position IDs to browser storage.
 *
 * @param {string} cacheKey - Cache identifier.
 * @param {object} data - Cache data.
 */
function writePersistentCache(cacheKey, data) {
    try {
        const raw = localStorage.getItem(
            CACHE_STORAGE_KEY
        );

        const storage = raw
            ? JSON.parse(raw)
            : {};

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
// ADDRESS VALIDATION
// ============================================================

/**
 * Validates an Ethereum-compatible wallet address.
 *
 * @param {string} address - Wallet address.
 */
function validateAddress(address) {
    if (!isValidAddress(address)) {
        throw new Error("Invalid wallet address.");
    }
}

// ============================================================
// STARTING BLOCK VALIDATION
// ============================================================

/**
 * Validates the starting block.
 *
 * @param {number|string} fromBlock - Starting block.
 * @returns {number} Validated block.
 */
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

// ============================================================
// POSITION ID VALIDATION
// ============================================================

/**
 * Converts a position ID into a validated BigInt.
 *
 * @param {string|number|bigint} positionId - Position ID.
 * @returns {bigint} Validated position ID.
 */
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
// READ POSITION DETAILS
// ============================================================

/**
 * Retrieves the details of a staking position.
 *
 * @param {string|number|bigint} positionId - Position ID.
 * @returns {Promise<object>} Position details.
 */
export async function getPositionDetails(positionId) {
    const id = validatePositionId(positionId);

    const position = await RPC.rpcRequest(async provider => {
        const stakingContract = new Contract(
            CONFIG.stakingAddress,
            STAKING_ABI,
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

/**
 * Converts raw position data into display-ready values.
 *
 * @param {object} position - Raw position.
 * @returns {object} Formatted position.
 */
export function formatPosition(position) {
    const now = Math.floor(Date.now() / 1000);
    const unlockTime = Number(position.unlockTime);

    const unlocked = now >= unlockTime;

    return {
        id: position.id.toString(),
        user: position.user,

        amount: position.amount,
        reward: position.reward,

        amountFormatted: formatJJS(position.amount),
        rewardFormatted: formatJJS(position.reward),

        unlockTime: position.unlockTime,
        unlockDate: formatDate(position.unlockTime),

        principalWithdrawn: position.principalWithdrawn,
        rewardClaimed: position.rewardClaimed,

        unlocked,

        countdown: unlocked
            ? "Unlocked"
            : formatCountdown(position.unlockTime),

        canWithdraw:
            unlocked &&
            !position.principalWithdrawn,

        canClaim:
            !position.rewardClaimed &&
            position.reward > 0n
    };
}

// ============================================================
// EVENT SCANNING
// ============================================================

/**
 * Retrieves Staked events for a wallet within a block range.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number} fromBlock - Starting block.
 * @param {number} toBlock - Ending block.
 * @returns {Promise<object[]>} Matching events.
 */
async function scanStakedEvents(
    walletAddress,
    fromBlock,
    toBlock
) {
    return RPC.rpcRequest(async provider => {
        const stakingContract = new Contract(
            CONFIG.stakingAddress,
            STAKING_ABI,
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

/**
 * Creates block ranges for event scanning.
 *
 * @param {number} fromBlock - Starting block.
 * @param {number} latestBlock - Latest block.
 * @returns {Array<object>} Block ranges.
 */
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

/**
 * Executes event scans in limited concurrent batches.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number} fromBlock - Starting block.
 * @param {number} latestBlock - Latest block.
 * @param {Set<string>} positionIds - Existing position IDs.
 */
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

/**
 * Discovers position IDs using persistent incremental scanning.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<bigint[]>} Sorted position IDs.
 */
export async function getUserPositionIds(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    validateAddress(walletAddress);

    const startBlock = validateStartingBlock(fromBlock);

    const cacheKey = createCacheKey(
        walletAddress,
        startBlock
    );

    if (positionScanPromises.has(cacheKey)) {
        return positionScanPromises.get(cacheKey);
    }

    const scanPromise = (async () => {
        const latestBlock = await RPC.rpcRequest(
            provider => provider.getBlockNumber()
        );

        if (startBlock > latestBlock) {
            return [];
        }

        let cached = positionIdsCache.get(cacheKey);

        if (!cached) {
            cached = readPersistentCache(cacheKey);

            if (cached) {
                positionIdsCache.set(
                    cacheKey,
                    cached
                );
            }
        }

        if (
            cached &&
            cached.latestBlock === latestBlock &&
            Date.now() - cached.timestamp < CACHE_DURATION
        ) {
            return cached.ids.map(id => BigInt(id));
        }

        const positionIds = new Set(
            cached?.ids || []
        );

        let scanFromBlock = startBlock;

        if (cached) {
            /*
             * If the blockchain moves backwards, discard
             * the old cache and perform a complete scan.
             */

            if (latestBlock < cached.latestBlock) {
                positionIds.clear();

                scanFromBlock = startBlock;

            } else {
                /*
                 * Rescan the recent overlap to reduce
                 * the risk of missing reorganized events.
                 */

                scanFromBlock = Math.max(
                    startBlock,
                    cached.latestBlock - EVENT_SCAN_OVERLAP + 1
                );
            }
        }

        await scanPositionRange(
            walletAddress,
            scanFromBlock,
            latestBlock,
            positionIds
        );

        const sortedIds = Array.from(positionIds)
            .map(id => BigInt(id))
            .sort((a, b) =>
                a < b ? -1 : a > b ? 1 : 0
            );

        const updatedCache = {
            ids: sortedIds.map(id => id.toString()),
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

/**
 * Executes asynchronous tasks in limited batches.
 *
 * @param {Array<*>} items - Input items.
 * @param {number} batchSize - Maximum concurrent tasks.
 * @param {Function} callback - Async callback.
 * @returns {Promise<Array<*>>} Task results.
 */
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

/**
 * Retrieves all staking positions belonging to a wallet.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Formatted positions.
 */
export async function getUserPositions(
    walletAddress,
    fromBlock = DEFAULT_FROM_BLOCK
) {
    validateAddress(walletAddress);

    const ids = await getUserPositionIds(
        walletAddress,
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
            walletAddress.toLowerCase()
        )
        .map(formatPosition);
}

// ============================================================
// GET ACTIVE POSITIONS
// ============================================================

/**
 * Retrieves positions that have not completed both actions.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Active positions.
 */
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

/**
 * Retrieves positions whose principal can be withdrawn.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Withdrawable positions.
 */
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

/**
 * Retrieves positions with unclaimed staking rewards.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Claimable positions.
 */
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

/**
 * Retrieves positions whose principal and reward
 * have both been completed.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Completed positions.
 */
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

/**
 * Calculates staking totals for a wallet.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object>} Position summary.
 */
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
