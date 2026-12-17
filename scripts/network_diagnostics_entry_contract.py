"""Offline source contract: retired sign-in diagnostics vs V423 opt-in profile support.
No Android runtime/network changes. Comments and strings cannot satisfy a rule.
"""
import re


def kotlin_code(source: str) -> str:
    """Mask Kotlin strings/chars and nested comments while preserving source offsets."""
    out = list(source)
    i = 0
    while i < len(source):
        start = i
        if source.startswith('//', i):
            end = source.find('\n', i + 2)
            i = len(source) if end < 0 else end
        elif source.startswith('/*', i):
            i += 2
            depth = 1
            while i < len(source) and depth:
                if source.startswith('/*', i):
                    depth += 1
                    i += 2
                elif source.startswith('*/', i):
                    depth -= 1
                    i += 2
                else:
                    i += 1
        elif source.startswith('"""', i):
            end = source.find('"""', i + 3)
            i = len(source) if end < 0 else end + 3
        elif source[i] in ('"', "'"):
            quote = source[i]
            i += 1
            while i < len(source):
                if source[i] == '\\':
                    i += 2
                elif source[i] == quote:
                    i += 1
                    break
                else:
                    i += 1
        else:
            i += 1
            continue
        for n in range(start, min(i, len(source))):
            if source[n] != '\n':
                out[n] = ' '
    return ''.join(out)


def diagnostics_entry_errors(source: str, *, allow_profile: bool = False) -> list[str]:
    code = kotlin_code(source)
    calls = list(re.finditer(r'\bNetworkDiagnosticsCard\s*\(', code))
    if not allow_profile:
        return ['diagnostics entry reintroduced'] if calls else []
    if len(calls) != 1:
        return ['profile must contain exactly one explicit opt-in diagnostics entry']
    call = calls[0]
    # The entry must be in one LazyColumn item with its own local, initially closed state.
    blocks = []
    for item in re.finditer(r'\bitem\s*\{', code):
        start = code.index('{', item.start())
        depth = 1
        end = start + 1
        while end < len(code) and depth:
            if code[end] == '{':
                depth += 1
            elif code[end] == '}':
                depth -= 1
            end += 1
        if depth == 0 and start < call.start() < end:
            blocks.append((start, end))
    if not blocks:
        return ['profile diagnostics must be isolated in a settings item']
    start, end = min(blocks, key=lambda x: x[1] - x[0])
    block = code[start:end]
    declaration = re.search(r'\bvar\s+showNetDiag\s+by\s+remember\s*\{\s*mutableStateOf\s*\(\s*false\s*\)\s*\}', block)
    toggle = re.search(r'\bOutlinedButton\s*\(\s*onClick\s*=\s*\{\s*(showNetDiag\s*=\s*!\s*showNetDiag)\s*\}', block)
    conditional = re.search(r'\bif\s*\(\s*showNetDiag\s*\)\s*NetworkDiagnosticsCard\s*\(\s*\)', block)
    errors = []
    if not declaration:
        errors.append('profile diagnostics must default to closed local state')
    if not toggle:
        errors.append('profile diagnostics must use the explicit user button toggle')
    if not conditional or start + conditional.end() < call.end():
        errors.append('profile diagnostics must render only under the opt-in condition')
    assignments = list(re.finditer(r'\bshowNetDiag\s*=(?!=)', code))
    if not toggle or len(assignments) != 1 or assignments[0].start() != start + toggle.start(1):
        errors.append('profile diagnostics state may only change in the user toggle')
    if declaration and conditional and not (declaration.end() < conditional.start()):
        errors.append('profile diagnostics state must be declared before its use')
    return errors
