# frontend/employee — 직원(RM) 콘솔 (React + TS + Vite)

지점 직원용 관리 콘솔. 차주 큐(Care)→상담준비(Prep)→상담기록(Record)→검증(Verification) 4페이지(`src/pages/`).
고객앱과 달리 **위험점수 0~100·등급·SHAP 사유를 노출**한다(직원 트랙).

## 구조·관례

- `src/api/` — `types.ts`가 **백엔드 어댑터의 계약 SSOT**(백엔드 `adapters/screen.py`·`schemas_screen.py`와 정합). `staff.ts`의 `tryApi`는 API 실패/2.5s 타임아웃 시 `src/mock/careData.ts` 폴백 — **mock은 데드코드 아님.** careData.ts가 canonical이고 `MIRI Design System/care-data.js`는 그 원형(디자인 데모용).
- API prefix는 `/api/staff/*` — 디렉터리명(employee)과 API 명칭(staff)이 다름에 주의.
- `src/components/` — `ui/`(shadcn 사본)·`miri/`·`forms/`·`layout/`·`tour/`. PascalCase, 훅은 `use*` (예외: `layout/sidebarItems.ts`는 데이터 모듈).
- 고객앱과 컴포넌트 비공유(per-app 사본). 금융지원 카드는 8키 카탈로그(`mock/careData.ts`의 PRODUCT)와 백엔드 `adapters/product_catalog.py`가 정합.

## 명령

```bash
npm run dev      # VITE_API_URL로 백엔드 지정, 미설정 시 mock
npm run build    # tsc -b && vite build
npm run lint
```

테스트 러너 없음(2026-07 현재) — 검증 수단은 lint + build + 브라우저 확인.
