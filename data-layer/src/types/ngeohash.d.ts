/**
 * Type declarations for ngeohash module
 */
declare module 'ngeohash' {
    /**
     * Encode latitude and longitude to a geohash string
     * @param lat - Latitude
     * @param lng - Longitude
     * @param precision - Number of characters (1-12)
     */
    export function encode(lat: number, lng: number, precision?: number): string;

    /**
     * Decode a geohash to coordinates
     * @param hash - Geohash string
     */
    export function decode(hash: string): { latitude: number; longitude: number };

    /**
     * Decode a geohash to a bounding box
     * @param hash - Geohash string
     * @returns [minLat, minLng, maxLat, maxLng]
     */
    export function decode_bbox(hash: string): [number, number, number, number];

    /**
     * Get neighboring geohashes
     * @param hash - Geohash string
     * @returns Array of 8 neighboring geohashes
     */
    export function neighbors(hash: string): string[];

    /**
     * Get the neighbor in a specific direction
     * @param hash - Geohash string
     * @param direction - Direction ('n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw')
     */
    export function neighbor(hash: string, direction: [number, number]): string;

    /**
     * Get geohashes within a bounding box
     * @param minLat - Minimum latitude
     * @param minLng - Minimum longitude
     * @param maxLat - Maximum latitude
     * @param maxLng - Maximum longitude
     * @param precision - Geohash precision
     */
    export function bboxes(
        minLat: number,
        minLng: number,
        maxLat: number,
        maxLng: number,
        precision?: number
    ): string[];
}
