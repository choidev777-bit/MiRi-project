import React from 'react';

/**
 * MIRI SignalDot — 신호등 원. 직원 콘솔의 밀도 높은 곳(목록·테이블 숫자 옆·
 * 카드 헤더)에서 등급/신호를 작게 표시한다. 점은 항상 라벨 또는 aria-label과
 * 함께 — 색만으로 상태를 말하지 않는다(라벨 생략 시 자동 aria-label).
 *
 * state(safe/watch/caution/risk) 또는 grade(A/B/C/D) 중 하나로 지정.
 */
const GRADE_TO_STATE = { A: 'safe', B: 'watch', C: 'caution', D: 'risk' };
const STATE_LABEL = { safe: '안정', watch: '양호', caution: '주의', risk: '우선 케어' };

export function SignalDot({ state, grade, label, dotOnly = false, size = 10, style }) {
  const s = state || GRADE_TO_STATE[grade] || 'safe';
  const text = label !== undefined ? label : (grade ? grade + ' ' + STATE_LABEL[s] : STATE_LABEL[s]);
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: dotOnly ? 0 : '6px',
        fontFamily: 'var(--font-ui)', fontSize: '12.5px', color: 'var(--miri-ink-soft)',
        whiteSpace: 'nowrap', ...style,
      }}
      aria-label={dotOnly ? text : undefined}
      title={dotOnly ? text : undefined}
    >
      <i aria-hidden="true" style={{
        width: size + 'px', height: size + 'px', borderRadius: '999px', flex: 'none',
        background: 'var(--miri-' + (s === 'safe' ? 'safe' : s === 'watch' ? 'watch' : s === 'caution' ? 'caution' : 'risk') + ')',
      }} />
      {!dotOnly && text}
    </span>
  );
}
