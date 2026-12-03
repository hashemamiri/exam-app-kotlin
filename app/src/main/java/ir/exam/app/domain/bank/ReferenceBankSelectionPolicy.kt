package ir.exam.app.domain.bank

/** V382: selection-only quarantine. Raw records and stored exams are not changed.
 * Applies even to legacy cached rows without new metadata. Unrelated IDs/grades stay eligible.
 */
object ReferenceBankSelectionPolicy {
    const val VERSION = "biology-g10-quarantine-v1"
    const val QUARANTINED_ID = 2420582L

    fun isSelectable(id: Long, grade: Int = 0, contextGrade: Int = 0): Boolean {
        if (id != QUARANTINED_ID) return true
        if (grade == 10 || contextGrade == 10) return false
        // Unknown grade is fail-closed for this one ID, never inferred from subject/track.
        return grade in 1..12 || contextGrade in 1..12
    }
}
