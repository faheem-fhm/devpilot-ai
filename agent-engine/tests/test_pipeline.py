"""Pipeline tests for Intent Detection, Task Classification, Code Validator, and EXPLAIN/DEBUG/GENERATE routing."""
import asyncio
import tempfile
import unittest
from pathlib import Path

from agents.classifier import detect_intent_and_classify
from agents.validator import validate_operations
from tools.filesystem import WorkspaceFS


class TestAgentPipeline(unittest.TestCase):
    def test_classifies_generate_debug_explain(self) -> None:
        gen = asyncio.run(detect_intent_and_classify("Build a student management API", []))
        self.assertEqual(gen["task_class"], "GENERATE")
        self.assertEqual(gen["route"], "CODING")

        dbg = asyncio.run(detect_intent_and_classify("Fix the failing test error in app.py", [{"path": "app.py"}]))
        self.assertEqual(dbg["task_class"], "DEBUG")
        self.assertEqual(dbg["route"], "FIX CODE")

        exp = asyncio.run(detect_intent_and_classify("Explain how app.py works", [{"path": "app.py"}]))
        self.assertEqual(exp["task_class"], "EXPLAIN")
        self.assertEqual(exp["route"], "ANALYSIS")

    def test_code_validator_catches_syntax_error(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            fs = WorkspaceFS(Path(tmp))
            bad = validate_operations([{"tool": "create_file", "path": "broken.py", "content": "def foo(:\n  pass\n"}], fs)
            self.assertFalse(bad["passed"])
            self.assertTrue(any("SyntaxError" in i for i in bad["issues"]))

            good = validate_operations([{"tool": "create_file", "path": "ok.py", "content": "def foo():\n    return 1\n"}], fs)
            self.assertTrue(good["passed"])


if __name__ == "__main__":
    unittest.main()
