import * as React from 'react';

/** 등급/구성 분포 도넛 — 가운데 큰 숫자 + 작은 라벨. 범례는 밖에서. */
export interface DonutSegment {
  value: number;
  /** 신호 톤(safe/watch/caution/risk) — color 미지정 시 사용. */
  tone?: 'safe' | 'watch' | 'caution' | 'risk';
  /** 직접 색 지정(토큰 var() 권장). */
  color?: string;
}
export interface DonutChartProps {
  segments: DonutSegment[];
  /** 가운데 숫자. 생략 시 합계. */
  centerValue?: number | string;
  /** 숫자 아래 작은 라벨 (예: '담당 차주'). */
  centerLabel?: string;
  /** 지름(px). 120–170 권장. @default 146 */
  size?: number;
  /** 링 두께. @default 16 */
  thickness?: number;
  style?: React.CSSProperties;
}
export function DonutChart(props: DonutChartProps): JSX.Element;
