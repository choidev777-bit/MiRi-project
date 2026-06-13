/* 미리(Miri) 고객 앱 API 서비스 — 엔드포인트당 함수 1개, tryApi 바인딩.
   VITE_API_URL 미설정/실패/타임아웃 시 mock(fixtures)으로 폴백 — 시연은 백엔드 없이 100% 동작. */

import { tryApi, delay, LLM_TIMEOUT_MS } from './http'
import type {
  AssistantRequest,
  AssistantResponse,
  ConnectRequest,
  ConnectResponse,
  ConsentItemPatchRequest,
  ConsentPatchRequest,
  ConsentResponse,
  ConsultHistory,
  ConsultHistoryItem,
  ConsultRequest,
  ConsultResponse,
  CustomerMe,
  Diagnosis,
  HomeSignal,
  SupportResponse,
} from './types'
import {
  ASSISTANT_FAQ,
  CONSENT,
  CONSULT_HISTORY_SEED,
  CONSULT_OPTIONS,
  CONSULT_RESPONSE_EXAMPLE,
  DIAGNOSIS,
  HOME_SIGNAL,
  ME,
  SUPPORT,
} from '@/mock/fixtures'

/* ===== ① 내 정보 ===== */
export function getMe(): Promise<CustomerMe> {
  return tryApi<CustomerMe>('/api/customer/me', () => ME)
}

/* ===== ② 진단 (LLM 판단 — 백엔드 응답에 시간 소요) ===== */
export function getDiagnosis(): Promise<Diagnosis> {
  return tryApi<Diagnosis>('/api/customer/diagnosis', () => DIAGNOSIS, undefined, LLM_TIMEOUT_MS)
}

/* ===== ③ 홈 신호 (LLM 판단) ===== */
export function getHomeSignal(): Promise<HomeSignal> {
  return tryApi<HomeSignal>('/api/customer/home-signal', () => HOME_SIGNAL, undefined, LLM_TIMEOUT_MS)
}

/* ===== ④ 부담 줄이는 방법 (LLM 추천) ===== */
export function getSupport(): Promise<SupportResponse> {
  return tryApi<SupportResponse>('/api/customer/support', () => SUPPORT, undefined, LLM_TIMEOUT_MS)
}

/* ===== ⑤ 상담 신청 (mock: localStorage 'miri_consults'에 누적 저장) ===== */

const CONSULTS_KEY = 'miri_consults'

function readStoredConsults(): ConsultHistoryItem[] {
  try {
    const raw = localStorage.getItem(CONSULTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ConsultHistoryItem[]) : []
  } catch {
    return []
  }
}

function mockConsultResponse(body: ConsultRequest): ConsultResponse {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const ymd = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const seq = readStoredConsults().length + 1
  const purposeLabel =
    CONSULT_OPTIONS.purposes.find((p) => p.id === body.purpose)?.label ?? body.purpose
  const methodLabel = CONSULT_OPTIONS.methods.find((m) => m.id === body.method)?.label ?? body.method
  const contactBy = CONSULT_OPTIONS.contactBy[body.time] ?? '이번 주 안에'

  return {
    ok: true,
    request: {
      id: `REQ-${ymd}-${String(seq).padStart(3, '0')}`,
      purpose: purposeLabel,
      method: methodLabel,
      time: body.time,
      status: 'received',
      contactBy,
      createdAt: `오늘 ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    },
    // 다음 단계 문구는 ⑤ 응답 골격(명세 예시)을 재사용하되 연락 시점만 신청 내용에 맞춘다
    nextSteps: CONSULT_RESPONSE_EXAMPLE.nextSteps.map((s) =>
      s.n === '2' ? { ...s, desc: `${contactBy} 연락드릴 예정이에요` } : s,
    ),
  }
}

export function postConsult(body: ConsultRequest): Promise<ConsultResponse> {
  return tryApi<ConsultResponse>(
    '/api/customer/consult',
    async () => {
      await delay(400)
      const res = mockConsultResponse(body)
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const item: ConsultHistoryItem = {
        id: res.request.id,
        purpose: res.request.purpose,
        method: res.request.method,
        date: `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`,
        status: 'received',
        statusLabel: '접수됨',
      }
      try {
        localStorage.setItem(CONSULTS_KEY, JSON.stringify([...readStoredConsults(), item]))
      } catch {
        /* 저장 불가 환경에서도 신청 자체는 성공 처리 */
      }
      return res
    },
    { method: 'POST', body: JSON.stringify(body) },
  )
}

/* ===== ⑥ 상담 내역 (mock: 명세 예시 1건 + localStorage 누적분, 최신순) ===== */
export function getConsultHistory(): Promise<ConsultHistory> {
  return tryApi<ConsultHistory>('/api/customer/consult', () => ({
    history: [...readStoredConsults().reverse(), ...CONSULT_HISTORY_SEED],
  }))
}

/* ===== ⑦ AI 도우미 (mock: delay(600) 후 컨텍스트 FAQ 매칭) ===== */
export function postAssistant(body: AssistantRequest): Promise<AssistantResponse> {
  return tryApi<AssistantResponse>(
    '/api/customer/assistant',
    async () => {
      await delay(600)
      const faq = ASSISTANT_FAQ[body.context] ?? ASSISTANT_FAQ.home
      const hit = faq.find((f) => f.q === body.question) ?? faq[0]
      return { answer: hit.answer, evidence: hit.evidence, cta: hit.cta }
    },
    { method: 'POST', body: JSON.stringify(body) },
    LLM_TIMEOUT_MS,
  )
}

/* ===== ⑧ 동의·연결 (거버넌스) ===== */

/* mock 동의 상태 — 세션 내 변경 반영용 사본 (새로고침 시 명세 기본값으로 복원) */
let consentState: ConsentResponse = structuredClone(CONSENT)

export function getConsent(): Promise<ConsentResponse> {
  return tryApi<ConsentResponse>('/api/customer/consent', () => consentState)
}

export function patchConsent(body: ConsentPatchRequest): Promise<ConsentResponse> {
  return tryApi<ConsentResponse>(
    '/api/customer/consent',
    () => {
      consentState = {
        groups: consentState.groups.map((g) => (g.id === body.id ? { ...g, agreed: body.agreed } : g)),
      }
      return consentState
    },
    { method: 'PATCH', body: JSON.stringify(body) },
  )
}

/** 선택 동의 항목 개별 변경 — 항목 토글 후 그룹 동의 상태는 '항목 중 하나라도 동의'로 재계산 */
export function patchConsentItem(body: ConsentItemPatchRequest): Promise<ConsentResponse> {
  return tryApi<ConsentResponse>(
    '/api/customer/consent/item',
    () => {
      consentState = {
        groups: consentState.groups.map((g) => {
          if (!g.items.some((it) => it.id === body.id)) return g
          const items = g.items.map((it) => (it.id === body.id ? { ...it, agreed: body.agreed } : it))
          return { ...g, items, agreed: g.required ? g.agreed : items.some((it) => it.agreed) }
        }),
      }
      return consentState
    },
    { method: 'PATCH', body: JSON.stringify(body) },
  )
}

export function postConnect(body: ConnectRequest): Promise<ConnectResponse> {
  return tryApi<ConnectResponse>(
    '/api/customer/connect',
    () => {
      const found = ME.connections.find((c) => c.id === body.id)
      return {
        ok: true,
        connection: found
          ? { ...found, state: 'done' }
          : { id: body.id, name: body.id, desc: '', state: 'done' },
      }
    },
    { method: 'POST', body: JSON.stringify(body) },
  )
}
