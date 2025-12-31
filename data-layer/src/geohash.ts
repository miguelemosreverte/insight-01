/**
 * Geohash utility for computing geohash from latitude/longitude coordinates.
 * Uses ngeohash library for encoding.
 */

import ngeohash from 'ngeohash';

/**
 * Default geohash precision (8 characters provides ~38m x 19m precision)
 */
export const DEFAULT_PRECISION = 8;

/**
 * Compute a geohash from latitude and longitude coordinates.
 *
 * @param lat - Latitude in decimal degrees (-90 to 90)
 * @param lng - Longitude in decimal degrees (-180 to 180)
 * @param precision - Number of characters in the geohash (1-12, default 8)
 * @returns Geohash string
 */
export function computeGeohash(
    lat: number,
    lng: number,
    precision: number = DEFAULT_PRECISION
): string {
    if (lat < -90 || lat > 90) {
        throw new Error(`Invalid latitude: ${lat}. Must be between -90 and 90.`);
    }
    if (lng < -180 || lng > 180) {
        throw new Error(`Invalid longitude: ${lng}. Must be between -180 and 180.`);
    }
    if (precision < 1 || precision > 12) {
        throw new Error(`Invalid precision: ${precision}. Must be between 1 and 12.`);
    }

    return ngeohash.encode(lat, lng, precision);
}

/**
 * Decode a geohash back to latitude and longitude coordinates.
 *
 * @param hash - Geohash string to decode
 * @returns Object with latitude and longitude
 */
export function decodeGeohash(hash: string): { latitude: number; longitude: number } {
    return ngeohash.decode(hash);
}

/**
 * Get the bounding box for a geohash.
 *
 * @param hash - Geohash string
 * @returns Array of [minLat, minLng, maxLat, maxLng]
 */
export function getGeohashBounds(hash: string): [number, number, number, number] {
    return ngeohash.decode_bbox(hash);
}

/**
 * Get all neighboring geohashes for a given geohash.
 *
 * @param hash - Geohash string
 * @returns Array of 8 neighboring geohashes
 */
export function getGeohashNeighbors(hash: string): string[] {
    return ngeohash.neighbors(hash);
}
