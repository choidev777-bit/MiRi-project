import * as React from 'react';

/**
 * 신호등 원(traffic-light dot). 직원 콘솔 밀집 영역의 등급/신호 표시.
 * 점은 항상 라벨(또는 자동 aria-label)과 함께 — 색 단독 금지.
 */
export interface SignalDotProps {
  /** 내부 신호 상태. grade가 있으면 생략 가능. */
  state?: 'safe' | 'watch' | 'caution' | 'risk';
  /** 직원 등급 표기 (A 안정 · B 양호 · C 주의 · D 우선 케어). */
  grade?: 'A' | 'B' | 'C' | 'D';
  /** 라벨 텍스트 덮어쓰기. 생략 시 등급/상태명 자동. */
  label?: string;
  /** 점만 표시(라벨은 aria-label/title로). 목록·숫자 옆 등 초밀집용. @default false */
  dotOnly?: boolean;
  /** 점 지름(px). @default 10 */
  size?: number;
  style?: React.CSSProperties;
}

export function SignalDot(props: SignalDotProps): JSX.Element;
