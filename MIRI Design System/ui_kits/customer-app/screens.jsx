/* MIRI customer-app — screens C0–C6. Uses window primitives. */
const { CBadge, CChip, CButton, CCard, CSignalCard } = window;

/* ---- tiny weekly bar chart (no libs) ---- */
function WeekBars({ data, unit = '만원', highlightLast = true }) {
  const max = Math.max(...data.map(d => d.v));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120 }}>
      {data.map((d, i) => {
        const isLast = highlightLast && i === data.length - 1;
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ fontSize: 11, color: 'var(--miri-muted)', fontVariantNumeric: 'tabular-nums' }}>{d.v}</div>
            <div style={{ width: '100%', height: Math.round((d.v / max) * 84) + 4, borderRadius: 6,
              background: isLast ? 'var(--miri-primary-bank)' : 'var(--miri-soft)' }} />
            <div style={{ fontSize: 11, color: isLast ? 'var(--miri-ink)' : 'var(--miri-muted)', fontWeight: isLast ? 600 : 400 }}>{d.k}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ---- C0 · Onboarding / consent intro ---- */
function ScreenOnboard({ go }) {
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16, minHeight: '100%' }}>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 11 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--miri-primary-bank)', display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 16, height: 16, borderRadius: 999, background: '#fff', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--miri-primary-bank)' }} />
          </div>
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--miri-ink)', letterSpacing: '-0.01em' }}>전북은행 소상공인 지원</div>
          <div style={{ fontSize: 12, color: 'var(--miri-muted)', marginTop: 1 }}>가게 코치 · MIRI</div>
        </div>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, lineHeight: '33px', letterSpacing: '-0.015em', color: 'var(--miri-ink)', textWrap: 'pretty', marginTop: 4 }}>
        사장님 가게 흐름을<br />같이 살펴봐 드릴게요
      </div>
      <div style={{ fontSize: 15, lineHeight: '23px', color: 'var(--miri-ink-soft)' }}>
        전북은행에 이미 연결된 매출·정산 정보를 바탕으로, 이번 주 살펴볼 점과 받을 수 있는 지원을 부드럽게 알려드려요.
      </div>
      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--miri-ink)' }}>이 정보만 살펴봐요</div>
        {[['카드매출 흐름', '동의됨'], ['배달·정산 내역', '동의됨'], ['공개 리뷰 요약', '선택']].map(([a, b]) => (
          <div key={a} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14, color: 'var(--miri-ink-soft)' }}>
            <span>{a}</span>
            <CBadge state={b === '동의됨' ? 'safe' : 'watch'}>{b}</CBadge>
          </div>
        ))}
        <div style={{ fontSize: 12, color: 'var(--miri-muted)', lineHeight: '18px', paddingTop: 4, borderTop: '1px solid var(--miri-hairline)' }}>
          전북은행 직원 검토 전에는 자동으로 고객님께 연락하거나 금융을 권유하지 않아요.
        </div>
      </CCard>
      <div style={{ flex: 1 }} />
      <CButton variant="primary" full onClick={() => go('signal')}>시작하기</CButton>
    </div>
  );
}

/* ---- C1 · Signal home ---- */
function ScreenSignal({ go }) {
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ marginTop: 4 }}>
        <div style={{ fontSize: 13, color: 'var(--miri-muted)' }}>행복분식 사장님, 안녕하세요</div>
        <div style={{ fontSize: 24, fontWeight: 700, lineHeight: '32px', letterSpacing: '-0.015em', color: 'var(--miri-ink)', marginTop: 4, textWrap: 'pretty' }}>
          이번 주 가게 흐름이<br />대체로 안정적이에요
        </div>
      </div>

      <CSignalCard
        state="safe"
        title="매출은 지난주와 비슷하게 유지됐어요"
        reasons={['카드매출이 주간 평균과 거의 같아요', '단골 손님 재방문이 조금 늘었어요']}
        evidence={[{ kind: 'source', text: '카드매출, 배달정산' }, { kind: 'updated', text: '오늘 09:20' }]}
        ctaLabel="이번 주 흐름 보기"
        onCta={() => go('flow')}
        secondaryLabel="나중에"
      />

      <CSignalCard
        state="watch"
        title="저녁 시간 주문이 조금 줄었어요"
        reasons={['지난주보다 저녁 6–9시 주문이 12% 적어요', '리뷰 점수는 여전히 좋아요 (4.6점)']}
        evidence={[{ kind: 'source', text: '배달정산, 리뷰 24건' }, { kind: 'consent', text: '매출·리뷰 분석' }]}
        ctaLabel="도움받을 수 있는 지원 보기"
        onCta={() => go('support')}
        secondaryLabel="나중에"
      />

      <div style={{ fontSize: 12, color: 'var(--miri-muted)', textAlign: 'center', padding: '4px 0 8px' }}>
        MIRI는 전북은행 직원 검토를 거쳐 도움을 안내해요
      </div>
    </div>
  );
}

/* ---- C2 · Store flow detail ---- */
function ScreenFlow({ go }) {
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--miri-ink)', marginTop: 4 }}>가게 흐름</div>

      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--miri-ink)' }}>주간 카드매출</span>
          <CBadge state="safe">안정적</CBadge>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontFamily: 'var(--font-number)', fontSize: 30, fontWeight: 700, color: 'var(--miri-ink)', letterSpacing: '-0.02em' }}>324</span>
          <span style={{ fontSize: 15, color: 'var(--miri-ink-soft)', fontWeight: 600 }}>만원</span>
          <span style={{ fontSize: 13, color: 'var(--miri-safe-text)', fontWeight: 600 }}>지난주와 비슷</span>
        </div>
        <WeekBars data={[{ k: '월', v: 41 }, { k: '화', v: 47 }, { k: '수', v: 52 }, { k: '목', v: 49 }, { k: '금', v: 58 }, { k: '토', v: 44 }, { k: '일', v: 33 }]} />
        <CChip kind="source">카드매출, 배달정산</CChip>
      </CCard>

      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--miri-ink)' }}>살펴볼 점</span>
        {[['저녁 6–9시 주문', '12% 감소', 'watch'], ['정산 지연', '없음', 'safe'], ['리뷰 분위기', '긍정 유지', 'safe']].map(([a, b, s]) => (
          <div key={a} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14 }}>
            <span style={{ color: 'var(--miri-ink-soft)' }}>{a}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'var(--miri-ink)', fontWeight: 600 }}>{b}</span>
              <CBadge state={s} />
            </span>
          </div>
        ))}
      </CCard>

      <CButton variant="primary" full onClick={() => go('support')}>도움받을 수 있는 지원 보기</CButton>
    </div>
  );
}

/* ---- C4 · Support programs ---- */
function ScreenSupport({ go }) {
  const items = [
    ['소상공인 운영자금 지원', '저녁 매출 변동에 맞춘 단기 운영자금 안내', '전북은행 연계'],
    ['배달 수수료 절감 프로그램', '정산 주기와 수수료를 함께 점검해 드려요', '제휴'],
    ['상권 회복 컨설팅', '인근 상권 흐름을 바탕으로 한 무료 상담', '지자체 연계'],
  ];
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--miri-ink)', marginTop: 4 }}>도움받을 수 있는 지원</div>
      <div style={{ fontSize: 14, lineHeight: '21px', color: 'var(--miri-ink-soft)', marginTop: -6 }}>
        지금 가게 흐름에 맞춰 골라봤어요. 신청 전 전북은행 직원이 함께 확인해 드려요.
      </div>
      {items.map(([t, d, tag], i) => (
        <CCard key={i} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--miri-ink)', textWrap: 'pretty' }}>{t}</span>
            <span style={{ flex: 'none', fontSize: 11, fontWeight: 600, color: 'var(--miri-primary-bank)', background: 'var(--miri-soft)', padding: '4px 9px', borderRadius: 999 }}>{tag}</span>
          </div>
          <div style={{ fontSize: 14, lineHeight: '21px', color: 'var(--miri-ink-soft)' }}>{d}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
            <CButton variant="primary" onClick={() => go('consult')}>상담으로 확인</CButton>
            <CButton variant="ghost">자세히</CButton>
          </div>
        </CCard>
      ))}
    </div>
  );
}

/* ---- C5 · Consultation booking ---- */
function ScreenConsult({ go }) {
  const [slot, setSlot] = React.useState(1);
  const slots = ['오늘 16:00', '내일 11:00', '내일 15:30'];
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16, minHeight: '100%' }}>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--miri-ink)', marginTop: 4 }}>상담 연결</div>
      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--miri-soft)', display: 'grid', placeItems: 'center', fontSize: 16, fontWeight: 700, color: 'var(--miri-primary-strong)' }}>김</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--miri-ink)' }}>김상담 · 전북은행 덕진지점</div>
            <div style={{ fontSize: 13, color: 'var(--miri-muted)' }}>소상공인 관계금융 담당</div>
          </div>
        </div>
        <div style={{ fontSize: 13, color: 'var(--miri-ink-soft)', lineHeight: '20px', paddingTop: 10, borderTop: '1px solid var(--miri-hairline)' }}>
          담당 직원이 가게 흐름과 지원 내용을 먼저 확인한 뒤 연락드려요.
        </div>
      </CCard>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--miri-ink)', marginBottom: 10 }}>편한 시간을 골라주세요</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {slots.map((s, i) => (
            <div key={i} onClick={() => setSlot(i)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '14px 16px', borderRadius: 'var(--radius-lg)', cursor: 'pointer',
              border: slot === i ? '2px solid var(--miri-primary)' : '1px solid var(--miri-hairline)',
              background: slot === i ? 'var(--miri-soft)' : '#fff', fontSize: 15, fontWeight: 600,
              color: slot === i ? 'var(--miri-primary-strong)' : 'var(--miri-ink)' }}>
              <span>{s}</span>
              {slot === i && <span style={{ color: 'var(--miri-primary)' }}>✓</span>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <CChip kind="approval">직원 승인 전 자동 연락 없음</CChip>
      <CButton variant="primary" full onClick={() => go('signal')}>{slots[slot]} 상담 신청</CButton>
    </div>
  );
}

/* ---- C6 · Consent & data management ---- */
function ScreenConsent() {
  const [r, setR] = React.useState(true);
  return (
    <div style={{ padding: 'var(--space-mobile-page)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--miri-ink)', marginTop: 4 }}>내 정보 · 동의</div>
      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--miri-ink)' }}>전북은행이 살펴보는 정보</div>
        {[['카드매출 흐름', true, true], ['배달·정산 내역', true, true], ['공개 리뷰 요약', r, false]].map(([a, on, locked], i) => (
          <div key={a} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, color: 'var(--miri-ink)', fontWeight: 500 }}>{a}</div>
              <div style={{ fontSize: 12, color: 'var(--miri-muted)' }}>{locked ? '서비스 제공에 필요' : '선택 항목'}</div>
            </div>
            {locked ? <CBadge state="safe">동의됨</CBadge> : (
              <div onClick={() => setR(!r)} style={{ width: 46, height: 28, borderRadius: 999, padding: 3, cursor: 'pointer',
                background: r ? 'var(--miri-primary)' : 'var(--miri-hairline-strong)', transition: 'background 160ms ease',
                display: 'flex', justifyContent: r ? 'flex-end' : 'flex-start' }}>
                <div style={{ width: 22, height: 22, borderRadius: 999, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
              </div>
            )}
          </div>
        ))}
      </CCard>
      <CCard style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--miri-ink)' }}>안심 안내</div>
        <div style={{ fontSize: 13, lineHeight: '20px', color: 'var(--miri-ink-soft)' }}>
          분석 결과는 전북은행 직원 검토를 거쳐요. 고객님께 연락하거나 금융을 권유하기 전에는 자동으로 실행되지 않아요.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          <CChip kind="consent">매출·리뷰 분석</CChip>
          <CChip kind="approval">직원 검토 후 안내</CChip>
        </div>
      </CCard>
    </div>
  );
}

Object.assign(window, { ScreenOnboard, ScreenSignal, ScreenFlow, ScreenSupport, ScreenConsult, ScreenConsent });
