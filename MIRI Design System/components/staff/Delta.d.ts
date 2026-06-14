import * as React from 'react';

/**
 * 색 들어간 ▲▼ 변화량. 삼각형이 있는 숫자에는 항상 색을 넣는다 —
 * 악화는 risk red, 개선은 safe green, 0은 ± 회색.
 */
export interface DeltaProps {
  /** 변화량(부호 포함). */
  value: number;
  /** 오르면 좋은 지표인가(매출 등). 위험점수는 false. @default false */
  goodWhenUp?: boolean;
  /** 폰트 크기(px). @default 13 */
  size?: number;
  style?: React.CSSProperties;
}

export function Delta(props: DeltaProps): JSX.Element;
