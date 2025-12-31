/**
 * Road Intelligence Platform - Map Component
 * Wraps Leaflet for GeoJSON, clustering, and heatmap visualization
 */

import type { MapSpec, MapLayer } from '../types';
import { escapeHtml, generateId } from '../render';

// =============================================================================
// Default Map Configuration
// =============================================================================

const DEFAULT_TILE_LAYER = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const DEFAULT_STYLE = {
    color: '#3b82f6',
    weight: 2,
    opacity: 0.8,
    fillColor: '#3b82f6',
    fillOpacity: 0.3,
    radius: 8,
};

// =============================================================================
// Map Rendering
// =============================================================================

/**
 * Render a map to HTML string
 */
export function renderMapToHtml(spec: MapSpec, mapId?: string): string {
    const id = mapId || generateId('map');
    const containerId = `${id}-container`;

    // Prepare map initialization script
    const initScript = generateMapInitScript(spec, containerId);

    return `<div class="ri-map" id="${escapeHtml(id)}">
    <div class="ri-map__container" id="${escapeHtml(containerId)}"></div>
    <script>
${initScript}
    </script>
</div>`;
}

/**
 * Render a map to a DOM container
 */
export function renderMap(
    container: HTMLElement,
    spec: MapSpec,
    mapId?: string
): void {
    const html = renderMapToHtml(spec, mapId);
    container.innerHTML = html;

    // Re-execute the script
    const script = container.querySelector('script');
    if (script) {
        const newScript = document.createElement('script');
        newScript.textContent = script.textContent;
        script.parentNode?.replaceChild(newScript, script);
    }
}

// =============================================================================
// Map Initialization Script Generation
// =============================================================================

/**
 * Generate the JavaScript initialization script for the map
 */
function generateMapInitScript(spec: MapSpec, containerId: string): string {
    const center = JSON.stringify(spec.center);
    const zoom = spec.zoom;
    const bounds = spec.bounds ? JSON.stringify(spec.bounds) : 'null';
    const layers = generateLayersScript(spec.layers);

    return `(function() {
    if (typeof L === 'undefined') {
        console.warn('Leaflet not loaded. Include Leaflet before this script.');
        return;
    }

    // Wait for DOM to be ready
    function initMap() {
        const container = document.getElementById('${escapeHtml(containerId)}');
        if (!container) {
            console.error('Map container not found: ${escapeHtml(containerId)}');
            return;
        }

        // Create map
        const map = L.map('${escapeHtml(containerId)}', {
            center: ${center},
            zoom: ${zoom},
            scrollWheelZoom: true,
        });

        // Add tile layer
        L.tileLayer('${DEFAULT_TILE_LAYER}', {
            attribution: '${DEFAULT_ATTRIBUTION}',
            maxZoom: 19,
        }).addTo(map);

        // Add layers
        ${layers}

        // Fit bounds if specified
        const bounds = ${bounds};
        if (bounds) {
            map.fitBounds(bounds, { padding: [20, 20] });
        }

        // Store map reference
        container._leafletMap = map;

        // Force resize after initialization
        setTimeout(function() {
            map.invalidateSize();
        }, 100);
    }

    // Initialize when ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMap);
    } else {
        initMap();
    }
})();`;
}

/**
 * Generate JavaScript for adding layers to the map
 */
function generateLayersScript(layers: MapLayer[]): string {
    return layers.map((layer, index) => {
        const layerVar = `layer${index}`;
        const dataJson = JSON.stringify(layer.data);
        const style = { ...DEFAULT_STYLE, ...layer.style };
        const styleJson = JSON.stringify(style);
        const popup = layer.popup ? escapeHtml(layer.popup) : null;

        switch (layer.type) {
            case 'geojson':
                return generateGeoJsonLayerScript(layerVar, dataJson, styleJson, popup);
            case 'cluster':
                return generateClusterLayerScript(layerVar, dataJson, styleJson, popup);
            case 'heatmap':
                return generateHeatmapLayerScript(layerVar, dataJson);
            default:
                return `// Unknown layer type: ${layer.type}`;
        }
    }).join('\n\n        ');
}

/**
 * Generate script for a GeoJSON layer
 */
function generateGeoJsonLayerScript(
    layerVar: string,
    dataJson: string,
    styleJson: string,
    popup: string | null
): string {
    const popupCode = popup ? `
            onEachFeature: function(feature, layer) {
                if (feature.properties) {
                    let content = '${popup}';
                    for (const key in feature.properties) {
                        content = content.replace(new RegExp('{{' + key + '}}', 'g'), feature.properties[key] || '');
                    }
                    layer.bindPopup(content);
                }
            },` : '';

    return `const ${layerVar} = L.geoJSON(${dataJson}, {
            style: function(feature) {
                const baseStyle = ${styleJson};
                if (feature && feature.properties && feature.properties.style) {
                    return { ...baseStyle, ...feature.properties.style };
                }
                return baseStyle;
            },
            pointToLayer: function(feature, latlng) {
                const style = ${styleJson};
                return L.circleMarker(latlng, {
                    radius: style.radius || 8,
                    fillColor: style.fillColor || style.color,
                    color: style.color,
                    weight: style.weight || 2,
                    opacity: style.opacity || 1,
                    fillOpacity: style.fillOpacity || 0.5,
                });
            },${popupCode}
        }).addTo(map);`;
}

/**
 * Generate script for a clustered marker layer
 */
function generateClusterLayerScript(
    layerVar: string,
    dataJson: string,
    styleJson: string,
    popup: string | null
): string {
    const popupCode = popup ? `
                if (feature.properties) {
                    let content = '${popup}';
                    for (const key in feature.properties) {
                        content = content.replace(new RegExp('{{' + key + '}}', 'g'), feature.properties[key] || '');
                    }
                    marker.bindPopup(content);
                }` : '';

    return `// Create marker cluster group
        let ${layerVar};
        if (typeof L.markerClusterGroup !== 'undefined') {
            ${layerVar} = L.markerClusterGroup({
                showCoverageOnHover: false,
                maxClusterRadius: 50,
                spiderfyOnMaxZoom: true,
            });

            const geojsonData = ${dataJson};
            const style = ${styleJson};

            if (geojsonData && geojsonData.features) {
                geojsonData.features.forEach(function(feature) {
                    if (feature.geometry && feature.geometry.type === 'Point') {
                        const coords = feature.geometry.coordinates;
                        const marker = L.circleMarker([coords[1], coords[0]], {
                            radius: style.radius || 8,
                            fillColor: style.fillColor || style.color,
                            color: style.color,
                            weight: style.weight || 2,
                            opacity: style.opacity || 1,
                            fillOpacity: style.fillOpacity || 0.5,
                        });
                        ${popupCode}
                        ${layerVar}.addLayer(marker);
                    }
                });
            }

            map.addLayer(${layerVar});
        } else {
            // Fallback to regular GeoJSON if marker cluster not available
            console.warn('Leaflet.markercluster not loaded. Falling back to regular markers.');
            ${generateGeoJsonLayerScript(layerVar, dataJson, styleJson, popup)}
        }`;
}

/**
 * Generate script for a heatmap layer (simplified version)
 */
function generateHeatmapLayerScript(layerVar: string, dataJson: string): string {
    // Note: Full heatmap requires leaflet.heat plugin
    // This provides a fallback using circle markers with opacity
    return `// Heatmap layer (simplified - for full heatmap, include leaflet.heat)
        const ${layerVar}Data = ${dataJson};
        const ${layerVar} = L.layerGroup();

        if (${layerVar}Data && ${layerVar}Data.features) {
            ${layerVar}Data.features.forEach(function(feature) {
                if (feature.geometry && feature.geometry.type === 'Point') {
                    const coords = feature.geometry.coordinates;
                    const intensity = feature.properties && feature.properties.intensity ? feature.properties.intensity : 0.5;
                    L.circleMarker([coords[1], coords[0]], {
                        radius: 15 * intensity + 5,
                        fillColor: '#ef4444',
                        color: 'transparent',
                        fillOpacity: 0.4 * intensity + 0.2,
                    }).addTo(${layerVar});
                }
            });
        }

        ${layerVar}.addTo(map);`;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Create GeoJSON feature from coordinates
 */
export function createPointFeature(
    lat: number,
    lng: number,
    properties: Record<string, unknown> = {}
): GeoJSON.Feature {
    return {
        type: 'Feature',
        geometry: {
            type: 'Point',
            coordinates: [lng, lat],
        },
        properties,
    };
}

/**
 * Create GeoJSON feature collection from an array of points
 */
export function createFeatureCollection(
    features: GeoJSON.Feature[]
): GeoJSON.FeatureCollection {
    return {
        type: 'FeatureCollection',
        features,
    };
}

/**
 * Calculate bounds for a set of coordinates
 */
export function calculateBounds(
    coordinates: Array<[number, number]>
): [[number, number], [number, number]] {
    if (coordinates.length === 0) {
        return [[0, 0], [0, 0]];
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

    return [[minLat, minLng], [maxLat, maxLng]];
}
