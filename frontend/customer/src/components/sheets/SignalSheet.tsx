import { useNavigate } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { getHomeSignal } from '@/api/customer'
import { BottomSheet } from '@/components/miri/BottomSheet'
import { EvidenceChip, type EvidenceChipProps } from '@/components/miri/EvidenceChip'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * 시그널 시트 — 홈 "미리 챙기면 좋은 점" 탭 시 열리는 BottomSheet.
 * 데모 openSignalSheet()와 동일 구성: intro 한 줄 → k/v 행 → 출처·동의·업데이트 칩
 * → HITL 안내("신청 전 직원 확인") → 상담 CTA. 데이터: getHomeSignal().signalSheet.
 */
export interface SignalSheetProps {
  open: boolean
  onClose: () => void
}

/** signalSheet.chips 키 → EvidenceChip kind (라벨은 칩 컴포넌트가 소유) */
const CHIP_KIND: Record<string, EvidenceChipProps['kind']> = {
  '출처': 'source',
  '동의 범위': 'consent',
  '근거': 'evidence',
  '최근 업데이트': 'updated',
  '직원 승인': 'approval',
  '직원 검토': 'review',
}

export default function SignalSheet({ open, onClose }: SignalSheetProps) {
  const navigate = useNavigate()
  const { data } = useAsync(getHomeSignal)
  const sheet = data?.signalSheet

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="이번 주 살펴볼 점"
      description="연결된 데이터를 기준으로 살펴봤어요"
      footer={
        <Button
          fullWidth
          onClick={() => {
            onClose()
            navigate('/consult')
          }}
        >
          상담으로 같이 확인
        </Button>
      }
    >
      {sheet && (
        <>
          <p className="text-[14.5px] leading-[22px] text-miri-ink-soft" style={{ textWrap: 'pretty' }}>
            {sheet.intro}
          </p>

          {/* k/v 행 (데모 .sigrow) */}
          <div>
            {sheet.rows.map((r, i) => (
              <div
                key={r.k}
                className={cn(
                  'flex justify-between gap-3 py-[9px] text-sm',
                  i > 0 && 'border-t border-miri-hairline',
                )}
              >
                <span className="font-semibold text-miri-ink">{r.k}</span>
                <span className="text-right text-miri-ink-soft">{r.v}</span>
              </div>
            ))}
          </div>

          {/* 출처 · 동의 범위 · 최근 업데이트 칩 */}
          <div className="flex flex-wrap gap-[6px]">
            {Object.entries(sheet.chips).map(([k, v]) => (
              <EvidenceChip key={k} kind={CHIP_KIND[k] ?? 'source'}>
                {v}
              </EvidenceChip>
            ))}
          </div>

          {/* HITL — 아무것도 자동으로 결정되지 않는다 */}
          <div className="flex items-center gap-[7px] text-xs text-miri-muted">
            <span aria-hidden="true" className="h-[5px] w-[5px] flex-none rounded-full bg-miri-hairline-strong" />
            신청 전 전북은행 직원이 함께 확인해 드려요.
          </div>
        </>
      )}
    </BottomSheet>
  )
}
