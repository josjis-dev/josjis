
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
 * 3. Cache previously discovered position IDs.
 * 4. Scan new blockchain blocks incrementally.
 * 5. Limit concurrent position detail requests.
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

/**
 * Maximum number of blockchain blocks scanned per request.
 */
const EVENT_SCAN_CHUNK_SIZE = CONFIG.logChunkSize;

/**
 * Default starting block for staking event discovery.
 */
const DEFAULT_FROM_BLOCK = CONFIG.deploymentBlock;

/**
 * Number of previous blocks included in incremental scans.
 *
 * This overlap helps reduce the chance of missing events
 * when the latest blockchain blocks are reorganized.
 */
const EVENT_SCAN_OVERLAP = 12;

/**
 * Maximum number of position detail requests executed
 * concurrently.
 */
const POSITION_BATCH_SIZE = 5;

/**
 * Cache validity duration in milliseconds.
 */
const CACHE_DURATION = 15000;

/**
 * Cache for discovered position IDs.
 *
 * Cache keys are separated by wallet address and starting block.
 */
const positionIdsCache = new Map();

// ============================================================
// ADDRESS VALIDATION
// ============================================================

/**
 * Validates an Ethereum-compatible wallet address.
 *
 * @param {string} address - Wallet address.
 * @throws {Error} If the address is invalid.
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
 * Validates the starting block for event scanning.
 *
 * @param {number|string} fromBlock - Starting block.
 * @returns {number} Validated starting block.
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
 * Blockchain reads are executed through JosJis Core RPC Manager.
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
 * Converts raw staking position data into display-ready values.
 *
 * @param {object} position - Raw staking position.
 * @returns {object} Formatted staking position.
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
// INCREMENTAL EVENT SCANNING
// ============================================================

/**
 * Retrieves Staked events for a wallet within a block range.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number} fromBlock - Starting block.
 * @param {number} toBlock - Ending block.
 * @returns {Promise<object[]>} Matching staking events.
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
 * Scans new blockchain blocks and adds discovered position IDs
 * to an existing set.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number} fromBlock - Starting block.
 * @param {number} latestBlock - Latest block.
 * @param {Set<string>} positionIds - Existing position IDs.
 * @returns {Promise<void>}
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

    for (
        let start = fromBlock;
        start <= latestBlock;
        start += EVENT_SCAN_CHUNK_SIZE
    ) {
        const end = Math.min(
            start + EVENT_SCAN_CHUNK_SIZE - 1,
            latestBlock
        );

        const events = await scanStakedEvents(
            walletAddress,
            start,
            end
        );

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

// ============================================================
// GET USER POSITION IDS
// ============================================================

/**
 * Discovers staking position IDs by scanning Staked events.
 *
 * Uses incremental scanning to avoid repeating the entire
 * historical blockchain scan on every dashboard refresh.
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

    const latestBlock = await RPC.rpcRequest(
        provider => provider.getBlockNumber()
    );

    const normalizedAddress = walletAddress.toLowerCase();

    const cacheKey =
        `${normalizedAddress}:${startBlock}`;

    const cached = positionIdsCache.get(cacheKey);

    if (startBlock > latestBlock) {
        return [];
    }

    /*
     * Reuse cached position IDs when available.
     * New blocks are scanned incrementally.
     */

    const positionIds = new Set(
        cached?.ids || []
    );

    let scanFromBlock = startBlock;

    if (cached) {
        /*
         * Rescan a small overlap before the previous latest block.
         * The Set prevents duplicate position IDs.
         */

        scanFromBlock = Math.max(
            startBlock,
            cached.latestBlock - EVENT_SCAN_OVERLAP + 1
        );

        /*
         * If the blockchain has not advanced and the cache
         * is still valid, return the cached result directly.
         */

        if (
            cached.latestBlock === latestBlock &&
            Date.now() - cached.timestamp < CACHE_DURATION
        ) {
            return cached.ids.map(id => BigInt(id));
        }
    }

    /*
     * Scan only the missing block range and the configured
     * overlap instead of scanning from deployment every time.
     */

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

    /*
     * Store the updated event scan results.
     */

    positionIdsCache.set(cacheKey, {
        ids: sortedIds.map(id => id.toString()),
        latestBlock,
        timestamp: Date.now()
    });

    return sortedIds;
}

// ============================================================
// LIMITED CONCURRENT EXECUTION
// ============================================================

/**
 * Executes asynchronous tasks in limited-size batches.
 *
 * This prevents the application from sending an unlimited
 * number of simultaneous position requests to the RPC.
 *
 * @param {Array<*>} items - Input items.
 * @param {number} batchSize - Maximum concurrent tasks.
 * @param {Function} callback - Asynchronous task callback.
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
 * Includes active and completed positions.
 *
 * Position detail requests are processed in limited batches.
 *
 * @param {string} walletAddress - Wallet address.
 * @param {number|string} fromBlock - Starting block.
 * @returns {Promise<object[]>} Formatted user positions.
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
 * A position remains active while its principal or reward
 * has not been completed.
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
 * All historical positions are included in the position list.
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
