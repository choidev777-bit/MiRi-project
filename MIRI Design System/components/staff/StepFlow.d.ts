import * as React from 'react';

/**
 * 작업 흐름 단계 바 — 페이지 최상단 중앙 sticky.
 * 상태는 진행중(파랑)/대기(회색) 둘뿐. 초록 완료 상태 없음.
 */
export interface StepFlowProps {
  /** 단계 라벨들. 예: ['금융·케어 선택', 'AI 대본 생성', '저장 → 상담 대기'] */
  steps: string[];
  /** 도달한 단계(1-기준). current 이하 = 진행중, 초과 = 대기. @default 1 */
  current?: number;
  /** 상단 고정 여부. @default true */
  sticky?: boolean;
  style?: React.CSSProperties;
}

export function StepFlow(props: StepFlowProps): JSX.Element;
