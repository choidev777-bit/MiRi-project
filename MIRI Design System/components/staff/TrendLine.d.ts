import * as React from 'react';

/**
 * 위험점수 추이 라인 — Y축 숫자 없음(기준선만) · X축 월 단위 · 비율 ≈2.2:1.
 * height는 width의 40% 이상 — 납작하면 변화가 안 보인다.
 */
export interface TrendThreshold {
  value: number;
  /** 기준선 라벨 (예: 'D 75'). */
  label?: string;
  tone?: 'safe' | 'watch' | 'caution' | 'risk';
  color?: string;
}
export interface TrendLineProps {
  /** 시점별 값 (왼쪽=과거, 마지막=이번 달). 최소 2개. */
  points: number[];
  /** 라인 색 톤. @default "caution" */
  tone?: 'safe' | 'watch' | 'caution' | 'risk' | 'primary';
  /** 값 스케일 최대치. @default 100 */
  max?: number;
  /** 점선 기준선들 (예: D 75 · C 55). */
  thresholds?: TrendThreshold[];
  /** 차트 아래 오른쪽 캡션 (예: '최근 12개월 · 월 단위'). */
  caption?: string;
  /** viewBox 크기 — 비율 2:1~2.5:1 유지. @default 340×150 */
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}
export function TrendLine(props: TrendLineProps): JSX.Element;
