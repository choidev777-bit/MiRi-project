"""
5000 합성차주 실주소·밀집도 샘플 빌더 (전북·전남 census 기반, API 호출 0).
- jeonla_food_stores.csv(census 65k) 에서 5000개 업소를 '무작위' 샘플 → 업소수 많은 시군일수록
  더 많이 뽑힘(= 업소수 비율 배정, 사용자 로직). 각 샘플은 실제 [시군·도로명·좌표].
- 각 샘플 좌표 반경 500m 밀집도를 census로 로컬 계산(haversine) → 9업종별 근접 업소수 벡터.
  · 학습 시: same = 벡터[차주 업종], diff = 전체 − same (self 제외).
- heroes 5명도 동일 방식으로 재계산(지오코딩 좌표 사용) → 학습·데모 방법론 일치.

실행: uv run python src/build_jeonla_locations.py
입력: data/raw/jeonla_food_stores.csv (build_jeonla_census.py 산출)
출력: data/processed/jeonla_borrower_locations.csv (5000행: city·좌표·n_<업종>·n_total)
      hero_density.csv (5명, 로컬 방법으로 갱신)
"""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
CENSUS_PATH = ROOT / "data" / "raw" / "jeonla_food_stores.csv"
OUT_PATH = ROOT / "data" / "processed" / "jeonla_borrower_locations.csv"
HERO_OUT = ROOT / "hero_density.csv"

N_SAMPLE = 5000
RADIUS_M = 500.0
SEED = 42

# 9개 대표 업종 키 (synthetic_data FOOD_SUBTYPES와 정합)
CATS = ["han", "jung", "il", "yang", "fast", "bunsik", "coffee", "chicken", "hof"]
SUBTYPE_CAT = {
    "한식음식점": "han", "중식음식점": "jung", "일식음식점": "il", "양식음식점": "yang",
    "패스트푸드점": "fast", "분식전문점": "bunsik", "커피-음료": "coffee",
    "치킨전문점": "chicken", "호프-간이주점": "hof",
}


def cat_of(scls: str) -> str:
    """소진공 소분류코드(indsSclsCd) → 9업종 키. 매칭 없으면 'etc'(총계엔 포함, same엔 미포함)."""
    if not isinstance(scls, str):
        return "etc"
    if scls.startswith("I201"): return "han"
    if scls.startswith("I202"): return "jung"
    if scls.startswith("I203"): return "il"
    if scls.startswith("I204"): return "yang"
    if scls.startswith("I211"): return "hof"
    if scls == "I21201": return "coffee"
    if scls == "I21006": return "chicken"
    if scls == "I21007": return "bunsik"
    if scls in ("I21003", "I21004", "I21005"): return "fast"  # 피자·버거·토스트
    return "etc"


def normalize_city(signgu_nm: str) -> str:
    """census 시군구명 → synthetic city명 (전주 완산/덕진구 → 전주시)."""
    return signgu_nm.replace(" 완산구", "").replace(" 덕진구", "")


def build_local_density(lon_arr, lat_arr, cat_arr):
    """census 좌표배열 클로저 → 한 점 반경 500m의 9업종별 근접 업소수 계산 함수 반환."""
    lat_rad = np.radians(lat_arr)
    lon_rad = np.radians(lon_arr)

    def density(lon, lat, exclude_idx=None):
        # 바운딩박스 1차 필터(정확 haversine 비용 절감)
        dlat = RADIUS_M / 111_320.0
        dlon = RADIUS_M / (111_320.0 * np.cos(np.radians(lat)) + 1e-9)
        box = (np.abs(lat_arr - lat) <= dlat) & (np.abs(lon_arr - lon) <= dlon)
        idx = np.where(box)[0]
        if exclude_idx is not None:
            idx = idx[idx != exclude_idx]
        if len(idx) == 0:
            return {c: 0 for c in CATS}, 0
        # haversine 정밀 필터
        p_lat, p_lon = np.radians(lat), np.radians(lon)
        dphi = lat_rad[idx] - p_lat
        dlmb = lon_rad[idx] - p_lon
        a = np.sin(dphi / 2) ** 2 + np.cos(p_lat) * np.cos(lat_rad[idx]) * np.sin(dlmb / 2) ** 2
        dist = 6_371_000.0 * 2 * np.arcsin(np.sqrt(a))
        near = idx[dist <= RADIUS_M]
        counts = {c: 0 for c in CATS}
        for i in near:
            c = cat_arr[i]
            if c in counts:
                counts[c] += 1
        return counts, len(near)

    return density


def main():
    census = pd.read_csv(CENSUS_PATH, encoding="utf-8-sig")
    census = census.dropna(subset=["lon", "lat", "indsSclsCd"]).reset_index(drop=True)
    lon_arr = census["lon"].to_numpy()
    lat_arr = census["lat"].to_numpy()
    cat_arr = np.array([cat_of(s) for s in census["indsSclsCd"]])
    density = build_local_density(lon_arr, lat_arr, cat_arr)

    # ── 5000 샘플 (census에서 무작위 = 업소수 비율 배정) ──
    rng = np.random.default_rng(SEED)
    sample_idx = rng.choice(len(census), size=N_SAMPLE, replace=True)
    rows = []
    for j in sample_idx:
        lon, lat = lon_arr[j], lat_arr[j]
        counts, total = density(lon, lat, exclude_idx=j)
        row = {
            "city": normalize_city(census.at[j, "signguNm"]),
            "road_addr": census.at[j, "rdnmAdr"],
            "lon": round(float(lon), 6), "lat": round(float(lat), 6),
            "n_total": total,
        }
        for c in CATS:
            row[f"n_{c}"] = counts[c]
        rows.append(row)
    out = pd.DataFrame(rows)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_PATH, index=False, encoding="utf-8-sig")
    print(f"[저장] {OUT_PATH.name} | {len(out)}행")
    print("  city 분포(상위5):")
    print(out["city"].value_counts().head(5).to_string())
    print(f"  n_total 평균={out.n_total.mean():.1f} (min={out.n_total.min()}, max={out.n_total.max()})")

    # ── heroes 5명 로컬 방식 재계산 (지오코딩 좌표) ──
    heroes = [
        ("B-HERO-001", "정읍 한식당", 126.85477, 35.56563, "han"),
        ("B-HERO-002", "군산 카페온", 126.71563, 35.97071, "coffee"),
        ("B-HERO-003", "전주 치킨마루", 127.10594, 35.81689, "chicken"),
        ("B-HERO-004", "목포 분식집", 126.43354, 34.79683, "bunsik"),
        ("B-HERO-005", "여수 일식당", 127.66764, 34.75919, "il"),
    ]
    hrows = []
    for bid, name, lon, lat, cat in heroes:
        counts, total = density(lon, lat)
        same = counts[cat]
        hrows.append({"borrower_id": bid, "business_name": name, "lon": lon, "lat": lat,
                      "subtype_cat": cat, "same_density": same, "diff_density": total - same,
                      "n_total": total})
    hdf = pd.DataFrame(hrows)
    hdf.to_csv(HERO_OUT, index=False, encoding="utf-8-sig")
    print(f"\n[저장] {HERO_OUT.name} | heroes 5명 (로컬 방식)")
    print(hdf[["borrower_id", "subtype_cat", "same_density", "diff_density", "n_total"]].to_string(index=False))


if __name__ == "__main__":
    main()
