"""miri_credit/src(이재용) bare-import 모듈을 백엔드에서 import 가능하게 하는 부트스트랩.

배경: 이재용 코드는 `import model`, `import score_service`처럼 **src 디렉터리를 sys.path
루트로 가정하는 bare import**를 쓴다(패키지가 아님, __init__.py 없음). 팀 원칙은
'점수 로직 재구현 ❌ · wrap만 ⭕ · 이재용 코드 0줄 수정'이므로, 백엔드는 코드를 고치는
대신 **import 직전에 src 경로를 sys.path에 넣어** 그 가정을 만족시킨다.

사용: 백엔드 어디서든 `from app import miri_credit_bridge as mc` 한 번이면
이후 `mc.assess_borrower(...)`, `mc.ScoreService` 등으로 접근한다. 직접 `import
score_service`를 흩뿌리지 않고 **이 모듈을 단일 관문**으로 둔다(경계 명확화).

주의: 이 부트스트랩은 import 부수효과(sys.path 변경)에 의존하므로, 이 모듈을 먼저
import해야 아래 재노출이 동작한다. 모듈 import는 1회 캐시되어 부수효과도 1회만 적용.
"""
from __future__ import annotations

import sys

from app.config import MIRI_CREDIT_SRC

_src = str(MIRI_CREDIT_SRC)
if _src not in sys.path:
    sys.path.insert(0, _src)

# ── 부트스트랩 후 재노출 (백엔드는 이 관문으로만 miri_credit에 접근) ──
import assessment  # noqa: E402
import borrower_adapter  # noqa: E402
import crisis_type  # noqa: E402
import funding  # noqa: E402
import intervention_mask  # noqa: E402  (개선루프 1 — 재학습 인과 분리: 개입 차주 학습셋 제외)
import label_store  # noqa: E402  (개선루프 1 — 라벨 적재기: 스냅샷·이벤트 → 성숙 학습셋)
import matching  # noqa: E402
import model  # noqa: E402  (REASON_TEMPLATES 등 라벨 SSOT 재사용 — STAGE 1 grounding)
import model_gate  # noqa: E402  (개선루프 1 — 검증 게이트: 4과목 판정 + promote)
import persist  # noqa: E402  (STAGE 5 재학습 산출물 저장/로드 — save_artifacts/load_artifacts)
import score_service  # noqa: E402
from assessment import RiskAssessment, assess_borrower, assess_dataframe  # noqa: E402
from score_service import DataUnavailable, RiskScore, ScoreService, ShapItem, ShapTopN  # noqa: E402

__all__ = [
    # 모듈
    "assessment",
    "borrower_adapter",
    "crisis_type",
    "funding",
    "intervention_mask",
    "label_store",
    "matching",
    "model",
    "model_gate",
    "persist",
    "score_service",
    # 핵심 진입점·계약
    "assess_borrower",
    "assess_dataframe",
    "RiskAssessment",
    "ScoreService",
    "RiskScore",
    "ShapItem",
    "ShapTopN",
    "DataUnavailable",
]
