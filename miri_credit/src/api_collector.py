"""
소진공 상권정보 API (data.go.kr/data/15012005) 수집기
- 전북·전남 요식업 업소 데이터 pulling
- .env에 DATA_GO_KR_API_KEY 설정 후 사용
※ 현재 모델은 서울 상권분석서비스 실데이터를 proxy 벤치마크로 사용한다.
  본 API는 전북·전남 실제 상권/밀집도 보강용 보조 수집 경로.
"""
import os
import time
import requests
import pandas as pd
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("DATA_GO_KR_API_KEY", "")

BASE_URL = "https://apis.data.go.kr/B553077/api/open/sdsc2"

FOOD_SERVICE_CODES = {
    "I2": "음식",  # 업종 대분류 I2 = 음식
}

JEONBUK_CODES = ["52"]   # 전라북도 시도코드
JEONNAM_CODES = ["46"]   # 전라남도 시도코드


def fetch_business_list(sido_code: str, page_no: int = 1, num_of_rows: int = 1000) -> dict:
    """업소 목록 조회 (페이징)"""
    url = f"{BASE_URL}/storeListInUpjong"
    params = {
        "serviceKey": API_KEY,
        "pageNo": page_no,
        "numOfRows": num_of_rows,
        "divId": "ctprvnCd",
        "key": sido_code,
        "indsLclsCd": "I2",  # 음식업종
        "type": "json",
    }
    resp = requests.get(url, params=params, timeout=15)
    resp.raise_for_status()
    return resp.json()


def fetch_area_info(lat: float, lon: float, radius: int = 500) -> dict:
    """반경 내 음식업소 목록 조회 (대분류 I2)"""
    url = f"{BASE_URL}/storeListInRadius"
    params = {
        "serviceKey": API_KEY,
        "pageNo": 1,
        "numOfRows": 1000,
        "indsLclsCd": "I2",
        "cx": lon,
        "cy": lat,
        "radius": radius,
        "type": "json",
    }
    resp = requests.get(url, params=params, timeout=15)
    resp.raise_for_status()
    return resp.json()


def category_density(lat: float, lon: float, target_scls_cd: str,
                     radius: int = 500) -> tuple[int, int]:
    """
    동종/이종 밀집도 계산.
    '반경내 상가업소 조회' 결과의 각 업소 상권업종소분류코드(indsSclsCd)를
    대상 업소의 소분류코드와 비교하여 분리 집계.

    Returns: (same_category_density, diff_category_density)
    """
    data = fetch_area_info(lat, lon, radius)
    items = data.get("body", {}).get("items", [])
    same = sum(1 for it in items if it.get("indsSclsCd") == target_scls_cd)
    diff = len(items) - same
    # 대상 업소 자기 자신 제외
    same = max(0, same - 1)
    return same, diff


def collect_all(sido_codes: list[str], max_pages: int = 10) -> pd.DataFrame:
    """지정 시도(기본 전북·전남) 전체 요식업 수집"""
    all_rows = []
    for sido_code in sido_codes:
        for page in range(1, max_pages + 1):
            print(f"  sido={sido_code} page={page}...")
            data = fetch_business_list(sido_code, page_no=page)
            body = data.get("body", {})
            items = body.get("items", [])
            if not items:
                break
            all_rows.extend(items)
            total = body.get("totalCount", 0)
            if page * 1000 >= total:
                break
            time.sleep(0.1)  # rate limit
    df = pd.DataFrame(all_rows)
    print(f"총 {len(df)}개 업소 수집 완료")
    return df


if __name__ == "__main__":
    from pathlib import Path
    if not API_KEY:
        print("[!] .env 에 DATA_GO_KR_API_KEY 를 설정하세요.")
        print("    현재는 API 없이 합성데이터를 사용합니다.")
    else:
        print("=== 전북·전남 요식업 데이터 수집 ===")
        df = collect_all(JEONBUK_CODES + JEONNAM_CODES)
        # 경로는 실행 위치와 무관하게 src 기준 고정
        out = Path(__file__).resolve().parent.parent / "data" / "raw" / "semas_food_jeonbuk_jeonnam.csv"
        out.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(out, index=False, encoding="utf-8-sig")
        print(df.head())
