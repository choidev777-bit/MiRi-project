/**
 * 고객 케어 홈 (/care) — 시연 메인 화면. 데모 staff-care.app.js 구성 재현:
 * ① 오늘의 케어 현황(도넛 + 우선 케어 헤드라인 + 등급 분포 범례 + 위험 사유 막대)
 * ② 지역별 우선 케어 지도(전북·광주·전남 전환, C·D 차주 region 집계)
 * ③ 고객앱 상담 신청 인박스 ④ 오늘 먼저 볼 고객(필터 + 점수 내림차순 목록)
 * ⑤ 행 클릭 → BorrowerDetailModal. 색은 전부 var(--miri-*) 토큰.
 */
import { useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { CURRENT_RM, getAppRequests, getBorrowers, postAnalyze, postBorrowerStatus } from '@/api/staff'
import type { AnalyzeResponse, AppRequest, BorrowerFilter, BorrowerStatus, BorrowerSummary, Grade } from '@/api/types'
import { ARCHE_LABEL, GRADE_META, STATUS_META } from '@/lib/labels'
import { REGION_GROUP_ORDER, REGION_MAPS } from '@/mock/regionMaps'
import { SignalDot } from '@/components/miri/SignalDot'
import { Delta } from '@/components/miri/Delta'
import { DonutChart } from '@/components/miri/DonutChart'
import { RegionMap } from '@/components/miri/RegionMap'
import { DataTable, type DataTableColumn } from '@/components/forms/DataTable'
import { Button } from '@/components/ui/button'
import BorrowerDetailModal from '@/components/BorrowerDetailModal'
import AnalyzingOverlay from '@/components/AnalyzingOverlay'

const GRADE_LIST: Grade[] = ['A', 'B', 'C', 'D']

/** 고객앱 상담신청 자동 반영 — 케어 홈이 이 주기(ms)마다 조용히 재조회(수동 새로고침 불필요) */
const REQ_POLL_MS = 10000

/** '주목' 필터 — api/staff.ts attn 정의와 동일 (수치 일관성) */
function isAttn(b: BorrowerSummary): boolean {
  return b.grade === 'C' || b.grade === 'D' || b.delta >= 6 || b.status === 'reopen'
}

/** 등급 태그 — 점 + "D 우선 케어" 라벨 (데모 gtag) */
function GradeTag({ grade, big = false }: { grade: Grade; big?: boolean }) {
  return (
    <SignalDot
      grade={grade}
      size={big ? 12 : 10}
      style={{ fontSize: big ? '13px' : '12.5px', fontWeight: big ? 800 : 700, color: 'var(--miri-ink)' }}
    />
  )
}

/** 케이스 상태 — 점 + 라벨 (틴트 배경 금지) */
const STATUS_TONE: Record<BorrowerStatus, { dot: string; text: string }> = {
  new: { dot: 'var(--miri-hairline-strong)', text: 'var(--miri-muted)' },
  confirmed: { dot: 'var(--miri-watch)', text: 'var(--miri-watch-text)' },
  preparing: { dot: 'var(--miri-caution)', text: 'var(--miri-caution-text)' },
  done: { dot: 'var(--miri-safe)', text: 'var(--miri-safe-text)' },
  reopen: { dot: 'var(--miri-risk)', text: 'var(--miri-risk-text)' },
}

function StatusBadge({ status }: { status: BorrowerStatus }) {
  const tone = STATUS_TONE[status]
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: tone.text, whiteSpace: 'nowrap' }}>
      <i aria-hidden="true" style={{ width: '7px', height: '7px', borderRadius: '999px', background: tone.dot, flex: 'none' }} />
      {STATUS_META[status].label}
    </span>
  )
}

const TILE: CSSProperties = {
  background: 'var(--miri-surface)',
  border: '1px solid var(--miri-hairline)',
  borderRadius: 'var(--radius-xl)',
  padding: '14px 22px',
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
}

// DS .pf-col-h — 12px / 800 / ink, sub span 11px / 600 / muted
const COL_H: CSSProperties = {
  fontSize: '12px',
  fontWeight: 800,
  color: 'var(--miri-ink)',
  marginBottom: '7px',
  display: 'flex',
  gap: '7px',
  alignItems: 'baseline',
  letterSpacing: '0.01em',
  whiteSpace: 'nowrap',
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

const FILTERS: Array<[BorrowerFilter, string]> = [
  ['attn', '주목'],
  ['mine', '내 담당'],
  ['all', '전체'],
  ['D', 'D 우선'],
  ['C', 'C 주의'],
  ['B', 'B 양호'],
  ['A', 'A 안정'],
]

export default function Care() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<BorrowerFilter>('attn')
  const [mapIdx, setMapIdx] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  // ── MiRi 분석 연출(시연) ─────────────────────────────────
  // analyzing: 어떤 분석 오버레이가 떠 있는가 (근거 = 상담신청 카드 / table = 표 일괄공개)
  const [analyzing, setAnalyzing] = useState<{ kind: 'evidence'; id: string } | { kind: 'table' } | null>(null)
  const evidenceSeen = useRef<Set<string>>(new Set()) // 차주별 근거 첫 클릭 추적(개별)
  const [tableAnalyzed, setTableAnalyzed] = useState(false) // MiRi 분석하기 완료(최초 1회)
  const [reload, setReload] = useState(0)
  const [toast, setToast] = useState({ msg: '', on: false })
  const [reqPage, setReqPage] = useState(0)
  const [reqExpanded, setReqExpanded] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const borrowers = useAsync(() => getBorrowers(), [reload])
  const requests = useAsync(() => getAppRequests(), [], REQ_POLL_MS)

  const items = useMemo(() => borrowers.data?.items ?? [], [borrowers.data])

  // ── 집계 (🟩 derived — 타일 합계 = 목록 합계) ──────────────
  const cnt = useMemo(() => {
    const c: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0 }
    items.forEach((b) => {
      c[b.grade] += 1
    })
    return c
  }, [items])

  const cdList = useMemo(() => items.filter((b) => b.grade === 'C' || b.grade === 'D'), [items])

  const regionCounts = useMemo(() => {
    const m: Record<string, number> = {}
    cdList.forEach((b) => {
      m[b.region] = (m[b.region] || 0) + 1
    })
    return m
  }, [cdList])

  const reasonRows = useMemo(() => {
    const m: Record<string, number> = {}
    cdList.forEach((b) => {
      const k = ARCHE_LABEL[b.arche] || '기타'
      m[k] = (m[k] || 0) + 1
    })
    return Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
  }, [cdList])
  const reasonMax = Math.max(...reasonRows.map(([, v]) => v), 1)

  const fcount = useMemo<Record<BorrowerFilter, number>>(
    () => ({
      attn: items.filter(isAttn).length,
      mine: items.filter((b) => b.rm === CURRENT_RM).length,
      all: items.length,
      A: cnt.A,
      B: cnt.B,
      C: cnt.C,
      D: cnt.D,
    }),
    [items, cnt],
  )

  const focus = useMemo(() => {
    let r: BorrowerSummary[]
    if (filter === 'mine') r = items.filter((b) => b.rm === CURRENT_RM)
    else if (filter === 'all') r = items.slice()
    else if (filter === 'attn') r = items.filter(isAttn)
    else r = items.filter((b) => b.grade === filter)
    return r.sort((a, b) => b.score - a.score)
  }, [items, filter])

  // ── 지역 지도 (전 권역 실집계 — 차주 region 기반. 백엔드 연결 시 전남도 파생, 광주는 데이터 없어 0) ──
  const code = REGION_GROUP_ORDER[mapIdx]
  const group = REGION_MAPS[code]
  const mapCounts = regionCounts
  const mapActive = group.regions.filter((r) => (mapCounts[r.name] ?? 0) > 0).length
  const mapTotal = group.regions.reduce((s, r) => s + (mapCounts[r.name] ?? 0), 0)
  const goMap = (step: number) => setMapIdx((i) => (i + step + REGION_GROUP_ORDER.length) % REGION_GROUP_ORDER.length)

  // ── 고객앱 상담 신청 (차주 정보 조인, 점수 내림차순) ──────
  const reqList = useMemo(() => {
    const reqs = requests.data?.items ?? []
    const byBorrower = new Map(items.map((b) => [b.id, b]))
    return reqs
      .map((q) => ({ q, b: byBorrower.get(q.borrowerId) }))
      .filter((x): x is { q: AppRequest; b: BorrowerSummary } => !!x.b)
      .sort((x, y) => y.b.score - x.b.score)
  }, [requests.data, items])

  const reqByBorrower = useMemo(() => {
    const m: Record<string, AppRequest> = {}
    ;(requests.data?.items ?? []).forEach((q) => {
      m[q.borrowerId] = q
    })
    return m
  }, [requests.data])

  // 상담 신청 인박스 — 처음엔 첫 3건만 + 더보기 버튼(페이저 없음).
  // 더보기를 누르면 '페이지 모드'로 전환: 6건/페이지 + 하단 페이저(번호+화살표).
  const REQ_PAGE_SIZE = 6
  const REQ_COLLAPSED = 3
  const reqTotalPages = Math.max(1, Math.ceil(reqList.length / REQ_PAGE_SIZE))
  const reqPageSafe = Math.min(reqPage, reqTotalPages - 1)
  const reqPageItems = reqList.slice(reqPageSafe * REQ_PAGE_SIZE, reqPageSafe * REQ_PAGE_SIZE + REQ_PAGE_SIZE)
  // 접힘: 전체 중 첫 3건만 / 펼침(페이지 모드): 현재 페이지(최대 6건)
  const reqVisible = reqExpanded ? reqPageItems : reqList.slice(0, REQ_COLLAPSED)
  const reqHidden = reqList.length - REQ_COLLAPSED // 더보기 +N = 전체 숨김 수
  const reqShowMore = !reqExpanded && reqHidden > 0
  const reqShowPager = reqExpanded && reqTotalPages > 1 // 페이저는 더보기 이후에만
  const goReqPage = (n: number) => {
    setReqPage(Math.max(0, Math.min(n, reqTotalPages - 1)))
  }

  // ── 토스트 · 상태 변경 ─────────────────────────────────────
  const showToast = (msg: string) => {
    setToast({ msg, on: true })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast((t) => ({ ...t, on: false })), 2400)
  }

  const handleStatusChanged = (_id: string, status: BorrowerStatus, name: string) => {
    setReload((n) => n + 1)
    if (status === 'confirmed') showToast(`${name} · 확인 완료`)
  }

  const goPrep = (id: string) => {
    void postBorrowerStatus(id, 'preparing').catch(() => {})
    navigate(`/prep?case=${id}`)
  }

  // ── 분석 핸들러 ────────────────────────────────────────────
  // 상담 신청 카드 클릭 → 근거 팝업. 차주별 첫 클릭만 2초 오버레이, 이후 즉시.
  const openEvidence = (id: string) => {
    if (analyzing) return
    if (evidenceSeen.current.has(id)) setOpenId(id)
    else setAnalyzing({ kind: 'evidence', id })
  }
  // MiRi 분석하기 — 실 백엔드 POST /api/staff/analyze 호출(ML 배치 + 상위 위험 LLM 에이전트
  // 라이브). 오버레이 최소 2초 + API 완료가 모두 충족될 때 표를 공개한다. 백엔드 부재 시
  // postAnalyze의 mock 폴백(2초)이 기존 연출과 동일하게 동작.
  const tableApiDone = useRef(false)
  const tableOverlayMin = useRef(false)
  const analyzeRes = useRef<AnalyzeResponse | null>(null)

  const finishTableAnalysis = () => {
    if (!tableApiDone.current || !tableOverlayMin.current) return
    setTableAnalyzed(true)
    setReload((n) => n + 1) // 재빌드된 패널 기준으로 목록 재조회
    const res = analyzeRes.current
    if (res) {
      const liveCnt = res.live.filter((l) => l.llmLive).length
      // 에이전트가 배치 도구를 실행했으면 에이전트 총평을, 아니면 기존 요약 문구를 띄운다.
      showToast(
        res.agentToolCalled && res.brief?.headline
          ? `AI 에이전트 분석 완료 · ${res.brief.headline}`
          : res.llmEnabled && liveCnt > 0
            ? `MiRi 분석 완료 · ${res.analyzed}명 평가 · AI 진단 ${liveCnt}건 생성`
            : `MiRi 분석 완료 · ${res.analyzed}명 평가`,
      )
    }
    setAnalyzing(null)
  }

  const runTableAnalysis = () => {
    if (analyzing || tableAnalyzed) return
    tableApiDone.current = false
    tableOverlayMin.current = false
    analyzeRes.current = null
    setAnalyzing({ kind: 'table' })
    void postAnalyze().then((res) => {
      analyzeRes.current = res
      tableApiDone.current = true
      finishTableAnalysis()
    })
  }
  // 오버레이 2초 완료 → 근거 팝업은 즉시 공개, 표는 API 완료와 합류 후 공개.
  const handleAnalyzeDone = () => {
    const cur = analyzing
    if (!cur) return
    if (cur.kind === 'evidence') {
      evidenceSeen.current.add(cur.id)
      setOpenId(cur.id)
      setAnalyzing(null)
      return
    }
    tableOverlayMin.current = true
    finishTableAnalysis()
  }

  const initialLoading = borrowers.loading && !borrowers.data
  const tableState = borrowers.error ? 'error' : initialLoading ? 'loading' : focus.length === 0 ? 'empty' : 'default'

  // ── 목록 컬럼 (데모 list-head: 등급 / 고객·사유 / 위험점수 / 추천 케어 / 상태) ──
  const columns = useMemo<DataTableColumn<BorrowerSummary>[]>(
    () => [
      { key: 'grade', label: '등급', width: 134, render: (b) => <GradeTag grade={b.grade} big /> },
      {
        key: 'customer',
        label: '고객 · 사유',
        render: (b) => (
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '9px', minWidth: 0 }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--miri-ink)', flex: 'none' }}>{b.name}</span>
              <span style={{ fontSize: '12px', color: 'var(--miri-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
                {b.owner} 사장님 · {b.region} · {b.biz} · 담당 {b.rm}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '7px', minWidth: 0 }}>
              <span
                style={{
                  flex: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  color: b.grade === 'D' ? 'var(--miri-grade-d-text)' : b.grade === 'C' ? 'var(--miri-grade-c-text)' : 'var(--miri-ink-soft)',
                }}
              >
                {ARCHE_LABEL[b.arche] || '기타'}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--miri-hairline-strong)', flex: 'none' }}>
                ·
              </span>
              <span style={{ fontSize: '12.5px', lineHeight: '18px', color: 'var(--miri-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
                {b.reasonLead}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'score',
        label: '위험점수',
        align: 'center',
        width: 96,
        // 분석 전엔 '-' 하이픈 — MiRi 분석하기 후 일괄 공개.
        render: (b) =>
          tableAnalyzed ? (
            <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
              <span style={{ fontFamily: 'var(--font-number)', fontSize: '20px', fontWeight: 700, lineHeight: 1.1, color: 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>
                {b.score}
              </span>
              <Delta value={b.delta} size={12} />
            </span>
          ) : (
            <span style={{ color: 'var(--miri-muted)' }}>-</span>
          ),
      },
      {
        key: 'action',
        label: '추천 케어',
        width: 130,
        render: (b) =>
          tableAnalyzed ? (
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--miri-primary)' }}>{b.action.label}</span>
          ) : (
            <span style={{ color: 'var(--miri-muted)' }}>-</span>
          ),
      },
      { key: 'status', label: '상태', width: 110, render: (b) => <StatusBadge status={b.status} /> },
    ],
    [tableAnalyzed],
  )

  return (
    <section className="flex flex-col gap-5">
      <header>
        <h1 className="miri-h1">고객 케어 홈</h1>
        <p className="miri-body-sm mt-2 max-w-[720px]" style={{ wordBreak: 'keep-all' }}>
          담당 차주 전체를 한눈에 보고, 오늘 먼저 볼 고객을 추려 상세 근거를 확인하세요. 모든 연락·지원은 직원 검토 후 진행됩니다.
        </p>
      </header>

      {/* ── ① 오늘의 케어 현황 + ② 지역별 우선 케어 ─────────── */}
      <div className="grid items-stretch gap-[18px] xl:grid-cols-[1.25fr_1fr]">
        <section style={TILE} aria-label="오늘의 케어 현황" data-tour="care-status">
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--miri-ink)', display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '11px', whiteSpace: 'nowrap' }}>
            오늘의 케어 현황
            <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--miri-muted)', marginLeft: 'auto' }}>담당 {items.length}곳</span>
          </div>

          {initialLoading ? (
            <div aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px 0' }}>
              <span style={skel('60%', 16)} />
              <span style={skel('100%', 96)} />
              <span style={skel('45%', 16)} />
            </div>
          ) : (
            // DS .pf-2x2 — grid-template-columns: auto 1fr; gap: 0 28px; align-items: stretch
            <div className="grid flex-1 grid-cols-1 gap-x-[28px] sm:grid-cols-[auto_1fr]" style={{ alignItems: 'stretch' }}>
              {/* ── 좌측 컬럼(.pf-left): 도넛 + 이번 주 우선 케어 — 세로 중앙 정렬, 칸막이 없이 gap 10px ── */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', minWidth: '184px' }}>
                {/* 도넛: 담당 N곳 + A~D 분포 세그먼트 (.pf-q-donut, svg 178px) */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <DonutChart
                    segments={GRADE_LIST.map((g) => ({ value: cnt[g], color: GRADE_META[g].color }))}
                    centerValue={items.length}
                    centerLabel="담당 차주"
                    size={178}
                  />
                </div>
                {/* 이번 주 우선 케어 C/D 헤드라인 (.pf-q-head — flex, gap 11px, 중앙 정렬) */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '11px' }}>
                  <span style={{ fontFamily: 'var(--font-number)', fontSize: '38px', fontWeight: 800, color: 'var(--miri-ink)', lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                    {cnt.C + cnt.D}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--miri-ink-soft)', lineHeight: '17px' }}>
                    이번 주
                    <br />
                    우선 케어
                    <span style={{ display: 'flex', gap: '12px', marginTop: '5px', fontSize: '12px', fontWeight: 600, color: 'var(--miri-muted)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', lineHeight: 1 }}>
                        <i aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: 'var(--miri-grade-d)' }} />D {cnt.D}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', lineHeight: 1 }}>
                        <i aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '999px', background: 'var(--miri-grade-c)' }} />C {cnt.C}
                      </span>
                    </span>
                  </span>
                </div>
              </div>

              {/* ── 우측 컬럼(.pf-right): 등급 분포(상) + 주요 위험 사유(하) — 세로 중앙, gap 18px ── */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '18px' }}>
                {/* 등급 분포 범례 (점 + 라벨 + 건수) */}
                <div>
                  <div style={COL_H}>등급 분포</div>
                  {/* DS .pf-legend / .pf-leg-row — 13px, color: ink */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {GRADE_LIST.map((g) => (
                      <span key={g} style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '15px', fontSize: '13px', color: 'var(--miri-ink)', whiteSpace: 'nowrap' }}>
                        <i aria-hidden="true" style={{ width: '10px', height: '10px', borderRadius: '3px', background: GRADE_META[g].color, flex: 'none' }} />
                        {g} {GRADE_META[g].label}
                        <b style={{ marginLeft: 'auto', fontWeight: 700, color: 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums', paddingLeft: '10px' }}>{cnt[g]}</b>
                      </span>
                    ))}
                  </div>
                </div>
                {/* 주요 위험 사유 막대 (채움 = 차트 용도) */}
                <div>
                  {/* DS .pf-col-h span — 11px / 600 / muted */}
                  <div style={COL_H}>
                    주요 위험 사유 <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--miri-muted)' }}>C·D</span>
                  </div>
                  {/* DS .pf-reasons .rzn-row — grid auto minmax(40px,1fr) 18px, gap 10px, min-height 15px */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {reasonRows.map(([k, v]) => (
                      <div key={k} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(40px, 1fr) 18px', alignItems: 'center', gap: '10px', minHeight: '15px' }}>
                        <span style={{ fontSize: '12.5px', color: 'var(--miri-ink-soft)', whiteSpace: 'nowrap' }}>{k}</span>
                        <span style={{ height: '8px', borderRadius: '3px', background: 'var(--miri-surface-cool)', overflow: 'hidden' }}>
                          <span style={{ display: 'block', height: '100%', borderRadius: '3px', width: `${(v / reasonMax) * 100}%`, background: 'var(--miri-caution)' }} />
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--miri-ink)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <section style={{ ...TILE, paddingBottom: '10px', minHeight: '204px' }} aria-label="지역별 현황 지도">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', minHeight: '22px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--miri-ink)', whiteSpace: 'nowrap' }}>지역별 현황</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1px' }}>
              <button
                type="button"
                className="miri-focusable"
                aria-label="이전 지역"
                onClick={() => goMap(-1)}
                style={{ width: '22px', height: '22px', display: 'grid', placeItems: 'center', border: 0, background: 'none', borderRadius: 'var(--radius-sm)', color: 'var(--miri-ink-soft)', cursor: 'pointer' }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--miri-ink)', minWidth: '30px', textAlign: 'center', letterSpacing: '-0.01em' }}>{group.label}</span>
              <button
                type="button"
                className="miri-focusable"
                aria-label="다음 지역"
                onClick={() => goMap(1)}
                style={{ width: '22px', height: '22px', display: 'grid', placeItems: 'center', border: 0, background: 'none', borderRadius: 'var(--radius-sm)', color: 'var(--miri-ink-soft)', cursor: 'pointer' }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
            <RegionMap group={group} counts={mapCounts} title={group.full} style={{ maxWidth: '246px', margin: '0 auto', overflow: 'visible' }} />
            <div style={{ fontSize: '11.5px', color: 'var(--miri-muted)', marginTop: '7px', textAlign: 'center', whiteSpace: 'nowrap' }}>
              우선 <b style={{ color: 'var(--miri-ink)', fontWeight: 700 }}>{mapActive}</b>개 구역 · {mapTotal}건
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '7px', fontSize: '11px', color: 'var(--miri-muted)', justifyContent: 'center' }}>
            {(
              [
                ['0', 'var(--miri-surface-cool)', true],
                ['1', 'var(--miri-watch)', false],
                ['2', 'var(--miri-caution)', false],
                ['3+', 'var(--miri-risk)', false],
              ] as const
            ).map(([label, color, dim]) => (
              <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <i aria-hidden="true" style={{ width: '10px', height: '10px', borderRadius: '3px', background: color, border: dim ? '1px solid var(--miri-hairline)' : 0 }} />
                {label}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* ── ③ 고객앱에서 들어온 상담 신청 ───────────────────── */}
      {reqList.length > 0 && (
        <section aria-label="고객앱에서 들어온 상담 신청" data-tour="care-inbox">
          {/* 데모 .appreq — 흰 박스 + 파랑 1px 테두리(14px radius) 컨테이너 */}
          <div style={{ background: 'var(--miri-surface)', border: '1px solid var(--miri-primary)', borderRadius: '14px', padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '13px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, color: 'var(--miri-ink)' }}>
              <span aria-hidden="true" style={{ width: '24px', height: '24px', display: 'grid', placeItems: 'center', color: 'var(--miri-primary)', flex: 'none' }}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                  <path d="M11 18.5h2" />
                </svg>
              </span>
              고객앱에서 들어온 상담 신청
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--miri-primary)' }}>{reqList.length}건</span>
            </span>
            <span style={{ fontSize: '12px', color: 'var(--miri-muted)' }}>고객이 직접 신청했어요 · 바로 상담을 준비하세요</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            {reqVisible.map(({ q, b }) => (
              // 카드 자체가 '근거 보기' 트리거 — 클릭 시 차주별 첫 회만 분석 오버레이 → 근거 팝업.
              <article
                key={b.id}
                role="button"
                tabIndex={0}
                aria-label={`${b.name} 상담 신청 — 근거 보기`}
                onClick={() => openEvidence(b.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    openEvidence(b.id)
                  }
                }}
                className="miri-focusable cursor-pointer border border-miri-hairline transition-colors hover:border-miri-primary"
                style={{ borderRadius: 'var(--radius-xl)', padding: '13px 15px', background: 'var(--miri-surface-cool)', display: 'flex', flexDirection: 'column', gap: '6px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <GradeTag grade={b.grade} big />
                  <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--miri-muted)', whiteSpace: 'nowrap' }}>{q.at}</span>
                </div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--miri-ink)' }}>{b.name}</div>
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--miri-ink-soft)' }}>{q.topic}</div>
                <div style={{ fontSize: '12.5px', lineHeight: '18px', color: 'var(--miri-muted)', wordBreak: 'keep-all' }}>“{q.msg}”</div>
                {/* 근거 보기는 카드 클릭으로 대체 — 버튼 행엔 상담 준비만(전체 폭). 클릭 버블링 차단. */}
                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '5px' }}>
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={(e) => {
                      e.stopPropagation()
                      goPrep(b.id)
                    }}
                  >
                    상담 준비 →
                  </Button>
                </div>
              </article>
            ))}
            </div>

            {reqShowMore && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '12px' }}>
                <button
                  type="button"
                  className="miri-focusable"
                  onClick={() => setReqExpanded(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontFamily: 'var(--font-ui)', cursor: 'pointer', border: '1px solid var(--miri-hairline-strong)', background: 'var(--miri-surface)', color: 'var(--miri-ink-soft)', padding: '8px 16px', borderRadius: 'var(--radius-pill)', fontSize: '12.5px', fontWeight: 700 }}
                >
                  더보기 <span style={{ color: 'var(--miri-muted)', fontWeight: 600 }}>+{reqHidden}</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </button>
              </div>
            )}

            {reqShowPager && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--miri-hairline)' }}>
                <button
                  type="button"
                  className="miri-focusable"
                  aria-label="이전 페이지"
                  disabled={reqPageSafe === 0}
                  onClick={() => goReqPage(reqPageSafe - 1)}
                  style={{ width: '28px', height: '28px', display: 'grid', placeItems: 'center', border: '1px solid var(--miri-hairline-strong)', background: 'var(--miri-surface)', borderRadius: 'var(--radius-sm)', color: 'var(--miri-ink-soft)', cursor: reqPageSafe === 0 ? 'default' : 'pointer', opacity: reqPageSafe === 0 ? 0.4 : 1 }}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
                </button>
                {Array.from({ length: reqTotalPages }, (_, i) => {
                  const on = i === reqPageSafe
                  return (
                    <button
                      key={i}
                      type="button"
                      className="miri-focusable"
                      aria-label={`${i + 1}페이지`}
                      aria-current={on ? 'page' : undefined}
                      onClick={() => goReqPage(i)}
                      style={{ minWidth: '28px', height: '28px', padding: '0 8px', border: on ? '1px solid var(--miri-primary)' : '1px solid transparent', background: on ? 'var(--miri-primary)' : 'transparent', color: on ? 'var(--miri-on-dark)' : 'var(--miri-ink-soft)', borderRadius: 'var(--radius-sm)', fontSize: '12.5px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', cursor: 'pointer' }}
                    >
                      {i + 1}
                    </button>
                  )
                })}
                <button
                  type="button"
                  className="miri-focusable"
                  aria-label="다음 페이지"
                  disabled={reqPageSafe === reqTotalPages - 1}
                  onClick={() => goReqPage(reqPageSafe + 1)}
                  style={{ width: '28px', height: '28px', display: 'grid', placeItems: 'center', border: '1px solid var(--miri-hairline-strong)', background: 'var(--miri-surface)', borderRadius: 'var(--radius-sm)', color: 'var(--miri-ink-soft)', cursor: reqPageSafe === reqTotalPages - 1 ? 'default' : 'pointer', opacity: reqPageSafe === reqTotalPages - 1 ? 0.4 : 1 }}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── ④ 오늘 먼저 볼 고객 ─────────────────────────────── */}
      <section aria-label="오늘 먼저 볼 고객" data-tour="care-queue">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '11px', marginBottom: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, letterSpacing: '-0.01em', color: 'var(--miri-ink)' }}>오늘 먼저 볼 고객</h2>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--miri-muted)' }}>{focus.length}곳</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '13px' }}>
          {FILTERS.map(([key, label]) => {
            const on = filter === key
            return (
              <button
                key={key}
                type="button"
                className="miri-focusable"
                aria-pressed={on}
                onClick={() => setFilter(key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontFamily: 'var(--font-ui)',
                  cursor: 'pointer',
                  border: `1px solid ${on ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)'}`,
                  background: on ? 'var(--miri-primary)' : 'var(--miri-surface)',
                  color: on ? 'var(--miri-on-dark)' : 'var(--miri-ink-soft)',
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '13px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  transition: 'background .12s ease, color .12s ease, border-color .12s ease',
                }}
              >
                {label}
                <span style={{ fontSize: '12px', fontWeight: 700, color: on ? 'var(--miri-on-dark-soft)' : 'var(--miri-muted)', fontVariantNumeric: 'tabular-nums' }}>
                  {fcount[key]}
                </span>
              </button>
            )
          })}
          {/* MiRi 분석하기 — 필터 칩과 같은 줄, 우측 정렬. 최초 1회 클릭 시 백엔드 분석
              (ML 배치 + LLM 에이전트 라이브)을 실행하고 완료 후 위험점수·추천 케어 일괄 공개. */}
          <Button variant="primary" size="sm" onClick={runTableAnalysis} disabled={tableAnalyzed || analyzing !== null} style={{ marginLeft: 'auto' }}>
            {tableAnalyzed ? '분석 완료' : 'MiRi 분석하기'}
          </Button>
        </div>

        <DataTable<BorrowerSummary>
          columns={columns}
          rows={focus}
          getRowId={(b) => b.id}
          onRowClick={(b) => setOpenId(b.id)}
          state={tableState}
          emptyText="해당 조건의 차주가 없어요."
          errorText="차주 목록을 불러오지 못했어요"
          onRetry={() => setReload((n) => n + 1)}
          skeletonRows={6}
        />

        <div style={{ display: 'flex', gap: '9px', marginTop: '16px', fontSize: '12px', lineHeight: '18px', color: 'var(--miri-muted)', wordBreak: 'keep-all' }}>
          <span aria-hidden="true" style={{ width: '6px', height: '6px', borderRadius: '999px', background: 'var(--miri-hairline-strong)', flex: 'none', marginTop: '6px' }} />
          위험점수는 매출·정산·상권·금융행태 변화 기반의 업무 보조 지표이며 자동 판정이 아닙니다. 행을 누르면 근거와 케어 액션이 열립니다.
        </div>
      </section>

      {/* ── ⑤ 차주 상세 모달 ────────────────────────────────── */}
      <BorrowerDetailModal
        open={openId !== null}
        borrowerId={openId}
        appRequest={openId ? reqByBorrower[openId] : undefined}
        onClose={() => setOpenId(null)}
        onStatusChanged={handleStatusChanged}
      />

      {/* ── MiRi 분석 중 오버레이 — 근거 팝업은 2초 연출, 표 분석은 백엔드 완료까지 유지 ── */}
      {analyzing !== null && <AnalyzingOverlay onDone={handleAnalyzeDone} />}

      {/* 토스트 (확인 완료 피드백) */}
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          left: '50%',
          bottom: '28px',
          transform: toast.on ? 'translate(-50%, 0)' : 'translate(-50%, 14px)',
          background: 'var(--miri-dashboard-navy)',
          color: 'var(--miri-on-dark)',
          fontFamily: 'var(--font-ui)',
          fontSize: '13px',
          fontWeight: 600,
          padding: '11px 18px',
          borderRadius: 'var(--radius-pill)',
          boxShadow: 'var(--shadow-float)',
          opacity: toast.on ? 1 : 0,
          pointerEvents: 'none',
          transition: 'opacity .2s ease, transform .2s ease',
          zIndex: 2000,
        }}
      >
        {toast.msg}
      </div>
    </section>
  )
}
