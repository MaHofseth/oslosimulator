// Projection shared by the map tools.
// Local frame: metres, x = east, z = south (so it drops straight into three.js).
export const ORIGIN = { lat: 59.9185, lon: 10.728 };
const M_LAT = 111_412; // metres per degree of latitude at ~60N
const M_LON = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180) * 1.00251;

export const project = (lat, lon) => [(lon - ORIGIN.lon) * M_LON, -(lat - ORIGIN.lat) * M_LAT];
export const unproject = (x, z) => [ORIGIN.lat - z / M_LAT, ORIGIN.lon + x / M_LON];

/** Download tiles, about 900 m a side; the key names their south-west corner. */
export const TILE = { lat: 0.008, lon: 0.016 };
export const tileOf = (x, z) => { const [lat, lon] = unproject(x, z); return `${Math.floor(lat / TILE.lat)}_${Math.floor(lon / TILE.lon)}`; };
