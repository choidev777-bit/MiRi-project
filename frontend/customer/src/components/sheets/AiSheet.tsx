import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomSheet } from '@/components/miri/BottomSheet'
import { EvidenceChip } from '@/components/miri/EvidenceChip'
import { Button } from '@/components/ui/button'
import { postAssistant } from '@/api/customer'
import { ASSISTANT_FAQ } from '@/mock/fixtures'
import type { AssistantContext, AssistantCta } from '@/api/types'

/**
 * 미리 도우미 시트 — FAB(✦)에서 열리는 BottomSheet 기반 대화 표면.
 * 데모 HTML openAI()/aiAsk() 재현: 컨텍스트별 추천 질문(qbtn) → 답변 카드(.ans)
 * + 확인한 근거(EvidenceChip) + 딥링크 CTA. 자유 질문 입력은 footer에 고정.
 * 대화는 세션 내 누적(컴포넌트는 레이아웃에 상주 — 닫아도 유지), AI 답변에는 항상 근거 동반.
 */

interface ChatItem {
  id: number
  q: string
  answer?: string
  evidence?: string
  cta?: AssistantCta
  /** 답변 대기 중 (.miri-spin) */
  pending: boolean
  /** 응답 실패 — 코칭 톤 안내만 표시(근거·CTA 없음) */
  failed?: boolean
}

export interface AiSheetProps {
  open: boolean
  onClose: () => void
  /** 현재 라우트에서 파생된 도우미 컨텍스트 */
  context: AssistantContext
}

export default function AiSheet({ open, onClose, context }: AiSheetProps) {
  const navigate = useNavigate()
  const inputId = React.useId()
  const idRef = React.useRef(0)
  const endRef = React.useRef<HTMLDivElement>(null)
  const [chat, setChat] = React.useState<ChatItem[]>([])
  const [input, setInput] = React.useState('')

  const busy = chat.some((c) => c.pending)
  const faq = ASSISTANT_FAQ[context] ?? ASSISTANT_FAQ.home

  // 새 질문·답변이 쌓이면 항상 마지막 말풍선이 보이도록 스크롤
  React.useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [open, chat])

  // 창을 닫으면 대화 내역·입력을 초기화 — 다시 열면 처음부터 시작한다.
  React.useEffect(() => {
    if (!open) {
      setChat([])
      setInput('')
    }
  }, [open])

  const ask = (question: string) => {
    const q = question.trim()
    if (!q || busy) return
    const id = ++idRef.current
    setChat((prev) => [...prev, { id, q, pending: true }])
    setInput('')
    postAssistant({ context, question: q })
      .then((res) =>
        setChat((prev) =>
          prev.map((c) =>
            c.id === id
              ? { ...c, pending: false, answer: res.answer, evidence: res.evidence, cta: res.cta }
              : c,
          ),
        ),
      )
      .catch(() =>
        setChat((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  pending: false,
                  failed: true,
                  answer: '지금은 답변을 가져오지 못했어요. 잠시 후 다시 물어봐 주세요.',
                }
              : c,
          ),
        ),
      )
  }

  const goCta = (cta: AssistantCta) => {
    onClose()
    navigate(`/${cta.go}`)
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      style={{ height: '60%' }}
      title={
        <span className="flex w-full items-center gap-2.5">
          {/* MiRi 워치풀 닷 아바타 */}
          <span
            aria-hidden="true"
            className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-miri-primary-bank"
          >
            <span className="block h-[11px] w-[11px] rounded-full bg-miri-on-dark" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-miri-ink">MiRi 도우미</span>
            <span className="block truncate text-xs font-normal text-miri-muted">
              사장님 상황을 함께 보고 답해요
            </span>
          </span>
          {/* 대화 지우기 — 헤더 우측에 고정(채팅 스크롤과 분리, 글씨 안 가림). 누르면 chat·입력 초기화. */}
          {chat.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setChat([])
                setInput('')
              }}
              className="miri-focusable flex-none whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-miri-primary disabled:opacity-50"
            >
              대화 지우기
            </button>
          )}
        </span>
      }
      footer={
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            ask(input)
          }}
        >
          <label htmlFor={inputId} className="miri-visually-hidden">
            궁금한 점 입력
          </label>
          <input
            id={inputId}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="궁금한 점을 자유롭게 물어보세요"
            autoComplete="off"
            className="miri-focusable h-11 min-w-0 flex-1 rounded-lg border border-miri-hairline-strong bg-miri-surface px-3.5 text-sm text-miri-ink placeholder:text-miri-muted"
          />
          <Button
            type="submit"
            size="sm"
            className="h-11 rounded-lg px-4 text-sm"
            loading={busy}
            disabled={!input.trim()}
          >
            전송
          </Button>
        </form>
      }
    >
      {/* 추천 질문 — 대화 시작 전(chat 비었음)이고 입력 중이 아닐 때만 노출.
          입력란에 글자를 치면 숨기고, 비우면 다시 보인다. */}
      {chat.length === 0 && !input.trim() && (
        <>
          <div className="text-xs text-miri-muted">이런 걸 물어볼 수 있어요</div>
          <div className="flex flex-col gap-2">
            {faq.map((item) => (
              <button
                key={item.q}
                type="button"
                disabled={busy}
                onClick={() => ask(item.q)}
                className="miri-focusable miri-row rounded-lg border border-miri-hairline bg-miri-surface-cool px-3.5 py-3 text-left text-sm font-semibold text-miri-ink disabled:cursor-default disabled:opacity-55"
              >
                {item.q}
              </button>
            ))}
          </div>
        </>
      )}

      {/* 대화 누적 — 데모 .ans 답변 카드 */}
      {chat.map((c) => (
        <div
          key={c.id}
          className="flex flex-col gap-2.5 rounded-lg border border-miri-hairline-strong bg-miri-surface p-3.5"
        >
          <div className="text-sm font-bold leading-[21px] text-miri-ink" style={{ textWrap: 'pretty' }}>
            {c.q}
          </div>

          {c.pending ? (
            <div className="flex items-center gap-2 text-[13px] text-miri-muted" role="status">
              <span className="miri-spin" aria-hidden="true" />
              사장님 상황을 함께 살펴보고 있어요…
            </div>
          ) : (
            <>
              <div className="text-sm leading-[21px] text-miri-ink" style={{ textWrap: 'pretty' }}>
                {c.answer}
              </div>
              {!c.failed && c.evidence && (
                <div>
                  <EvidenceChip kind="evidence">{c.evidence}</EvidenceChip>
                </div>
              )}
              {!c.failed && c.cta && (
                <Button size="sm" fullWidth onClick={() => goCta(c.cta!)}>
                  {c.cta.label}
                </Button>
              )}
            </>
          )}
        </div>
      ))}

      <div ref={endRef} aria-hidden="true" />
    </BottomSheet>
  )
}
