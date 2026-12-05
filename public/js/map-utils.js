/**
 * 漫游志 ROAMLY — 静态地图投影辅助
 * version: 0.1.2
 */

const TILE_SIZE = 256;

function projectRaw(location, zoom) {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const x = ((Number(location.lng) + 180) / 360) * worldSize;
  const lat = Math.max(-85, Math.min(85, Number(location.lat)));
  const radians = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * worldSize;
  return { x, y };
}

/**
 * 返回某个坐标在静态地图图片中的百分比位置。
 */
export function projectCoordinate(location, center, zoom, width = 600, height = 375) {
  if (
    !location ||
    !center ||
    !Number.isFinite(Number(location.lat)) ||
    !Number.isFinite(Number(location.lng)) ||
    !Number.isFinite(Number(center.lat)) ||
    !Number.isFinite(Number(center.lng))
  ) {
    return null;
  }

  const point = projectRaw(location, zoom);
  const middle = projectRaw(center, zoom);
  const x = ((point.x - middle.x + width / 2) / width) * 100;
  const y = ((point.y - middle.y + height / 2) / height) * 100;

  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y, visible: x > -4 && x < 104 && y > -4 && y < 104 };
}

export function buildMapImageUrl(center, zoom, size = '600*375') {
  if (!center) return '';
  const params = new URLSearchParams({
    lat: String(center.lat),
    lng: String(center.lng),
    zoom: String(zoom),
    size,
  });
  return `/api/map-image?${params.toString()}`;
}

export function amapUri(point) {
  if (!point?.location) return '';
  const position = `${point.location.lng},${point.location.lat}`;
  const params = new URLSearchParams({
    position,
    name: point.name || '旅行地点',
    src: 'roamly',
    coordinate: 'gaode',
    callnative: '0',
  });
  return `https://uri.amap.com/marker?${params.toString()}`;
}
