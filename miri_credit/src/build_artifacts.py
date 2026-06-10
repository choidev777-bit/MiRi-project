"""
배치 학습 → 모델 아티팩트 저장 (하이브리드의 '배치' 측).

ScoreService.load_model()이 읽을 아티팩트를 생성한다.
  uv run python src/build_artifacts.py                # 고정 CSV 로드 → 학습 → 저장
  uv run python src/build_artifacts.py --regenerate   # 합성데이터 새로 생성 후 학습
  uv run python src/build_artifacts.py --out artifacts/model_v8

모델 동작 기준은 model.py. 본 스크립트는 train() 호출 + 저장만 한다.
"""
import argparse
from pathlib import Path

import model as M
import persist

DEFAULT_OUT = M.ROOT / "artifacts" / "model_latest"


def main() -> None:
    parser = argparse.ArgumentParser(description="미리 EWS 모델 아티팩트 빌드")
    parser.add_argument("--regenerate", action="store_true",
                        help="합성데이터를 새로 생성·저장 후 학습")
    parser.add_argument("--out", default=str(DEFAULT_OUT),
                        help=f"아티팩트 저장 경로 (기본: {DEFAULT_OUT})")
    args = parser.parse_args()

    print("=== 데이터 로드 ===")
    df = M.load_dataset(regenerate=args.regenerate)

    print("\n=== 멀티호라이즌 모델 학습 (5-Fold CV) ===")
    result = M.train(df)

    out = persist.save_artifacts(result, args.out)
    rel = out.relative_to(M.ROOT) if out.is_relative_to(M.ROOT) else out
    print(f"\n[저장] 아티팩트: {rel}")
    print("  - boosters/<h>_f<i>.txt (Booster 텍스트)")
    print("  - preprocess.joblib (encoders + meta)")
    print("  - manifest.json (버전·성능)")


if __name__ == "__main__":
    main()
