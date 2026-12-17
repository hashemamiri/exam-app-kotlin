#!/usr/bin/env python3
"""V424 CI compatibility regression tests; no network or runtime changes."""
from pathlib import Path
import unittest
from network_diagnostics_entry_contract import diagnostics_entry_errors, kotlin_code

ROOT = Path(__file__).resolve().parent.parent
PROFILE = ROOT / 'app/src/main/java/ir/exam/app/ui/profile/ProfileSettingsScreen.kt'
SIGNIN = ROOT / 'app/src/main/java/ir/exam/app/ui/auth/SignInScreen.kt'
VALID = '''
item {
    var showNetDiag by remember { mutableStateOf(false) }
    OutlinedButton(onClick = { showNetDiag = !showNetDiag }, modifier = Modifier.fillMaxWidth()) {
        Text(if (showNetDiag) "Close" else "Open")
    }
    if (showNetDiag) NetworkDiagnosticsCard()
}
'''


class DiagnosticsContractTest(unittest.TestCase):
    def profile_errors(self, source):
        return diagnostics_entry_errors(source, allow_profile=True)

    def test_actual_v423_profile_remains_available_and_opt_in(self):
        self.assertEqual([], self.profile_errors(PROFILE.read_text()))

    def test_actual_signin_has_no_retired_diagnostics(self):
        self.assertEqual([], diagnostics_entry_errors(SIGNIN.read_text()))

    def test_valid_closed_explicit_user_toggle(self):
        self.assertEqual([], self.profile_errors(VALID))

    def test_automatic_profile_render_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('if (showNetDiag) NetworkDiagnosticsCard()', 'NetworkDiagnosticsCard()')))

    def test_default_open_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('mutableStateOf(false)', 'mutableStateOf(true)')))

    def test_missing_button_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('OutlinedButton', 'AutomaticWrapper')))

    def test_extra_entry_rejected_even_with_spacing(self):
        self.assertTrue(self.profile_errors(VALID + '\nNetworkDiagnosticsCard ( )\n'))

    def test_always_true_conditional_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('if (showNetDiag) NetworkDiagnosticsCard()', 'if (true) NetworkDiagnosticsCard()')))

    def test_negated_condition_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('if (showNetDiag) NetworkDiagnosticsCard()', 'if (!showNetDiag) NetworkDiagnosticsCard()')))

    def test_state_automatically_opened_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('    if (showNetDiag)', '    LaunchedEffect(Unit) { showNetDiag = true }\n    if (showNetDiag)')))

    def test_no_profile_entry_rejected(self):
        self.assertTrue(self.profile_errors(''))

    def test_entry_outside_settings_item_rejected(self):
        self.assertTrue(self.profile_errors(VALID.replace('item {', 'OtherSection {')))

    def test_comment_cannot_fake_default_closed(self):
        self.assertTrue(self.profile_errors(VALID.replace('var showNetDiag by remember { mutableStateOf(false) }', '// var showNetDiag by remember { mutableStateOf(false) }')))

    def test_string_cannot_fake_button(self):
        self.assertTrue(self.profile_errors(VALID.replace('OutlinedButton(onClick = { showNetDiag = !showNetDiag },', 'Text("OutlinedButton(onClick = { showNetDiag = !showNetDiag },")\n Something(')))

    def test_nested_comments_do_not_fake_entry_or_hide_real_automatic_entry(self):
        comments = '/* outer /* NetworkDiagnosticsCard() */ still comment */\n'
        self.assertEqual([], self.profile_errors(comments + VALID))
        self.assertEqual([], diagnostics_entry_errors(comments))
        self.assertTrue(diagnostics_entry_errors(comments + 'NetworkDiagnosticsCard()'))

    def test_whitespace_cannot_hide_signin_entry(self):
        self.assertTrue(diagnostics_entry_errors('NetworkDiagnosticsCard \n ( \n )'))

    def test_comments_and_strings_in_signin_are_not_calls(self):
        self.assertEqual([], diagnostics_entry_errors('// NetworkDiagnosticsCard()\nval example = "NetworkDiagnosticsCard()"'))

    def test_profile_text_and_comment_braces_do_not_change_item_scope(self):
        self.assertEqual([], self.profile_errors(VALID.replace('Text(if', 'Text("} { /*\\\" */")\n        Text(if')))

    def test_closed_state_must_be_declared_before_render(self):
        source = VALID.replace('    var showNetDiag by remember { mutableStateOf(false) }\n', '').replace('    if (showNetDiag) NetworkDiagnosticsCard()', '    if (showNetDiag) NetworkDiagnosticsCard()\n    var showNetDiag by remember { mutableStateOf(false) }')
        self.assertTrue(self.profile_errors(source))


if __name__ == '__main__':
    unittest.main(verbosity=2)
