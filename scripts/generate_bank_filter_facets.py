#!/usr/bin/env python3
"""Generate filter labels only, never question IDs/text/options/keys/answers/images.
Run after a reviewed metadata snapshot changes. Does not download/publish anything.
"""
from pathlib import Path
import json
R=Path(__file__).resolve().parent.parent
p=json.loads((R/'scripts/fixtures/bank_filter_facets_v424.json').read_text());facets=p['facets']
allowed={'grade','track','subject','shared_bank','eligible_tracks','chapters','types','count'}
assert all(set(f)==allowed and 1<=f['grade']<=12 for f in facets)
j=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
def ks(v):return j(v).replace('$','\\$')
def kl(v):return 'listOf('+','.join(ks(x) for x in v)+')' if v else 'emptyList()'
js="/* Generated filter labels only; source SHA256 "+p['source_json_sha256']+". No question content. */\n(function(root){'use strict';\nvar facets="+j([{k:v for k,v in f.items() if k!='count'} for f in facets])+";\nvar rows=[];facets.forEach(function(f){var base={id:0,grade:f.grade,track:f.track,subject:f.subject,shared_bank:f.shared_bank,eligible_tracks:f.eligible_tracks};rows.push(base);f.chapters.forEach(function(c){rows.push(Object.assign({},base,{chapter:c}));});f.types.forEach(function(t){rows.push(Object.assign({},base,{type_fa:t}));});});\nroot.BankFilterFacets={sourceSHA256:"+j(p['source_json_sha256'])+",rows:rows};\n})(window);\n"
(R/'site/src/bankfacets.js').write_text(js)
kt='package ir.exam.app.domain.bank\n\n/** Generated local filter metadata only; never passed to selection/results/drafts. */\nobject ReferenceBankFilterFacets {\n    const val SOURCE_SHA256 = '+ks(p['source_json_sha256'])+'\n    private data class Facet(val seed: ReferenceBankRow, val chapters: List<String>, val types: List<String>)\n'
for g in range(1,13):
 kt+='    private fun grade'+str(g)+'(): List<Facet> = '+('listOf(\n' if any(f['grade']==g for f in facets) else 'emptyList()\n')
 for f in facets:
  if f['grade']==g:
   kt+='        Facet(ReferenceBankRow(id = 0L, grade = '+str(g)+', track = '+ks(f['track'])+', subject = '+ks(f['subject'])+', sharedBank = '+ks(f['shared_bank'])+', eligibleTracks = '+kl(f['eligible_tracks'])+'), '+kl(f['chapters'])+', '+kl(f['types'])+'),\n'
 if any(f['grade']==g for f in facets):kt+='    )\n'
kt+='    val rows: List<ReferenceBankRow> by lazy {\n        ('+' + '.join('grade'+str(g)+'()' for g in range(1,13))+').flatMap { f ->\n            listOf(f.seed) + f.chapters.map { f.seed.copy(chapter = it) } + f.types.map { f.seed.copy(typeFa = it) }\n        }\n    }\n}\n'
(R/'app/src/main/java/ir/exam/app/domain/bank/ReferenceBankFilterFacets.kt').write_text(kt)
