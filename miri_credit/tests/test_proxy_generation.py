import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model
import synthetic_data


class ProxyGenerationTest(unittest.TestCase):
    def test_generate_targets_jeonbuk_jeonnam_with_seoul_benchmark_proxy(self):
        df = synthetic_data.generate(200)

        self.assertEqual({"전라북도", "전라남도"}, set(df["province"]))
        self.assertTrue(set(df["city"]).issubset(set(synthetic_data.JEONBUK_CITIES + synthetic_data.JEONNAM_CITIES)))
        self.assertNotIn("서울특별시", set(df["province"]))

    def test_standard_model_files_are_named_as_proxy_outputs(self):
        self.assertIn("proxy", model.DATA_PATH.name)
        self.assertIn("jeonbuk_jeonnam", model.DATA_PATH.name)
        self.assertEqual("synthetic_food_jeonbuk_jeonnam_proxy.csv", model.DATA_PATH.name)
        self.assertEqual("scored_jeonbuk_jeonnam_proxy.csv", model.SCORED_OUTPUT_PATH.name)


if __name__ == "__main__":
    unittest.main()
