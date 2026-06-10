"""
서울 상권 실데이터 병합기 — 점포-상권 + 추정매출-상권 (2021~2025, 5개년)
- 키 [기준_년분기_코드, 상권_코드, 서비스_업종_코드]로 inner join
- 요식업 9개 업종만 추출 (제과점 제외)
- 점포-상권 → 점포_수 / 추정매출-상권 → 당월_매출_금액
- 출력: data/raw/seoul_food_store_sales_2021_2025.csv
"""
import glob
import struct

import numpy as np
import pandas as pd

# 요식업 9개 업종 (서비스_업종_코드_명 정확매칭)
FOOD_SUBTYPES = [
    "분식전문점", "양식음식점", "일식음식점", "중식음식점", "치킨전문점",
    "커피-음료", "한식음식점", "패스트푸드점", "호프-간이주점",
]

# 점포-상권 2025 영문 헤더 → 한글 정규화 (다른 연도·추정매출 전부 한글)
#   v5.1: 기존 점포_수만 매핑 → 프랜차이즈·폐업·개업·유사업종까지 확장(피처 재료 살림)
STORE_EN2KO = {
    "stdr_yyqu_cd": "기준_년분기_코드", "trdar_se_cd": "상권_구분_코드",
    "trdar_se_cd_nm": "상권_구분_코드_명", "trdar_cd": "상권_코드",
    "trdar_cd_nm": "상권_코드_명", "svc_induty_cd": "서비스_업종_코드",
    "svc_induty_cd_nm": "서비스_업종_코드_명", "stor_co": "점포_수",
    "similr_induty_stor_co": "유사_업종_점포_수", "opbiz_rt": "개업_율",
    "opbiz_stor_co": "개업_점포_수", "clsbiz_rt": "폐업_률",
    "clsbiz_stor_co": "폐업_점포_수", "frc_stor_co": "프랜차이즈_점포_수",
}

KEY = ["기준_년분기_코드", "상권_코드", "서비스_업종_코드"]
ID_COLS = ["상권_구분_코드_명", "상권_코드_명", "서비스_업종_코드_명"]
# v5.1: 모델 피처(is_franchise·area_closure_rate·밀집도)의 실데이터 재료.
#   재고성 카운트(점포수류)=분기평균, 비율(개·폐업률)=분기평균으로 연 단위 집계.
STORE_NUM_COLS = ["점포_수", "유사_업종_점포_수", "프랜차이즈_점포_수"]
STORE_RATE_COLS = ["개업_율", "폐업_률"]

# 자치구 매핑 (v7): 영역-상권 shapefile(.dbf)의 TRDAR_CD→SIGNGU_CD_(자치구명).
#   실데이터엔 자치구 컬럼이 없음 → 영역 파일로 상권코드별 자치구를 결합해 '동네=자치구' 실현.
AREA_DBF_GLOB = "*영역-상권*.dbf"


def _read_dbf(path: str) -> pd.DataFrame:
    """순수 파이썬 DBF 속성테이블 리더 (geopandas 등 의존성 회피). 인코딩 UTF-8(.cpg) 가정."""
    with open(path, "rb") as f:
        data = f.read()
    numrec, hdrsize, recsize = struct.unpack("<IHH", data[4:12])
    fields, off = [], 32
    while data[off] != 0x0D:                      # 0x0D = 필드 디스크립터 종료
        raw = data[off:off + 32]
        name = raw[:11].split(b"\x00")[0].decode("latin1")
        fields.append((name, raw[16])); off += 32  # raw[16] = 필드 길이
    rows, pos = [], hdrsize
    for _ in range(numrec):
        rec = data[pos:pos + recsize]; pos += recsize
        if rec[:1] == b"*":                       # 삭제표시 레코드 skip
            continue
        c, row = 1, {}                            # c=1: 선행 삭제플래그 1바이트 건너뜀
        for name, flen in fields:
            row[name] = rec[c:c + flen].decode("utf-8", "replace").strip(); c += flen
        rows.append(row)
    return pd.DataFrame(rows)


def load_area_map():
    """상권_코드(int) → 자치구명 dict. 영역-상권 .dbf에서 추출. 파일 없으면 None."""
    files = glob.glob(AREA_DBF_GLOB)
    if not files:
        print("[경고] 영역-상권 .dbf 없음 → 자치구 매핑 생략(area_type 기준만 사용)")
        return None
    df = _read_dbf(files[0])
    df["상권_코드"] = pd.to_numeric(df["TRDAR_CD"], errors="coerce")
    df = df.dropna(subset=["상권_코드"])
    m = {int(c): g for c, g in zip(df["상권_코드"], df["SIGNGU_CD_"]) if g}
    print(f"[자치구매핑] {len(m)}개 상권코드 → 자치구 로드 ({df['SIGNGU_CD_'].nunique()}개 구)")
    return m


def _load(path, **kw):
    for enc in ("utf-8-sig", "cp949", "euc-kr"):
        try:
            return pd.read_csv(path, encoding=enc, **kw)
        except UnicodeDecodeError:
            continue
    raise ValueError(f"인코딩 실패: {path}")


def _norm(df):
    df.columns = [c.strip() for c in df.columns]
    df.rename(columns=STORE_EN2KO, inplace=True)
    return df


def build():
    store_files = sorted(glob.glob("서울시*상권분석서비스(점포-상권)_*.csv"))
    sales_files = sorted(glob.glob("서울시*상권분석서비스(추정매출-상권)_*.csv"))
    assert len(store_files) == len(sales_files) == 5, "5개년 파일이 다 있어야 함"

    merged = []
    for sf, vf in zip(store_files, sales_files):
        year = sf.split("_")[-1].replace("년.csv", "")
        store = _norm(_load(sf))[KEY + ID_COLS + STORE_NUM_COLS + STORE_RATE_COLS]
        sales = _norm(_load(vf, usecols=lambda c: c.strip() in KEY + ["당월_매출_금액"]))

        store = store[store["서비스_업종_코드_명"].isin(FOOD_SUBTYPES)]
        m = store.merge(sales, on=KEY, how="inner")  # 매출 있는 셀만
        print(f"  {year}: 점포(요식)={len(store):>6} → 매출조인={len(m):>6} ({len(m)/len(store):.0%})")
        merged.append(m)

    df = pd.concat(merged, ignore_index=True)
    df.sort_values(KEY, inplace=True)

    # v7: 자치구 결합 (영역-상권 .dbf) — 상권_코드 1:1 매핑
    area_map = load_area_map()
    if area_map:
        df["자치구"] = df["상권_코드"].map(area_map)
        print(f"[자치구매핑] 결합 후 결측 {df['자치구'].isna().mean():.1%} "
              f"(미매칭 상권코드 {df.loc[df['자치구'].isna(), '상권_코드'].nunique()}개)")

    out = "data/raw/seoul_food_store_sales_2021_2025.csv"
    df.to_csv(out, index=False, encoding="utf-8-sig")
    print(f"\n저장: {out} | {len(df)}행 × {df.shape[1]}열")
    print(f"분기: {df['기준_년분기_코드'].min()} ~ {df['기준_년분기_코드'].max()} "
          f"({df['기준_년분기_코드'].nunique()}개)")
    print(f"업종: {sorted(df['서비스_업종_코드_명'].unique())}")
    return df


CELL_BASE = ["연도", "상권_구분_코드_명", "상권_코드", "상권_코드_명",
             "서비스_업종_코드", "서비스_업종_코드_명"]


def add_features(df: pd.DataFrame, min_stores: int = 3) -> pd.DataFrame:
    """
    분기 패널 → 연 단위 집계 + 매출 변수 3종 산출 + 3대 문제 처리.
    관측단위: (연도 × 상권 × 업종) 셀. 매출은 '연매출'(4분기 합) 기준.

    매출 변수 3종 (합성데이터 스키마 대응):
      · sales_per_store      = 연매출 ÷ 연평균점포수  (← monthly_sales 대응, 수준)
      · sales_vs_area_pct ⭐  = 점포당연매출 ÷ 동연도·동업종 중앙값 −1  (상대 위치)
      · sales_growth_yoy_pct = (당해 − 전년) / 전년  (같은 셀, 연속연도)

    문제1 선택편향: 매출결측=영세셀(점포1~2개) 집중 → 연평균점포수>=min_stores(3)만.
       + 4분기 불완전 셀(7%) 제외(연매출 과소 방지).
    문제2 단위/편차: 점포당매출=셀 평균(개별가게 편차 관측불가, 근본한계).
       → cell_weight(=연평균점포수) 첨부 + 그룹평균은 weighted_group_mean()으로만.
    문제3 이상치: 소수점포 셀서 점포당매출 폭발 → 동연도·동업종 1~99% winsorize
       + log1p. 상대매출 기준선=중앙값(robust).
    """
    df = df.copy()
    df["연도"] = df["기준_년분기_코드"] // 10

    # v7: 자치구가 결합돼 있으면 셀 키에 포함(상권_코드와 1:1 → 행 증식 없음)
    cell = CELL_BASE + (["자치구"] if "자치구" in df.columns else [])

    # 문제1-a: 4분기 완전 셀만 (연매출 합산 정합)
    qkey = ["연도", "상권_코드", "서비스_업종_코드"]
    nq = df.groupby(qkey)["기준_년분기_코드"].transform("nunique")
    n0 = df[qkey].drop_duplicates().shape[0]
    df = df[nq == 4]

    # 연 단위 집계: 연매출=4분기 합 / 점포수·프랜차이즈·유사업종=4분기 평균(재고라 합산 금지)
    #   개·폐업률=4분기 평균(비율이므로 합산 금지). v5.1: 피처 재료 컬럼 동반 집계.
    agg = (df.groupby(cell, as_index=False)
             .agg(연_매출금액=("당월_매출_금액", "sum"),
                  연평균_점포수=("점포_수", "mean"),
                  연평균_유사업종점포수=("유사_업종_점포_수", "mean"),
                  연평균_프랜차이즈점포수=("프랜차이즈_점포_수", "mean"),
                  연평균_개업율=("개업_율", "mean"),
                  연평균_폐업율=("폐업_률", "mean")))

    # 문제1-b: 영세셀 제외
    n1 = len(agg)
    agg = agg[agg["연평균_점포수"] >= min_stores].copy()
    print(f"[문제1] 셀 {n0}(연·상권·업종) → 4분기완전 {n1} → 점포>={min_stores} {len(agg)}")

    # 매출수준 = 점포당 연매출
    agg["sales_per_store"] = agg["연_매출금액"] / agg["연평균_점포수"]
    agg["cell_weight"] = agg["연평균_점포수"]  # 문제2: 신뢰가중치

    # ── v5.1: 살린 컬럼 → 모델 피처 재료로 가공 (실데이터 셀 단위) ──
    # franchise_rate: 프랜차이즈 점포수 ÷ 전체 점포수 (셀의 가맹 비율).
    #   원자료에 프랜차이즈수>점포수 셀 존재(별도 누적분) → 0~1 clip. is_franchise 모수.
    agg["franchise_rate"] = (agg["연평균_프랜차이즈점포수"] / agg["연평균_점포수"]).clip(0, 1).round(3)
    # closure_rate_pct: 셀 폐업률(분기평균). 합성 area_closure_rate_pct의 실데이터 대응.
    agg["closure_rate_pct"] = agg["연평균_폐업율"].round(2)
    agg["open_rate_pct"] = agg["연평균_개업율"].round(2)
    # similar_store_count: 동종(유사업종) 점포수. 합성 same_category_density 근사.
    agg["similar_store_count"] = agg["연평균_유사업종점포수"].round(1)
    print(f"[v5.1] franchise_rate 업종중앙: "
          f"{agg.groupby('서비스_업종_코드_명')['franchise_rate'].median().sort_values(ascending=False).round(2).to_dict()}")

    # 문제3: 동연도·동업종 내 1~99% winsorize + log
    g = ["연도", "서비스_업종_코드"]
    lo = agg.groupby(g)["sales_per_store"].transform(lambda x: x.quantile(0.01))
    hi = agg.groupby(g)["sales_per_store"].transform(lambda x: x.quantile(0.99))
    agg["sales_per_store_w"] = agg["sales_per_store"].clip(lo, hi)
    agg["log_sales_per_store"] = np.log1p(agg["sales_per_store_w"])

    # ⭐상대매출: 점포당연매출(winsor) ÷ 동연도·동업종 중앙값 −1
    med = agg.groupby(g)["sales_per_store_w"].transform("median")
    agg["sales_vs_area_pct"] = ((agg["sales_per_store_w"] / med - 1) * 100).round(2)

    # 전년대비 성장률: 같은 (상권,업종) 셀, 연속연도만
    agg = agg.sort_values(["상권_코드", "서비스_업종_코드", "연도"])
    sc = agg.groupby(["상권_코드", "서비스_업종_코드"])
    prev = sc["sales_per_store_w"].shift(1)
    prev_yr = sc["연도"].shift(1)
    yoy = (agg["sales_per_store_w"] / prev - 1) * 100
    agg["sales_growth_yoy_pct"] = yoy.where(prev_yr == agg["연도"] - 1).round(2)

    print(f"[문제3] 상대매출 분위: "
          f"{agg['sales_vs_area_pct'].quantile([.01,.5,.99]).round(1).to_dict()}")
    print(f"[YoY] 산출된 셀: {agg['sales_growth_yoy_pct'].notna().sum()} "
          f"(2021은 전년없어 결측) | 중앙 {agg['sales_growth_yoy_pct'].median():.1f}%")
    return agg.reset_index(drop=True)


def weighted_group_mean(df: pd.DataFrame, by) -> pd.Series:
    """문제2: 그룹 점포당매출 평균은 가중평균(∑매출÷∑점포)으로만. mean() 금지."""
    agg = df.groupby(by).agg(매출합=("연_매출금액", "sum"), 점포합=("연평균_점포수", "sum"))
    return (agg["매출합"] / agg["점포합"]).rename("점포당매출_가중평균")


# 합성/모델이 '실제 서울 동네평균'을 기준으로 평가하도록 주입하는 벤치마크 테이블.
#   합성 generate()가 이를 읽어 ①매출 base ②프랜차이즈율 ③폐업률을 실측으로 쓰고,
#   sales_vs_area_pct를 '실제 평균 대비'로 계산(문제1·2 해결).
#   · seoul_benchmark.csv     = (area_type × 업종)  — 항상 생성(폴백·franchise/closure용)
#   · seoul_benchmark_gu.csv  = (자치구 × 업종) ⭐  — 영역 .dbf 있을 때만. '진짜 동네평균'(v7)
BENCHMARK_OUT = "data/processed/seoul_benchmark.csv"
BENCHMARK_GU_OUT = "data/processed/seoul_benchmark_gu.csv"


def build_benchmark(feat: pd.DataFrame, group=("area_type", "food_subtype"),
                    latest_only: bool = True) -> pd.DataFrame:
    """
    연 단위 피처(add_features 산출) → (group) 벤치마크 모수표.
    group: 출력 키. ("area_type","food_subtype") 또는 ("city","food_subtype").
    · monthly_sales_10k_med = 점포당 '연'매출(winsor) 중앙값 ÷12 ÷1만 → '월/만원' 단위(합성 스키마)
    · franchise_rate / closure_rate_pct / similar_store_count = 셀 중앙값(robust)
    latest_only: 최근 연도만(현재 수준 대표). False면 5개년 풀 중앙값.
    점포≥3·4분기완전·winsorize는 add_features에서 이미 처리됨(문제1·3) → 신뢰 셀만.
    """
    # 출력 키(영문) → 실데이터 컬럼명 매핑
    col = {"area_type": "상권_구분_코드_명", "food_subtype": "서비스_업종_코드_명", "city": "자치구"}
    src_keys = [col[g] for g in group]

    df = feat.copy()
    if any(k not in df.columns for k in src_keys):
        return None  # 자치구 미결합 등 → 호출측에서 skip
    if latest_only:
        y = df["연도"].max()
        df = df[df["연도"] == y]
        tag = f"{y}년"
    else:
        tag = "5개년풀"
    df = df.dropna(subset=src_keys)

    bm = (df.groupby(src_keys, as_index=False)
            .agg(monthly_sales_10k_med=("sales_per_store_w", lambda s: s.median() / 12 / 1e4),
                 franchise_rate=("franchise_rate", "median"),
                 closure_rate_pct=("closure_rate_pct", "median"),
                 similar_store_count=("similar_store_count", "median"),
                 n_cells=("sales_per_store_w", "size")))
    bm = bm.rename(columns={src: g for src, g in zip(src_keys, group)})
    bm["monthly_sales_10k_med"] = bm["monthly_sales_10k_med"].round(1)
    bm["franchise_rate"] = bm["franchise_rate"].round(3)
    bm["closure_rate_pct"] = bm["closure_rate_pct"].round(2)
    bm["similar_store_count"] = bm["similar_store_count"].round(1)
    bm = bm.sort_values(list(group)).reset_index(drop=True)
    print(f"[벤치마크/{tag}] {len(bm)}개 ({'×'.join(group)}) 셀 | "
          f"월매출중앙 {bm['monthly_sales_10k_med'].min():.0f}~{bm['monthly_sales_10k_med'].max():.0f}만원 | "
          f"셀당 표본 중앙 {bm['n_cells'].median():.0f}")
    return bm


if __name__ == "__main__":
    import os
    raw = build()
    print()
    feat = add_features(raw)
    out = "data/raw/seoul_food_annual_features_2021_2025.csv"
    feat.to_csv(out, index=False, encoding="utf-8-sig")
    print(f"\n저장: {out} | {len(feat)}행 × {feat.shape[1]}열")
    os.makedirs(os.path.dirname(BENCHMARK_OUT), exist_ok=True)

    # ① (area_type × 업종) 벤치마크 — 항상 생성(폴백·franchise/closure 기준)
    bm = build_benchmark(feat, group=("area_type", "food_subtype"))
    bm.to_csv(BENCHMARK_OUT, index=False, encoding="utf-8-sig")
    print(f"저장: {BENCHMARK_OUT} | {len(bm)}행 × {bm.shape[1]}열")

    # ② (자치구 × 업종) 벤치마크 ⭐ — 영역 .dbf로 자치구 결합된 경우만
    bm_gu = build_benchmark(feat, group=("city", "food_subtype"))
    if bm_gu is not None:
        bm_gu.to_csv(BENCHMARK_GU_OUT, index=False, encoding="utf-8-sig")
        print(f"저장: {BENCHMARK_GU_OUT} | {len(bm_gu)}행 × {bm_gu.shape[1]}열")
    else:
        print("자치구 벤치마크 skip (영역-상권 .dbf 없음)")
