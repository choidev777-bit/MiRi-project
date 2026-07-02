/**
 * 미리 도우미 FAB — 우하단 플로팅 버튼(✦, 미리 워치풀 닷 마크).
 * 클릭 시 onOpen 콜백만 호출 — AI 도우미 시트는 Phase 2+에서 연결한다.
 * 탭바(하단 84px) 위에 떠 있고, 떠 있는 표면이므로 var(--shadow-float)를 쓴다.
 */
export default function FabAssistant({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="absolute bottom-[84px] right-[18px] z-[35] h-14 w-14">
      {/* 은은한 점등 — 클릭 가능 힌트. 저강도 링이 천천히 퍼진다(모션 허용 시에만, 거슬리지 않게). */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-miri-primary opacity-40 motion-safe:animate-ping"
        style={{ animationDuration: '2.6s' }}
      />
      <button
        type="button"
        data-tour="fab"
        className="miri-focusable relative grid h-14 w-14 cursor-pointer place-items-center rounded-full border-0 bg-miri-primary"
        style={{ boxShadow: 'var(--shadow-float)' }}
        aria-label="MiRi 도우미 — 궁금한 점을 함께 확인해요"
        onClick={onOpen}
      >
        {/* 미리 브랜드 마크(워치풀 닷) — 데모 HTML #fab과 동일 */}
        <svg width="34" height="34" viewBox="0 0 56 56" fill="none" aria-hidden="true">
          <circle cx="28" cy="28" r="15" fill="var(--miri-on-dark)" />
          <circle cx="28" cy="28" r="6.5" fill="var(--miri-primary)" />
        </svg>
      </button>
    </div>
  )
}
