import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomSheet } from '@/components/miri/BottomSheet'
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

/** 근거 라벨 정리 — LLM이 장황하게 줄 때 대비: 부연설명(' — …') 제거 + 최대 2개 근거만 */
function shortEvidence(ev: string): string {
  const head = ev.split(' — ')[0].trim()
  return head.split(' · ').slice(0, 2).join(' · ')
}

/**
 * 답변 마크다운 기호 정리 — 이 앱엔 마크다운 렌더러가 없어 **·#·`·목록 기호가 화면에 그대로 노출된다.
 * 볼드/코드/헤딩/불릿 기호만 벗기고 글자와 줄바꿈(\n)은 보존한다(정보차단벽·코칭 톤 불변).
 * 음수(-30%)는 하이픈+공백이 아니라 불릿으로 오인하지 않는다(^\s*[-•]\s+ 만 매칭).
 */
function cleanAnswer(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1') // **강조** → 강조
    .replace(/\*\*/g, '') // 짝 안 맞는 ** 잔여 제거
    .replace(/`([^`]+)`/g, '$1') // `코드` → 코드
    .replace(/^#{1,6}\s+/gm, '') // ## 헤딩 → 헤딩
    .replace(/^\s*[-•]\s+/gm, '') // - 불릿 → 제거
    .trim()
}

/** 세션 첫 응답에만 앞에 붙이는 MiRi 인사말 — 한 대화에서 처음 답할 때 딱 한 번. */
const MIRI_GREETING = '안녕하세요! 전북은행 MiRi입니다.😊'

export default function AiSheet({ open, onClose, context }: AiSheetProps) {
  const navigate = useNavigate()
  const inputId = React.useId()
  const idRef = React.useRef(0)
  const endRef = React.useRef<HTMLDivElement>(null)
  const [chat, setChat] = React.useState<ChatItem[]>([])
  const [input, setInput] = React.useState('')
  // 멀티턴 세션 id — 이 대화 동안 유지(닫아도 chat처럼 유지), '대화 지우기'로 새 대화 시작 시 재발급.
  // useState 지연초기화 → 마운트당 1회만 생성(렌더 중 ref 접근 회피, react-hooks/refs 정합).
  const [sessionId, setSessionId] = React.useState(() => crypto.randomUUID())

  const busy = chat.some((c) => c.pending)
  const faq = ASSISTANT_FAQ[context] ?? ASSISTANT_FAQ.home

  // 새 질문·답변이 쌓이면 항상 마지막 말풍선이 보이도록 스크롤
  React.useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [open, chat])

  // 대화는 세션 내 유지 — 닫아도(스크림·×·라우트 변경) 초기화하지 않는다.
  // 사용자가 헤더의 '대화 지우기'를 눌러야만 비운다.
  const ask = (question: string) => {
    const q = question.trim()
    if (!q || busy) return
    const id = ++idRef.current
    setChat((prev) => [...prev, { id, q, pending: true }])
    setInput('')
    postAssistant({ context, question: q, sessionId })
      .then((res) =>
        setChat((prev) => {
          // 세션 첫 응답에만 인사말을 앞에 붙인다 — chat은 새 세션('대화 지우기'·새로고침)마다
          // 비므로, 이전 성공 답변이 없으면(=이 대화의 첫 답) 인사로 시작한다. 실패(.catch)는 미포함.
          const isFirstReply = !prev.some((c) => c.answer && !c.failed)
          const answer = isFirstReply ? `${MIRI_GREETING}\n\n${res.answer}` : res.answer
          return prev.map((c) =>
            c.id === id
              ? { ...c, pending: false, answer, evidence: res.evidence, cta: res.cta }
              : c,
          )
        }),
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
                setSessionId(crypto.randomUUID()) // 새 대화 = 새 세션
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

      {/* 대화 누적 — 말풍선 대화식 (사장님=우측 / 미리 도우미=좌측+아바타) */}
      {chat.map((c) => (
        <React.Fragment key={c.id}>
          {/* 사장님 말풍선 */}
          <div className="flex justify-end">
            <div
              className="max-w-[82%] break-words rounded-2xl rounded-br-md bg-miri-primary px-3.5 py-2.5 text-sm leading-[21px] text-miri-on-dark"
              style={{ textWrap: 'pretty' }}
            >
              {c.q}
            </div>
          </div>

          {/* 미리 도우미 말풍선 + 워치풀 닷 아바타 */}
          <div className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-0.5 grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-miri-primary-bank"
            >
              <span className="block h-[9px] w-[9px] rounded-full bg-miri-on-dark" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
              {c.pending ? (
                <div
                  className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-miri-hairline bg-miri-surface-cool px-3.5 py-2.5 text-[13px] text-miri-muted"
                  role="status"
                >
                  <span className="miri-spin" aria-hidden="true" />
                  사장님 상황을 함께 살펴보고 있어요…
                </div>
              ) : (
                <>
                  <div
                    className="max-w-[90%] whitespace-pre-line break-words rounded-2xl rounded-bl-md border border-miri-hairline bg-miri-surface-cool px-3.5 py-2.5 text-sm leading-[21px] text-miri-ink"
                    style={{ textWrap: 'pretty' }}
                  >
                    {cleanAnswer(c.answer ?? '')}
                  </div>
                  {!c.failed && c.evidence && (
                    <div className="flex items-start gap-1.5 px-1 text-[11.5px] leading-[16px] text-miri-muted">
                      <span className="mt-px flex-none font-semibold text-miri-ink-soft">근거</span>
                      <span className="min-w-0 break-words">{shortEvidence(c.evidence)}</span>
                    </div>
                  )}
                  {!c.failed && c.cta && (
                    <Button size="sm" className="self-start" onClick={() => goCta(c.cta!)}>
                      {c.cta.label}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </React.Fragment>
      ))}

      <div ref={endRef} aria-hidden="true" />
    </BottomSheet>
  )
}
