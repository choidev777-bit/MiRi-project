"""미리(Miri) 백엔드 — FastAPI 통합 허브 (최연준 / 팀장·백엔드).

레이어:
- config             : 경로·앵커월·DB 등 설정 (환경변수 오버라이드)
- miri_credit_bridge : 이재용 miri_credit/src bare-import 부트스트랩(코드 0줄 수정)
- credit_service     : ScoreService 1회 상주 + 앵커월 2026-02 피처스토어
- observability      : Logfire configure + instrument
- db                 : SQLite 스키마/연결
- main               : FastAPI app + lifespan
"""
