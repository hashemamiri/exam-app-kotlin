#!/usr/bin/env python3
import unittest
from reference_bank_cache_contract import read_version, shared_version, request_has_version

class CacheContractTest(unittest.TestCase):
    def models(self, v): return '    const val SHARD_VERSION = "' + v + '"'
    def site(self, v): return "  var SHARD_VERSION = '" + v + "';"
    def test_current_shared_version(self):
        self.assertEqual(shared_version(self.models('physics-g10-shared-v1'), self.site('physics-g10-shared-v1')), 'physics-g10-shared-v1')
    def test_legacy_matching_version_supported(self):
        self.assertEqual(shared_version(self.models('v3630'), self.site('v3630')), 'v3630')
    def test_mismatch_fails(self):
        with self.assertRaises(ValueError): shared_version(self.models('one'), self.site('two'))
    def test_empty_fails(self):
        with self.assertRaises(ValueError): read_version(self.site(''), 'javascript')
    def test_missing_fails(self):
        with self.assertRaises(ValueError): read_version('// nothing', 'javascript')
    def test_duplicate_fails(self):
        with self.assertRaises(ValueError): read_version(self.site('a')+'\n'+self.site('a'), 'javascript')
    def test_malformed_fails(self):
        with self.assertRaises(ValueError): read_version(self.models('bad value'), 'kotlin')
    def test_commented_assignment_not_accepted(self):
        with self.assertRaises(ValueError): read_version('// '+self.site('a'), 'javascript')
    def test_valid_request(self): self.assertTrue(request_has_version('https://example.invalid/a?v=abc&x=1', 'abc'))
    def test_missing_query_rejected(self): self.assertFalse(request_has_version('https://example.invalid/a', 'abc'))
    def test_stale_query_rejected(self): self.assertFalse(request_has_version('https://example.invalid/a?v=old', 'abc'))
    def test_duplicate_query_rejected(self): self.assertFalse(request_has_version('https://example.invalid/a?v=abc&v=abc', 'abc'))
    def test_fragment_is_not_query(self): self.assertFalse(request_has_version('https://example.invalid/a#?v=abc', 'abc'))
    def test_prefix_match_not_enough(self): self.assertFalse(request_has_version('https://example.invalid/a?v=abc-extra', 'abc'))

if __name__ == '__main__': unittest.main(verbosity=2)
