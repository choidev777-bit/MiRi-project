# frontend/customer — 고객앱 (React + TS + Vite)

소상공인 차주 본인용 PWA. 온보딩→홈→진단→상담→내정보·동의 8페이지(`src/pages/`).
**점수·등급·부실확률 어휘를 화면에 절대 노출하지 않는다** — 건강도 4축(0~100)·4단계 상태(safe/watch/caution/consult)·코칭 톤만.

## 구조·관례

- `src/api/` — `types.ts`가 **백엔드 어댑터의 계약 SSOT**(필드 변경은 백엔드 `adapters/customer_screen.py`와 동시 협의). `customer.ts`의 `tryApi`는 API 실패/타임아웃 시 `src/mock/fixtures.ts` 폴백 — 백엔드 없이 시연 100% 동작. **mock은 데드코드 아님, 지우지 말 것.**
- `src/components/` — `ui/`(shadcn 사본, 앱별 독립이 관례)·`miri/`(도메인 컴포넌트)·`sheets/`(바텀시트)·`charts/`·`layout/`·`tour/`. 컴포넌트는 PascalCase, 훅은 `use*`.
- 직원 콘솔(`frontend/employee`)과 컴포넌트를 공유하지 않는다(per-app 사본). 같은 이름 컴포넌트라도 구현이 다를 수 있음(`EvidenceChip` 등) — 복사해 오지 말고 이 앱 것을 쓸 것.

## 명령

```bash
npm run dev      # Vite dev 서버 (VITE_API_URL로 백엔드 지정, 미설정 시 mock)
npm run build    # tsc -b && vite build
npm run lint
```

테스트 러너 없음(2026-07 현재) — 검증 수단은 lint + build + 브라우저 확인.
