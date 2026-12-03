#!/usr/bin/env python3
"""Offline integration source guards. Runtime policy/UI tests are also supplied in JUnit/Node."""
from pathlib import Path
import re,unittest
ROOT=Path(__file__).resolve().parent.parent
class Integration(unittest.TestCase):
 def setUp(self):
  self.vm=(ROOT/'app/src/main/java/ir/exam/app/ui/bank/QuestionBankViewModel.kt').read_text()
  self.js=(ROOT/'site/src/refbank.js').read_text()
 def test_android_filter(self):
  body=self.vm.split('val referenceFiltered:')[1].split('val referencePages:')[0]
  self.assertIn('ReferenceBankSelectionPolicy.isSelectable(r.id, r.grade, referenceGrade)',body)
 def test_android_single_before_and_after_read(self):
  body=self.vm.split('fun addReference(row:')[1].split('fun addReferenceMany(')[0]
  self.assertLess(body.index('ReferenceBankSelectionPolicy.isSelectable(row.id'),body.index('referenceQuestion(rowGrade(row), row.id)'))
  self.assertIn('ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, rowGrade(row))',body)
 def test_android_bulk_and_stale_picks(self):
  body=self.vm.split('fun addReferenceMany(')[1]
  self.assertIn('ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, grade)',body)
  self.assertIn('return@update st.copy(referencePicked = st.referencePicked - id)',self.vm)
  self.assertNotIn('get() = referencePicked.size',self.vm)
 def test_web_single_bulk_final_gate(self):
  body=self.js.split('function addRows(rows) {')[1].split('function preview(')[0]
  self.assertIn('rows = rows.filter(function (r) { return referenceSelectable(r, st.grade); });',body)
  self.assertIn('referenceSelectable(all[String(r.id)], Number(g))',body)
  self.assertIn("if (!referenceSelectable(p)) throw new Error('REFERENCE_QUESTION_QUARANTINED')",self.js)
 def test_raw_repository_unchanged_policy_is_selection_only(self):
  p=(ROOT/'app/src/main/java/ir/exam/app/domain/bank/ReferenceBankSelectionPolicy.kt').read_text()
  self.assertNotIn('java.io',p);self.assertNotIn('delete',p.replace('deletion',''))
  self.assertIn('2420582L',p);self.assertNotIn('2363860L',p)
 def test_cross_platform_policy_version(self):
  p=(ROOT/'app/src/main/java/ir/exam/app/domain/bank/ReferenceBankSelectionPolicy.kt').read_text()
  self.assertIn('biology-g10-quarantine-v1',p);self.assertIn('biology-g10-quarantine-v1',self.js)
 def test_built_chunk_contains_policy(self):
  index=(ROOT/'site/index.html').read_text();name=re.search(r'panels\.[0-9a-f]+\.js',index).group()
  data=(ROOT/'site'/name).read_text()
  self.assertIn('biology-g10-quarantine-v1',data);self.assertIn('REFERENCE_QUESTION_QUARANTINED',data)
if __name__=='__main__':unittest.main(verbosity=2)
