"""
모델 영속화 — train() 결과(메모리)를 디스크 아티팩트로 저장/로드.

저장 포맷 [설계]:
- LightGBM Booster → Booster.save_model() 텍스트(.txt).
  · 사람이 읽을 수 있어 피처 순서·트리 검증 가능, 라이브러리 버전 변화에 안정, 감사(audit) 추적 유리.
- 인코더·메타 → joblib(sklearn 표준). LabelEncoder.classes_(numpy) 직렬화에 적합.
  · joblib/pickle은 로드 시 코드실행 위험 → '우리가 만든 아티팩트'만 로드(외부 입력 금지).

아티팩트 레이아웃:
  <dir>/
    boosters/<h>_f<i>.txt        (호라이즌 × fold)
    preprocess.joblib            (encoders + feature_cols + 임계값 등 추론 메타)
    manifest.json                (버전·생성시각·성능·구조 — 감사/원자적 교체용)
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import lightgbm as lgb

import model as M

PREPROCESS_FILE = "preprocess.joblib"
MANIFEST_FILE = "manifest.json"
BOOSTERS_DIR = "boosters"


def save_artifacts(result: dict, out_dir: str | Path) -> Path:
    """train() 결과를 out_dir에 저장. 디렉터리 단위 = 원자적 교체/롤백 단위."""
    out_dir = Path(out_dir)
    (out_dir / BOOSTERS_DIR).mkdir(parents=True, exist_ok=True)

    # 1) Booster 텍스트 저장
    folds_per_horizon = {}
    for h, hres in result["horizons"].items():
        models = hres["models"]
        folds_per_horizon[h] = len(models)
        for i, booster in enumerate(models):
            booster.save_model(str(out_dir / BOOSTERS_DIR / f"{h}_f{i}.txt"))

    # 2) 인코더 + 추론 메타 (model.score/explain이 의존하는 값 동결)
    joblib.dump(
        {
            "encoders": result["encoders"],
            "feature_cols": M.FEATURE_COLS,
            "categorical_cols": M.CATEGORICAL_COLS,
            "primary_horizon": M.PRIMARY_HORIZON,
            "triage_thresholds": M.TRIAGE_THRESHOLDS,
            "time_threshold": M.TIME_THRESHOLD,
        },
        out_dir / PREPROCESS_FILE,
    )

    # 3) manifest (성능·버전·구조 — 추론엔 불필요하나 감사/검증용)
    manifest = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "lightgbm_version": lgb.__version__,
        "horizons": list(result["horizons"].keys()),
        "folds_per_horizon": folds_per_horizon,
        "feature_cols": M.FEATURE_COLS,
        "metrics": {
            h: {"auc": hres.get("auc"), "ap": hres.get("ap")}
            for h, hres in result["horizons"].items()
        },
    }
    (out_dir / MANIFEST_FILE).write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return out_dir


def load_artifacts(in_dir: str | Path) -> dict:
    """
    저장 아티팩트를 model.score/explain_row가 그대로 쓰는 result dict로 복원.
    반환: {"horizons": {h: {"models": [Booster,...]}}, "encoders": {...},
           "meta": {...}, "metrics": {h: {"auc","ap"}}}

    ⚠️ #7: 로드본 horizons[h]에는 'models'만 있고 train() 때의 'auc'/'ap'/'oof'는 없다.
    성능지표는 result['horizons'][h]['auc']가 아니라 **result['metrics'][h]['auc']**
    (=manifest.json)에서 읽을 것. 'oof'는 저장 안 함(필요 시 별도 oof_predictions.csv).
    """
    in_dir = Path(in_dir)
    manifest = json.loads((in_dir / MANIFEST_FILE).read_text(encoding="utf-8"))
    meta = joblib.load(in_dir / PREPROCESS_FILE)

    horizons = {}
    for h, n_folds in manifest["folds_per_horizon"].items():
        models = [
            lgb.Booster(model_file=str(in_dir / BOOSTERS_DIR / f"{h}_f{i}.txt"))
            for i in range(n_folds)
        ]
        horizons[h] = {"models": models}

    return {"horizons": horizons, "encoders": meta["encoders"], "meta": meta,
            "metrics": manifest.get("metrics", {})}
