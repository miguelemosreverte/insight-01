/**
 * Sampling Module
 * Implements various sampling strategies to protect browser performance.
 */

import type { SampleResult, QueryResult } from './types.js';

/**
 * Simple seeded random number generator (Mulberry32)
 * Returns a function that generates random numbers between 0 and 1
 */
function seededRandom(seed: number): () => number {
    return function () {
        let t = (seed += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Random sampling - select random items from the dataset
 */
function randomSample<T>(data: T[], limit: number, seed?: number): T[] {
    if (data.length <= limit) {
        return data;
    }

    const random = seededRandom(seed ?? Date.now());
    const result: T[] = [];
    const indices = new Set<number>();

    while (indices.size < limit) {
        const index = Math.floor(random() * data.length);
        if (!indices.has(index)) {
            indices.add(index);
            result.push(data[index]);
        }
    }

    return result;
}

/**
 * First N sampling - take the first N items
 */
function firstSample<T>(data: T[], limit: number): T[] {
    return data.slice(0, limit);
}

/**
 * Reservoir sampling - Algorithm R
 * Provides a uniform random sample while streaming through data once
 */
function reservoirSample<T>(data: T[], limit: number, seed?: number): T[] {
    if (data.length <= limit) {
        return data;
    }

    const random = seededRandom(seed ?? Date.now());
    const reservoir: T[] = data.slice(0, limit);

    for (let i = limit; i < data.length; i++) {
        const j = Math.floor(random() * (i + 1));
        if (j < limit) {
            reservoir[j] = data[i];
        }
    }

    return reservoir;
}

/**
 * Systematic sampling - select every Nth item
 * Useful for time series data where we want even distribution
 */
function systematicSample<T>(data: T[], limit: number): T[] {
    if (data.length <= limit) {
        return data;
    }

    const step = data.length / limit;
    const result: T[] = [];

    for (let i = 0; i < limit; i++) {
        const index = Math.floor(i * step);
        result.push(data[index]);
    }

    return result;
}

/**
 * Main sampling function
 *
 * Applies the specified sampling strategy to reduce data to the given limit.
 * Returns both the sampled data and metadata about the sampling operation.
 *
 * @param data - The input data array
 * @param limit - Maximum number of records to return
 * @param strategy - Sampling strategy: 'random', 'first', 'reservoir', or 'systematic'
 * @param seed - Optional seed for reproducible random sampling
 */
export function sample<T>(
    data: T[],
    limit: number,
    strategy: 'random' | 'first' | 'reservoir' | 'systematic' = 'first',
    seed?: number
): SampleResult<T> {
    const totalRecords = data.length;

    // No sampling needed if data is within limit
    if (data.length <= limit) {
        return {
            data: data,
            totalRecords,
            sampledRecords: data.length,
            wasSampled: false,
        };
    }

    let sampledData: T[];

    switch (strategy) {
        case 'random':
            sampledData = randomSample(data, limit, seed);
            break;
        case 'reservoir':
            sampledData = reservoirSample(data, limit, seed);
            break;
        case 'systematic':
            sampledData = systematicSample(data, limit);
            break;
        case 'first':
        default:
            sampledData = firstSample(data, limit);
            break;
    }

    return {
        data: sampledData,
        totalRecords,
        sampledRecords: sampledData.length,
        wasSampled: true,
    };
}

/**
 * Convenience function to check if sampling would be applied
 */
export function wouldSample(dataLength: number, limit: number): boolean {
    return dataLength > limit;
}

/**
 * Calculate the sampling ratio
 */
export function samplingRatio(dataLength: number, limit: number): number {
    if (dataLength <= limit) {
        return 1;
    }
    return limit / dataLength;
}

/**
 * Apply sampling to query results with type-safe return
 */
export function sampleQueryResults(
    data: QueryResult,
    limit: number,
    strategy: 'random' | 'first' | 'reservoir' | 'systematic' = 'first',
    seed?: number
): SampleResult<QueryResult[number]> {
    return sample(data, limit, strategy, seed);
}
