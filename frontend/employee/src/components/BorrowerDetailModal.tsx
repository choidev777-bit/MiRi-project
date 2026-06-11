/**
 * BorrowerDetailModal — 차주 상세(케어 홈 행 클릭 시 중앙 모달).
 * 데모 staff-care.app.js DetailModal 구성 재현: 앱 상담신청 배너 → AI 해석(EvidenceChip 동반)
 * → 좌(위험점수·전망·12개월 추이·근거) / 우(맞춤 금융지원·SHAP Top5·직원 코멘트).
 * 푸터: 확인 완료(postBorrowerStatus) · 상담 준비로 →(/prep?case=).
 * 색은 전부 var(--miri-*) 토큰 — 신호색 틴트 배경 금지(차트 채움만 허용).
 */
import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getBorrower, postBorrowerStatus } from '@/api/staff'
import type {
  AppRequest,
  BorrowerStatus,
  EvidenceRow,
  FinanceType,
  Grade,
  ShapFactor,
} from '@/api/types'
import { GRADE_META, TYPE_LABEL } from '@/lib/labels'
import { Modal } from '@/components/forms/Modal'
import { Button } from '@/components/ui/button'
import { SignalDot, type SignalState } from '@/components/miri/SignalDot'
import { Delta } from '@/components/miri/Delta'
import { TrendLine } from '@/components/miri/TrendLine'
import { EvidenceChip } from '@/components/miri/EvidenceChip'

const GRADE_TO_STATE: Record<Grade, SignalState> = { A: 'safe', B: 'watch', C: 'caution', D: 'risk' }

/** 금융지원 타입 점 색 (데모: loan=B앰버 · gov=A초록 · extend=C주황 · restart=D빨강) */
const TYPE_DOT: Record<FinanceType, string> = {
  loan: 'var(--miri-watch)',
  gov: 'var(--miri-safe)',
  extend: 'var(--miri-caution)',
  restart: 'var(--miri-risk)',
}

function skel(w: number | string, h: number): CSSProperties {
  return {
    display: 'block',
    width: typeof w === 'number' ? `${w}px` : w,
    height: `${h}px`,
    borderRadius: '4px',
    background: 'linear-gradient(90deg, var(--miri-surface-cool), var(--miri-hairline), var(--miri-surface-cool))',
    backgroundSize: '200% 100%',
    animation: 'miri-skel 1.2s ease-in-out infinite',
  }
}

/** 섹션 레이블 (모달 내 m-l 대응) */
function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        fontSize: '13px',
        fontWeight: 700,
        color: 'var(--miri-ink)',
        marginBottom: '11px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      {children}
    </div>
  )
}

/** 근거 카테고리 블록 (매출/상권/금융행태) — [지표, 값, 출처] 중 지표·값 노출 */
function EvGroup({ cat, rows, first = false }: { cat: string; rows: EvidenceRow[]; first?: boolean }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '58px 1fr',
        gap: '12px',
        padding: first ? '2px 0 11px' : '11px 0',
        borderTop: first ? 0 : '1px solid var(--miri-hairline)',
      }}
    >
      <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--miri-ink)', paddingTop: '1px' }}>{cat}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
        {rows.map((r, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ fontSize: '12.5px', color: 'var(--miri-muted)' }}>{r[0]}</span>
            <span
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: 'var(--miri-ink)',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
                textAlign: 'right',
              }}
            >
              {r[1]}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** SHAP 상위 요인 가로 막대 — 채움은 차트 용도 신호색(솔리드) */
function ShapBars({ items }: { items: ShapFactor[] }) {
  const max = Math.max(...items.map((d) => d.impact), 1)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {items.map((d, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 84px 42px', alignItems: 'center', gap: '11px' }}>
          <span style={{ fontSize: '13px', color: 'var(--miri-ink)' }}>{d.name}</span>
          <span style={{ height: '8px', borderRadius: '3px', background: 'var(--miri-surface-cool)', overflow: 'hidden' }}>
            <span
              style={{
                display: 'block',
                height: '100%',
                borderRadius: '3px',
                width: `${(d.impact / max) * 100}%`,
                background: d.dir === 'down' ? 'var(--miri-safe)' : 'var(--miri-caution)',
              }}
            />
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              textAlign: 'right',
              fontVariantNumeric: 'tabular-nums',
              color: d.dir === 'down' ? 'var(--miri-safe-text)' : 'var(--miri-caution-text)',
            }}
          >
            {d.dir === 'down' ? '보호' : `+${d.impact}`}
          </span>
        </div>
      ))}
    </div>
  )
}

export interface BorrowerDetailModalProps {
  open: boolean
  borrowerId: string | null
  /** 해당 차주의 고객앱 상담 신청(있으면 상단 배너 노출) */
  appRequest?: AppRequest
  onClose: () => void
  /** 상태 변경 성공 후 호출 — 목록 갱신·토스트용 */
  onStatusChanged?: (id: string, status: BorrowerStatus, name: string) => void
}

export function BorrowerDetailModal({ open, borrowerId, appRequest, onClose, onStatusChanged }: BorrowerDetailModalProps) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  // 코멘트는 차주 id별로 보관 (데모 동작 — 차주 전환 시에도 입력 유지)
  const [comments, setComments] = useState<Record<string, string>>({})
  const comment = (borrowerId && comments[borrowerId]) || ''
  const setComment = (v: string) => {
    if (borrowerId) setComments((c) => ({ ...c, [borrowerId]: v }))
  }

  const { data: detail, loading } = useAsync(
    () => (borrowerId ? getBorrower(borrowerId) : Promise.resolve(null)),
    [borrowerId],
  )

  const handleConfirm = async () => {
    if (!detail) return
    setConfirming(true)
    try {
      await postBorrowerStatus(detail.id, 'confirmed')
      onStatusChanged?.(detail.id, 'confirmed', detail.name)
    } finally {
      setConfirming(false)
    }
  }

  const handlePrep = () => {
    if (!detail) return
    // 데모 흐름: 상담 준비로 넘어가며 상태를 '상담 준비중'으로 (실패해도 이동은 진행)
    void postBorrowerStatus(detail.id, 'preparing').catch(() => {})
    navigate(`/prep?case=${detail.id}`)
  }

  const gm = detail ? GRADE_META[detail.grade] : null
  const sources = detail
    ? Array.from(
        new Set([...detail.evidence.sales, ...detail.evidence.market, ...detail.evidence.finance].map((r) => r[2])),
      )
    : []

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={
        detail ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {detail.name}
            <SignalDot grade={detail.grade} size={12} style={{ fontSize: '13px', fontWeight: 800, color: 'var(--miri-ink)' }} />
          </span>
        ) : (
          '차주 상세'
        )
      }
      description={detail ? `${detail.owner} 사장님 · ${detail.store} · ${detail.biz} · 담당 ${detail.rm}` : undefined}
      footer={
        detail ? (
          <>
            <span
              style={{
                marginRight: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                fontSize: '12px',
                color: 'var(--miri-muted)',
              }}
            >
              <i
                aria-hidden="true"
                style={{ width: '5px', height: '5px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none' }}
              />
              고객 승인 전 자동 발송되지 않습니다
            </span>
            <Button variant="secondary" size="md" loading={confirming} onClick={handleConfirm}>
              확인 완료
            </Button>
            <Button variant="primary" size="md" onClick={handlePrep}>
              상담 준비로 →
            </Button>
          </>
        ) : undefined
      }
    >
      {loading && (
        <div aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '6px 0 10px' }}>
          <span style={skel(280, 18)} />
          <span style={skel('100%', 64)} />
          <span style={skel('100%', 140)} />
          <span style={skel('72%', 16)} />
        </div>
      )}

      {!loading && !detail && (
        <p style={{ margin: 0, padding: '24px 0', textAlign: 'center', fontSize: '13.5px', color: 'var(--miri-muted)' }}>
          차주 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      )}

      {!loading && detail && gm && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {appRequest && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '11px',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--miri-primary)',
                background: 'var(--miri-surface)',
              }}
            >
              <span
                aria-hidden="true"
                style={{ width: '26px', height: '26px', display: 'grid', placeItems: 'center', color: 'var(--miri-primary)', flex: 'none' }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                  <path d="M11 18.5h2" />
                </svg>
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13px', color: 'var(--miri-ink)' }}>
                  <b style={{ fontWeight: 700, color: 'var(--miri-primary)' }}>고객앱에서 상담 신청</b> · {appRequest.at} ·{' '}
                  {appRequest.topic}
                </div>
                <div style={{ fontSize: '12.5px', lineHeight: '18px', color: 'var(--miri-ink-soft)', marginTop: '3px', wordBreak: 'keep-all' }}>
                  “{appRequest.msg}”
                </div>
              </div>
            </div>
          )}

          {/* AI 해석 — EvidenceChip(출처·동의 범위·업데이트·검토) 동반 */}
          <div
            style={{
              border: '1px solid var(--miri-hairline)',
              borderRadius: 'var(--radius-lg)',
              padding: '15px 18px',
              background: 'var(--miri-surface-cool)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  color: 'var(--miri-on-dark)',
                  background: 'var(--miri-primary)',
                  padding: '3px 9px',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                AI 해석
              </span>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--miri-ink-soft)' }}>
                {gm.care} · 예상 위험 {detail.horizon}
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '15px', lineHeight: '23px', color: 'var(--miri-ink)', wordBreak: 'keep-all' }}>{detail.ai}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
              <EvidenceChip kind="source">카드매출 · 정산 · 상권 · 금융행태</EvidenceChip>
              <EvidenceChip kind="consent">고객 동의 범위 내 데이터</EvidenceChip>
              <EvidenceChip kind="updated">오늘 09:00</EvidenceChip>
              <EvidenceChip kind="review">발송 전 직원 검토 필수</EvidenceChip>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* ── 좌측: 점수 · 전망 · 추이 · 사유 · 근거 ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  padding: '14px 16px',
                  background: 'var(--miri-surface-cool)',
                  borderRadius: 'var(--radius-lg)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '9px' }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-number)',
                      fontSize: '34px',
                      fontWeight: 800,
                      lineHeight: 1,
                      color: 'var(--miri-ink)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {detail.score}
                  </span>
                  <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '1px' }}>
                    <Delta value={detail.delta} size={15} />
                    <span style={{ fontSize: '10.5px', color: 'var(--miri-muted)' }}>최근 1개월</span>
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '18px', marginLeft: 'auto' }}>
                  {(
                    [
                      ['3개월', detail.forecast.m3],
                      ['6개월', detail.forecast.m6],
                      ['12개월', detail.forecast.m12],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} style={{ textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: 'var(--miri-muted)', display: 'block', marginBottom: '3px' }}>{k}</span>
                      <span style={{ fontSize: '17px', fontWeight: 700, color: 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>최근 12개월 위험점수 추이</SectionLabel>
                <TrendLine
                  points={detail.trend}
                  tone={GRADE_TO_STATE[detail.grade]}
                  thresholds={[
                    { value: 75, label: 'D 75', tone: 'risk' },
                    { value: 55, label: 'C 55', tone: 'caution' },
                  ]}
                  caption="최근 12개월 · 월 단위"
                />
              </div>

              <div>
                <SectionLabel>주요 사유</SectionLabel>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  {detail.reasons.map((r, i) => (
                    <li
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '9px',
                        fontSize: '13.5px',
                        lineHeight: '20px',
                        color: 'var(--miri-ink)',
                        wordBreak: 'keep-all',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{ width: '5px', height: '5px', borderRadius: '999px', background: gm.color, flex: 'none', marginTop: '8px' }}
                      />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <SectionLabel>근거</SectionLabel>
                <EvGroup cat="매출" rows={detail.evidence.sales} first />
                <EvGroup cat="상권" rows={detail.evidence.market} />
                <EvGroup cat="금융행태" rows={detail.evidence.finance} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                  <EvidenceChip kind="source">{sources.slice(0, 4).join(' · ')}</EvidenceChip>
                  <EvidenceChip kind="consent">고객 동의 범위 내 데이터</EvidenceChip>
                </div>
              </div>
            </div>

            {/* ── 우측: 금융지원 제안 · SHAP · 직원 코멘트 ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
              {detail.finance.length > 0 && (
                <div>
                  <SectionLabel>
                    맞춤 금융지원 제안 <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--miri-primary)' }}>미리 추천</span>
                  </SectionLabel>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {detail.finance.map((r) => (
                      <div
                        key={r.key}
                        style={{
                          display: 'flex',
                          gap: '10px',
                          border: `1px solid ${r.lead ? 'var(--miri-primary)' : 'var(--miri-hairline)'}`,
                          borderRadius: 'var(--radius-md)',
                          padding: '11px 13px',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '11px',
                            fontWeight: 700,
                            color: 'var(--miri-muted)',
                            whiteSpace: 'nowrap',
                            flex: 'none',
                            marginTop: '2px',
                            alignSelf: 'flex-start',
                          }}
                        >
                          <i
                            aria-hidden="true"
                            style={{ width: '8px', height: '8px', borderRadius: '999px', background: TYPE_DOT[r.type], flex: 'none' }}
                          />
                          {TYPE_LABEL[r.type]}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--miri-ink)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                            {r.title}
                            {r.lead && <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--miri-primary)' }}>우선</span>}
                          </div>
                          <div style={{ fontSize: '12px', lineHeight: '17px', color: 'var(--miri-muted)', marginTop: '3px', wordBreak: 'keep-all' }}>
                            {r.reason}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <SectionLabel>
                  위험 요인 Top 5 <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--miri-muted)' }}>SHAP</span>
                </SectionLabel>
                <ShapBars items={detail.shap} />
              </div>

              <div>
                <SectionLabel>직원 코멘트</SectionLabel>
                <textarea
                  className="miri-focusable"
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="예: 결제 집중 구간 확인 후 상환일 조정안 우선 제시."
                  style={{
                    width: '100%',
                    fontFamily: 'var(--font-ui)',
                    fontSize: '13.5px',
                    lineHeight: '20px',
                    color: 'var(--miri-ink)',
                    border: '1px solid var(--miri-hairline-strong)',
                    borderRadius: 'var(--radius-md)',
                    padding: '11px 13px',
                    resize: 'vertical',
                    background: 'var(--miri-surface)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default BorrowerDetailModal
