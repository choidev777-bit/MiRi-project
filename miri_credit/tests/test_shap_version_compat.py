"""
SHAP 버전 호환 회귀 (3번 / §4 #8) — _normalize_binary_shap 가 0.51/0.52/미래 3D 반환형을
(n_samples, n_features) 양성클래스(class1) 기여로 동일하게 통일하는지 고정.

배경(0.52 격리검증, §12): shap 0.51=list[ndarray] / 0.52=2D ndarray(가법성으로 class1 확인).
어느 형태든 같은 class1 기여를 뽑아야 위기유형·SHAP이 버전에 흔들리지 않는다.

실행: uv run python -m unittest tests.test_shap_version_compat
"""
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from model import _normalize_binary_shap

# class1 기여(정답). class0 = 부호 반대(이진 SHAP 관례)로 둬서 잘못된 클래스 선택을 잡는다.
CLASS1 = np.arange(12, dtype=float).reshape(3, 4)
CLASS0 = -CLASS1


class ShapVersionCompatTest(unittest.TestCase):
    def test_list_051(self):
        # 0.51: list[class0, class1] → class1
        got = _normalize_binary_shap([CLASS0, CLASS1])
        np.testing.assert_array_equal(got, CLASS1)

    def test_2d_052(self):
        # 0.52: 2D ndarray (n, f) 그대로
        got = _normalize_binary_shap(CLASS1.copy())
        np.testing.assert_array_equal(got, CLASS1)

    def test_3d_future(self):
        # 미래: 3D ndarray (n, f, classes) → [:, :, 1]
        arr3d = np.stack([CLASS0, CLASS1], axis=2)   # (3, 4, 2)
        got = _normalize_binary_shap(arr3d)
        np.testing.assert_array_equal(got, CLASS1)

    def test_single_class_list(self):
        # list 길이 1(단일 출력) → 그 배열
        got = _normalize_binary_shap([CLASS1])
        np.testing.assert_array_equal(got, CLASS1)

    def test_shape_contract(self):
        # 어느 입력형이든 (n_samples, n_features) 보장
        for x in ([CLASS0, CLASS1], CLASS1.copy(), np.stack([CLASS0, CLASS1], axis=2)):
            self.assertEqual(_normalize_binary_shap(x).shape, (3, 4))


if __name__ == "__main__":
    unittest.main()
