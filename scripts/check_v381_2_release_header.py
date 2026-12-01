#!/usr/bin/env python3
"""Check both old source assertions use the same generic header rule, not V36."""
from pathlib import Path
import re, unittest
ROOT = Path(__file__).resolve().parent.parent
class ReleaseHeaderChecks(unittest.TestCase):
    def test_valid_headers(self):
        for s in ('V360 (اپ)', 'V381.2 (اپ)', 'V499 (اپ)'):
            self.assertRegex(s, r'^V\d{3}(\.\d+)?\b')
    def test_invalid_headers(self):
        for s in ('', 'V36 (اپ)', '381 (اپ)', 'prefix V381 (اپ)', 'V381x (اپ)'):
            self.assertIsNone(re.search(r'^V\d{3}(\.\d+)?\b', s))
    def test_both_legacy_methods_are_generic(self):
        for name, method in [('V359_StudentTimingTest.kt','fun versionAndChangelogAgree()'),('V360_ReferenceBankTest.kt','fun versionAndChangelogAgreeWithV360()')]:
            text = (ROOT/'app/src/test/java/ir/exam/app'/name).read_text()
            body = text.split(method, 1)[1]
            self.assertNotIn('first.startsWith("V36")', body)
            self.assertIn('Regex("^V\\\\d{3}(\\\\.\\\\d+)?\\\\b")', body)
            self.assertIn('first.contains("اپ $version")', body)
    def test_actual_version_and_title_agree(self):
        version=(ROOT/'text/APP_VERSION.txt').read_text().strip()
        first=(ROOT/'text/CHANGELOG_FA.txt').read_text().splitlines()[0]
        self.assertRegex(version,r'^\d{1,2}\.\d{2}\.\d{2}$')
        self.assertRegex(first,r'^V\d{3}(\.\d+)?\b')
        self.assertIn('اپ '+version,first)
if __name__=='__main__': unittest.main(verbosity=2)
