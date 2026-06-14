import * as React from 'react';

/**
 * 시·군 choropleth 지도. 값 없는 구역 dim, 지역명은 호버 툴팁으로만,
 * 구역 위에는 건수 숫자만. viewBox 320×300.
 * 전북·광주·전남 경계 데이터: region-maps.js (window.MIRI_REGION_MAPS).
 */
export interface RegionMapDistrict {
  name: string;
  /** 라벨 앵커(중심 근사). */
  cx: number;
  cy: number;
  /** polygon points 문자열 배열(본체+섬). */
  rings?: string[];
  /** rings 대신 단일 폴리곤. */
  pts?: string;
}
export interface RegionMapData {
  label?: string;
  full?: string;
  districts: RegionMapDistrict[];
}
export interface RegionMapProps {
  map: RegionMapData;
  /** 구역명 → 건수. */
  values?: Record<string, number>;
  /** 건수 → 채움색. 기본: 0 dim · 1 watch · 2 caution · 3+ risk. */
  choro?: (n: number) => string;
  /** viewBox. @default 320×300 */
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}
export function RegionMap(props: RegionMapProps): JSX.Element;
