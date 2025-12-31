/**
 * Map Serializer
 * Transforms query results into Leaflet compatible GeoJSON specifications.
 */

import type { Feature, FeatureCollection, Point, LineString } from 'geojson';
import type {
    MapSpec,
    MapLayer,
    RenderSpec,
    QueryResult,
    MapSerializerOptions,
} from '../types.js';
import { DEFAULT_LIMITS, DEFAULT_MAP_STYLE } from '../types.js';
import { sample } from '../sampling.js';

/**
 * Extract numeric value safely
 */
function extractCoordinate(value: unknown): number | null {
    if (typeof value === 'number' && !isNaN(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
    }
    return null;
}

/**
 * Calculate the bounding box of a set of coordinates
 */
function calculateBounds(
    coordinates: Array<[number, number]>
): [[number, number], [number, number]] | null {
    if (coordinates.length === 0) {
        return null;
    }

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    for (const [lat, lng] of coordinates) {
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
    }

    return [
        [minLat, minLng],
        [maxLat, maxLng],
    ];
}

/**
 * Calculate center from bounds
 */
function calculateCenter(
    bounds: [[number, number], [number, number]]
): [number, number] {
    return [
        (bounds[0][0] + bounds[1][0]) / 2,
        (bounds[0][1] + bounds[1][1]) / 2,
    ];
}

/**
 * Calculate appropriate zoom level based on bounds
 * Uses a simplified formula based on the span of the data
 */
function calculateZoom(bounds: [[number, number], [number, number]]): number {
    const latSpan = Math.abs(bounds[1][0] - bounds[0][0]);
    const lngSpan = Math.abs(bounds[1][1] - bounds[0][1]);
    const maxSpan = Math.max(latSpan, lngSpan);

    // Approximate zoom levels based on span
    if (maxSpan > 100) return 2;
    if (maxSpan > 50) return 3;
    if (maxSpan > 25) return 4;
    if (maxSpan > 10) return 5;
    if (maxSpan > 5) return 6;
    if (maxSpan > 2) return 7;
    if (maxSpan > 1) return 8;
    if (maxSpan > 0.5) return 9;
    if (maxSpan > 0.25) return 10;
    if (maxSpan > 0.1) return 11;
    if (maxSpan > 0.05) return 12;
    return 13;
}

/**
 * Create base render metadata for map
 */
function createMeta(
    totalRecords: number,
    sampledRecords: number | undefined,
    options: MapSerializerOptions
): RenderSpec['meta'] {
    return {
        title: options.title,
        description: options.description,
        generatedAt: new Date().toISOString(),
        queryTimeMs: options.queryTimeMs ?? 0,
        totalRecords,
        ...(sampledRecords !== undefined && sampledRecords < totalRecords
            ? { sampledRecords, truncated: true }
            : {}),
    };
}

/**
 * Build a popup template from options or generate default
 */
function buildPopupTemplate(
    options: MapSerializerOptions,
    sampleRow: Record<string, unknown>
): string | undefined {
    if (options.popupTemplate) {
        return options.popupTemplate;
    }
    if (options.popupField) {
        return `{{${options.popupField}}}`;
    }
    return undefined;
}

/**
 * Transform query results to GeoJSON map specification
 */
export function toGeoJSON(
    data: QueryResult,
    options: MapSerializerOptions
): RenderSpec {
    const maxFeatures = options.maxFeatures ?? DEFAULT_LIMITS.maxMapFeatures;
    const sampleResult = sample(data, maxFeatures, 'random');
    const rows = sampleResult.data;

    const features: Feature[] = [];
    const allCoordinates: Array<[number, number]> = [];

    for (const row of rows) {
        const lat = extractCoordinate(row[options.latField]);
        const lng = extractCoordinate(row[options.lngField]);

        if (lat === null || lng === null) {
            continue;
        }

        // Check if we have end coordinates for a line
        const hasEndCoords = options.latEndField && options.lngEndField;
        const latEnd = hasEndCoords
            ? extractCoordinate(row[options.latEndField!])
            : null;
        const lngEnd = hasEndCoords
            ? extractCoordinate(row[options.lngEndField!])
            : null;

        // Store coordinates for bounds calculation
        allCoordinates.push([lat, lng]);
        if (latEnd !== null && lngEnd !== null) {
            allCoordinates.push([latEnd, lngEnd]);
        }

        // Create feature - either Point or LineString
        let geometry: Point | LineString;
        if (latEnd !== null && lngEnd !== null) {
            geometry = {
                type: 'LineString',
                coordinates: [
                    [lng, lat], // GeoJSON uses [lng, lat] order
                    [lngEnd, latEnd],
                ],
            };
        } else {
            geometry = {
                type: 'Point',
                coordinates: [lng, lat], // GeoJSON uses [lng, lat] order
            };
        }

        // Extract all row properties for the feature
        const properties: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(row)) {
            // Skip coordinate fields from properties to reduce size
            if (
                key !== options.latField &&
                key !== options.lngField &&
                key !== options.latEndField &&
                key !== options.lngEndField
            ) {
                properties[key] = value;
            }
        }

        features.push({
            type: 'Feature',
            geometry,
            properties,
        });
    }

    // Calculate bounds, center, and zoom
    const bounds = calculateBounds(allCoordinates);
    const center: [number, number] = bounds
        ? calculateCenter(bounds)
        : [39.8283, -98.5795]; // Default to center of US
    const zoom = bounds ? calculateZoom(bounds) : 4;

    const featureCollection: FeatureCollection = {
        type: 'FeatureCollection',
        features,
    };

    const layer: MapLayer = {
        type: options.layerType ?? 'geojson',
        data: featureCollection,
        style: {
            ...DEFAULT_MAP_STYLE,
            ...options.style,
        },
        popup:
            rows.length > 0
                ? buildPopupTemplate(options, rows[0])
                : undefined,
    };

    const mapSpec: MapSpec = {
        center,
        zoom,
        bounds: bounds ?? undefined,
        layers: [layer],
    };

    return {
        type: 'map',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: mapSpec,
    };
}

/**
 * Transform query results to a heatmap specification
 */
export function toHeatmap(
    data: QueryResult,
    options: MapSerializerOptions
): RenderSpec {
    const result = toGeoJSON(data, { ...options, layerType: 'heatmap' });
    return result;
}

/**
 * Transform query results to a clustered map specification
 */
export function toCluster(
    data: QueryResult,
    options: MapSerializerOptions
): RenderSpec {
    const result = toGeoJSON(data, { ...options, layerType: 'cluster' });
    return result;
}
