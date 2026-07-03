"""
전북·전남 요식업 업소 census 수집기 (소진공 상가정보 API, data.go.kr 15012005)
- storeListInDong + divId=ctprvnCd 로 시도(52 전북 / 46 전남) 전체를 페이징 수집.
- 각 업소의 [시군구·소분류·도로명주소·좌표]를 확보 → 5000 합성차주 실주소 샘플링 풀.
- 밀집도는 이 census로 로컬 계산(haversine)하므로, 차주별 밀집도 API 호출 불필요.

실행: uv run python src/build_jeonla_census.py
출력: data/raw/jeonla_food_stores.csv  (전 업소 좌표·소분류·시군)
"""
import os
import time
from pathlib import Path

import requests
import pandas as pd
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("DATA_GO_KR_API_KEY", "")
BASE_URL = "https://apis.data.go.kr/B553077/api/open/sdsc2"
CTPRVN_CODES = {"52": "전북특별자치도", "46": "전라남도"}
KEEP_COLS = ["signguCd", "signguNm", "adongCd", "adongNm",
             "indsSclsCd", "indsSclsNm", "rdnmAdr", "lon", "lat"]
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "raw" / "jeonla_food_stores.csv"


def fetch_dong_page(ctprvn_cd: str, page_no: int, num_rows: int = 1000) -> tuple[list, int]:
    """storeListInDong (divId=ctprvnCd) 한 페이지 조회 → (items, totalCount)."""
    params = {
        "serviceKey": API_KEY, "pageNo": page_no, "numOfRows": num_rows,
        "divId": "ctprvnCd", "key": ctprvn_cd, "indsLclsCd": "I2", "type": "json",
    }
    resp = requests.get(f"{BASE_URL}/storeListInDong", params=params, timeout=30)
    resp.encoding = "utf-8"
    resp.raise_for_status()
    body = resp.json().get("body", {})
    return body.get("items", []), body.get("totalCount", 0)


def collect_ctprvn(ctprvn_cd: str, num_rows: int = 1000) -> list:
    rows = []
    page = 1
    while True:
        items, total = fetch_dong_page(ctprvn_cd, page, num_rows)
        if not items:
            break
        rows.extend(items)
        print(f"  [{CTPRVN_CODES[ctprvn_cd]}] page {page} · 누적 {len(rows)}/{total}")
        if page * num_rows >= total:
            break
        page += 1
        time.sleep(0.1)
    return rows


if __name__ == "__main__":
    if not API_KEY:
        raise SystemExit("[!] .env 에 DATA_GO_KR_API_KEY 를 설정하세요.")

    all_rows = []
    for cd in CTPRVN_CODES:
        print(f"=== {CTPRVN_CODES[cd]}({cd}) 수집 ===")
        all_rows.extend(collect_ctprvn(cd))

    df = pd.DataFrame(all_rows)
    # 좌표 결측·요식업 소분류 없는 행 제거, 필요한 컬럼만
    df = df[[c for c in KEEP_COLS if c in df.columns]].copy()
    df = df.dropna(subset=["lon", "lat", "indsSclsCd"])
    df["lon"] = pd.to_numeric(df["lon"], errors="coerce")
    df["lat"] = pd.to_numeric(df["lat"], errors="coerce")
    df = df.dropna(subset=["lon", "lat"])

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT_PATH, index=False, encoding="utf-8-sig")
    print(f"\n[저장] {OUT_PATH.relative_to(OUT_PATH.parent.parent.parent)} | {len(df)}개 업소")
    print("시군구별 업소수(상위 10):")
    print(df["signguNm"].value_counts().head(10).to_string())
