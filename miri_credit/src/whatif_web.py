"""
whatif_web — 페르소나 수치 튜닝용 로컬 브라우저 대시보드.

heroes_timeseries.csv의 차주 월별 피처를 표에서 직접 고치면 즉시 모델로 채점해
score_12m 곡선(triage 밴드) · 등급 · 위기유형 · SHAP 위험사유를 보여준다.
"CSV에 저장"을 누르면 편집값을 원본 heroes_timeseries.csv에 되써준다(rv_* 제외 — 리뷰가 원천).

점수 로직 재구현 0 — whatif.run과 동일하게 adapt_frame → ScoreService → assess wrap만.
의존성 추가 0 — 표준라이브러리 http.server. 로컬 전용(127.0.0.1), 인증 없음.

사용:  uv run python src/whatif_web.py   →  http://127.0.0.1:8799
"""
from __future__ import annotations

import csv
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pandas as pd

import model as M
import review_features as RF
from assessment import assess_dataframe
from borrower_adapter import adapt_frame, REVIEW_SIGNAL_COLS
from build_scores import DEFAULT_ART
from score_service import ScoreService
from whatif import DEFAULT_CSV, _reasons

PORT = 8799
HTML_PATH = Path(__file__).resolve().parent / "whatif_web.html"

# 그리드에서 편집 가능한 피처(행 순서 = 화면 순서). 나머지 컬럼은 원본값 그대로 통과.
EDITABLE = [
    ("monthly_sales_10k", "월매출(만원)"),
    ("sales_vs_area_pct", "동네대비 매출(%)"),
    ("sales_growth_yoy_pct", "전년比 매출(%)"),
    ("avg_account_balance_10k", "주계좌 평잔(만원)"),
    ("fixed_cost_arrears_count", "고정비 미납(건)"),
    ("loan_balance_10k", "대출잔액(만원)"),
    ("loan_count", "대출건수"),
    ("overdue_history_count", "연체이력(건)"),
    ("delivery_rating_drop_flag", "별점급락 flag(0/1)"),
    ("delivery_rating_drop_mag", "별점급락 폭(점)"),
    ("hiring_post_freq_12m", "알바공고(건/12m)"),
    ("employee_count", "종업원(명)"),
    ("biz_age_years", "업력(년)"),
    ("rv_quality_decline", "리뷰: 품질저하(0~1)"),
    ("rv_portion_menu_shrink", "리뷰: 양·메뉴축소(0~1)"),
    ("rv_low_traffic", "리뷰: 집객부진(0~1)"),
    ("rv_competition", "리뷰: 경쟁심화(0~1)"),
    ("rv_positive_revisit", "리뷰: 긍정·재방문(0~1)"),
]

_svc: ScoreService | None = None   # 기동 1회 로드(요청마다 로드 금지)


def _load_rows(borrower: str) -> list[dict]:
    """원본 CSV에서 차주 행 + 리뷰신호(rv_*) 병합 — whatif와 동일 로직."""
    raw = pd.read_csv(DEFAULT_CSV)
    raw = raw[raw["borrower_id"].astype(str) == borrower].reset_index(drop=True)
    if raw.empty:
        return []
    if not all(c in raw.columns for c in REVIEW_SIGNAL_COLS) and RF.SIG.exists():
        sig = list(csv.DictReader(open(RF.SIG, encoding="utf-8-sig")))
        for c_ in REVIEW_SIGNAL_COLS:
            raw[c_] = [RF.monthly_review_features(sig, str(r["borrower_id"]), str(r["as_of_month"]))[c_]
                       for _, r in raw.iterrows()]
    return raw.to_dict(orient="records")


def _score_rows(rows: list[dict]) -> list[dict]:
    """편집된 행(전체 컬럼) → 월별 점수·triage·위기유형·사유. whatif.run과 동일 경로."""
    df = adapt_frame(pd.DataFrame(rows))
    records = assess_dataframe(_svc, df)
    contribs = M.local_shap_contribs(df, _svc._result)
    out = []
    for rec, c_, (_, r) in zip(records, contribs, df.iterrows()):
        out.append({
            "as_of_month": rec["as_of_month"],
            "score_3m": rec["score_3m"], "score_6m": rec["score_6m"],
            "score_12m": rec["score_12m"], "triage": rec["triage"],
            "expected_default": rec["expected_default_time"],
            "crisis_type": rec["crisis_type"],
            "risk_reasons": _reasons(c_, r),
        })
    return out


def _save_rows(borrower: str, rows: list[dict]) -> int:
    """편집값을 원본 CSV의 해당 차주 행에 되쓰기. 원본에 없는 컬럼(rv_* 등)은 버린다."""
    with open(DEFAULT_CSV, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fields = reader.fieldnames
        others = [r for r in reader if r["borrower_id"] != borrower]
    new = [{k: r.get(k, "") for k in fields} for r in rows]
    all_rows = sorted(others + new, key=lambda r: (r["borrower_id"], r["as_of_month"]))
    with open(DEFAULT_CSV, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(all_rows)
    return len(new)


class Handler(BaseHTTPRequestHandler):
    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/":
            body = HTML_PATH.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif u.path == "/api/rows":
            b = parse_qs(u.query).get("borrower", ["B-HERO-001"])[0]
            self._json({"rows": _load_rows(b),
                        "editable": [{"col": c, "label": l} for c, l in EDITABLE]})
        else:
            self._json({"error": "not found"}, 404)

    def do_POST(self):
        u = urlparse(self.path)
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        try:
            if u.path == "/api/score":
                self._json({"results": _score_rows(payload["rows"])})
            elif u.path == "/api/save":
                n = _save_rows(payload["borrower"], payload["rows"])
                self._json({"saved": n})
            else:
                self._json({"error": "not found"}, 404)
        except Exception as e:                      # 튜닝 도구: 원인 표시가 곧 UX
            self._json({"error": f"{type(e).__name__}: {e}"}, 500)

    def log_message(self, fmt, *args):              # 요청 로그 소음 억제
        pass


def main() -> None:
    global _svc
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print(f"[모델] {DEFAULT_ART} 로드 중...")
    _svc = ScoreService.load_model(str(DEFAULT_ART))
    print(f"[whatif-web] http://127.0.0.1:{PORT}  (CSV: {DEFAULT_CSV.name}, Ctrl+C 종료)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
