/* MIRI staff-dashboard — borrower detail + intervention panel (HITL gate). */
const { SBadge, Approval, SChip, SButton } = window;

function DriverRow({ label, value, tone }) {
  const colors = {
    down: 'var(--miri-risk-text)', flag: 'var(--miri-caution-text)',
    mid: 'var(--miri-ink)', safe: 'var(--miri-safe-text)',
  };
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--miri-hairline)' }}>
      <span style={{ fontSize: 13, color: 'var(--miri-ink-soft)' }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 700, color: colors[tone] || 'var(--miri-ink)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}

function DetailPanel({ b, onClose }) {
  const [approval, setApproval] = React.useState(b.approval);
  const [draft, setDraft] = React.useState(b.draft);
  const [editing, setEditing] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => { setApproval(b.approval); setDraft(b.draft); setEditing(false); setConfirming(false); }, [b.id]);

  return (
    <div style={{ width: 'var(--layout-detail-panel)', flex: 'none', background: 'var(--miri-surface)',
      borderLeft: '1px solid var(--miri-hairline)', height: '100%', overflowY: 'auto', boxShadow: 'var(--shadow-float)' }}>
      {/* header */}
      <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--miri-hairline)', position: 'sticky', top: 0, background: 'var(--miri-surface)', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--miri-ink)' }}>{b.name}</span>
              <SBadge state={b.state} size="sm" />
            </div>
            <div style={{ fontSize: 13, color: 'var(--miri-muted)', marginTop: 4 }}>{b.segment}</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--miri-muted)', cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>
      </div>

      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* why now */}
        <div style={{ background: 'var(--miri-surface-cool)', borderRadius: 'var(--radius-md)', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.03em', textTransform: 'uppercase', color: 'var(--miri-muted)', marginBottom: 8 }}>왜 먼저 봐야 하는지</div>
          <div style={{ fontSize: 14, lineHeight: '21px', color: 'var(--miri-ink)', textWrap: 'pretty' }}>{b.reason}</div>
        </div>

        {/* evidence drivers */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--miri-ink)', marginBottom: 6 }}>근거 확인</div>
          {b.drivers.map((d, i) => <DriverRow key={i} label={d[0]} value={d[1]} tone={d[2]} />)}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {b.evidence.map((e, i) => <SChip key={i} kind={e.kind}>{e.text}</SChip>)}
          </div>
        </div>

        {/* intervention panel */}
        <div style={{ border: '1px solid var(--miri-hairline)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', background: 'var(--miri-surface-cool)', borderBottom: '1px solid var(--miri-hairline)' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--miri-ink)' }}>선제 연락 초안</span>
            <Approval status={approval} assignee={b.assignee} />
          </div>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--miri-muted)' }}>
              <span style={{ width: 4, height: 4, borderRadius: 999, background: 'var(--miri-hairline-strong)', flex: 'none' }} />제안 초안 · 직원 검토 전 고객 연락 자동 발송 없음
            </div>
            {editing ? (
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} style={{ width: '100%', minHeight: 120,
                fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: '21px', color: 'var(--miri-ink)', padding: 12,
                border: '2px solid var(--miri-primary)', borderRadius: 'var(--radius-sm)', resize: 'vertical', outline: 'none', boxSizing: 'border-box' }} />
            ) : (
              <div style={{ fontSize: 14, lineHeight: '22px', color: 'var(--miri-ink)', background: 'var(--miri-soft)',
                borderRadius: 'var(--radius-sm)', padding: 14, textWrap: 'pretty' }}>{draft}</div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <SButton variant="secondary" onClick={() => setEditing(!editing)} style={{ flex: 1 }}>{editing ? '수정 완료' : '문구 수정'}</SButton>
              {approval === 'approved' || approval === 'sent' ? (
                <SButton variant="primary" onClick={() => setConfirming(true)} style={{ flex: 1 }} disabled={approval === 'sent'}>
                  {approval === 'sent' ? '연락 완료' : '상담 연락 진행'}
                </SButton>
              ) : (
                <SButton variant="dashboard" onClick={() => setApproval('approved')} style={{ flex: 1 }}>선제 연락 승인</SButton>
              )}
            </div>
            {confirming && approval === 'approved' && (
              <div style={{ border: '1px solid var(--miri-hairline-strong)', borderRadius: 'var(--radius-sm)', padding: 14, background: 'var(--miri-surface)' }}>
                <div style={{ fontSize: 13, lineHeight: '20px', color: 'var(--miri-ink)' }}>이 초안 그대로 <b style={{ fontWeight: 700 }}>{b.assignee || '담당 직원'}</b>이 고객에게 연락할까요?</div>
                <div style={{ fontSize: 12, color: 'var(--miri-muted)', marginTop: 5 }}>자동 발송이 아니라, 승인된 담당자가 직접 연락을 진행합니다.</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <SButton variant="secondary" onClick={() => setConfirming(false)} style={{ flex: 1 }}>취소</SButton>
                  <SButton variant="primary" onClick={() => { setApproval('sent'); setConfirming(false); }} style={{ flex: 1 }}>담당자 연락 처리</SButton>
                </div>
              </div>
            )}
            {approval === 'pending' && (
              <button onClick={() => setApproval('held')} style={{ background: 'none', border: 'none', fontSize: 13,
                color: 'var(--miri-muted)', cursor: 'pointer', textDecoration: 'underline', alignSelf: 'center' }}>보류로 두기</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { DetailPanel });
