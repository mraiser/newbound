#!/usr/bin/env python3
"""Self-tests for voice_check.py: every rule in VOICE.md finds what it should
and leaves alone what it should, the page reader skips what it should, and
the sample pages in voice_samples/ score as expected (machine-sounding ones
high, their plain rewrites low).

    python3 voice_check_test.py

Reads the real VOICE.md, so a rules table that changes shape fails here
first. Standard library only.
"""
import io
import json
import re
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
for d in (HERE, HERE.parent / "tools"):
    if (d / "voice_check.py").is_file():
        sys.path.insert(0, str(d))
        break
import voice_check as vc  # noqa: E402

SAMPLES = HERE / "voice_samples"
RULES, PASS = vc.load_rules()
BY_ID = {r.id: r for r in RULES}


def ids(text):
    """The rule ids that count against a page, sorted, one per hit."""
    return sorted(h.rule.id for h in vc.check_text(text, RULES, PASS).counted)


# One example that must hit the rule, and one that must not. All of them are
# ours, written for these tests. The negative ones are the near misses that
# real technical docs contain.
CASES = {
    # House rules
    "em-dash": ("Calls rings — on every page.", "Calls rings on every page: `a—b` is code."),
    "todo-verify": ("The port is 4243. `TODO(verify): the port`", "Leave a `TODO(verify): …` for review."),
    "corporate-word": ("Peers leverages the network.", "Peers uses the network."),
    "slang": ("This is gonna ring.", "This rings."),
    "swearing": ("The old layout was crap.", "The old layout didn't line up."),
    "exclamation": ("The call is ready!", "Run `test != 0` and read the [image](a!b.png)."),
    "cheerleading": ("Good news: calls are faster.", "Calls connect in about two seconds."),
    "overpromise": ("Your calls are completely secure.", "Calls are encrypted between the browsers."),
    "hedge-stack": ("It might possibly be the camera.", "It's probably the camera. Check **Devices**."),
    "authors-in-the-middle": ("Nobody can read it, not even us.", "No other server handles it."),
    "privacy-figure": ("No middleman reads your chats.", "Chats go from one device to the other."),
    "idiom": ("The peer shows up in the list.", "The peer appears in the list."),
    "vague-name": ("The setting lives in the backend.", "The setting is in `runtime/peer/botd.properties`."),
    "wordy": ("In order to call, press **Call**.", "To call, press **Call**."),
    "apology": ("Unfortunately, groups are limited to four.", "A group call has at most four people."),
    "uk-spelling": ("The colour of the badge changes.", "The color of the badge changes. The call was canceled."),
    "ampersand": ("Keep it short & simple.", "Open System Settings, then Privacy & Security."),
    "etc": ("It reads audio, video, etc.", "It reads audio and video. See `/etc/hosts`."),
    "caps-stress": ("This does NOT end the call.", "This does **not** end the call over UDP or HTTPS."),
    "title-case": ("## Make A New Call", "## Use Calls on Raspberry Pi"),
    "long-sentence": (" ".join(["word"] * 55) + ".", " ".join(["word"] * 30) + "."),
    "long-paragraph": (" ".join(["Short sentence here."] * 45), " ".join(["Short sentence here."] * 20)),
    # Signs of machine writing
    "machine-word": ("This feature is pivotal for teams.", "Runs with elevated rights. Names use an underscore."),
    "metaphor-verb": ("Calls unlocks new ways to talk.", "Navigate to **Settings** and unlock the keychain."),
    "stiff-link": ("Moreover, the call is encrypted.", "Also, the call is encrypted."),
    "intensifier": ("This is truly private.", "This stays on your device."),
    "stock-opener": ("Let's dive in and make a call.", "Open **Calls** and click a peer."),
    "stock-filler": ("It's worth noting that calls ring everywhere.", "Calls ring on every open page."),
    "stock-closer": ("That's it. I hope this helps.", "The call ends when both sides hang up."),
    "whether-or": ("Whether you're at home or at work, Calls is ready.",
                   "It rings whether or not the tab is open."),
    "restatement": ("Calls rings everywhere. In other words, every page rings.", "Calls rings on every page."),
    "contrast-frame": ("Calls is not just a phone, but a way of life.", "Calls rings, not only in the Calls tab."),
    "group-of-three": ("It's fast, simple, and secure. It's light, quiet, and small.",
                       "It reads audio, video and screen sharing. It runs on Linux, macOS and Windows."),
    "colon-heading": ("## Privacy: your data, your rules", "## Step 1"),
    "echo": ("The log keeps every state change of each connection. Every state change of each connection "
             "goes into the log.",
             "The log keeps every state change. Use it when a call fails."),
    "even-rhythm": (" ".join(["The page checks the state of every peer connection now."] * 6),
                    "The page checks each connection every 3 seconds. A lost one ends the call after 10 seconds "
                    "without packets, and the peer sees a missed-call card. Rare. It happens on bad Wi-Fi. "
                    "Then the page tries again with a new offer. That's all."),
    "rhetorical-question": ("The catch? There isn't one.", "## Why can't I call?\n\nThe peer is offline."),
    "bold-leads": ("- **Fast setup:** you are ready in a minute.\n- **Private calls:** nothing leaves.\n"
                   "- **Group calls:** up to four people.\n",
                   "- **Inactive**: apps that are installed but off.\n- **Available**: apps a peer offers.\n"
                   "- **Active**: apps that run now.\n"),
    "emoji": ("- \U0001F680 Faster calls", "- Press ⚙ to open the settings.\n- ✕ closes it."),
    "summary-end": ("# Calls\n\nText.\n\n## Use it\n\nText.\n\n## Key takeaways\n\nText.",
                    "# Calls\n\n## TL;DR\n\nText.\n\n## Your data\n\nText."),
    "sycophancy": ("Great question. Calls rings everywhere.", "Calls rings on every page."),
    "false-stakes": ("Now more than ever, privacy matters.", "Calls doesn't use a company server."),
    "invented-experience": ("In my experience, Wi-Fi is the problem.", "On a weak Wi-Fi network, video stops first."),
}


class Rules(unittest.TestCase):
    def test_pass_mark(self):
        self.assertEqual(PASS, 3)

    def test_every_rule_has_a_case(self):
        self.assertEqual(sorted(BY_ID), sorted(CASES), "add a test case for each new rule, and remove old ones")

    def test_built_ins_are_in_the_table(self):
        self.assertEqual(sorted(set(vc.BUILT_IN) - {r.id for r in RULES}), [])

    def test_weights(self):
        self.assertEqual(BY_ID["em-dash"].weight, PASS + 1, "one em dash fails a page")
        self.assertEqual(BY_ID["todo-verify"].weight, PASS + 1)
        for hint in ("group-of-three", "echo", "even-rhythm", "rhetorical-question"):
            self.assertEqual(BY_ID[hint].weight, 1, hint)

    def test_machine_table_has_write_instead(self):
        for rid in ("machine-word", "contrast-frame", "summary-end"):
            self.assertTrue(BY_ID[rid].instead, rid)


def _make_case(rid, hit, miss):
    def test(self):
        self.assertIn(rid, ids(hit), "should hit: %r" % hit)
        self.assertNotIn(rid, ids(miss), "should not hit: %r" % miss)
    return test


class EachRule(unittest.TestCase):
    pass


for _rid, (_hit, _miss) in CASES.items():
    setattr(EachRule, "test_" + _rid.replace("-", "_"), _make_case(_rid, _hit, _miss))


class Reading(unittest.TestCase):
    def test_code_fence_skipped(self):
        self.assertEqual(ids("```\nleverage the robust ecosystem!\n```\n"), [])
        self.assertEqual(ids("~~~bash\necho — hi!\n~~~\n"), [])

    def test_inline_code_link_and_url_skipped(self):
        self.assertEqual(ids("Run `seamless --robust` and see [the page](https://x.io/robust!)."), [])
        self.assertEqual(ids("See https://example.com/leverage and <https://a.b/c!>."), [])

    def test_quotes_skipped_for_words_not_dashes(self):
        self.assertEqual(ids('The card says "Great news!" and closes.'), [])
        self.assertEqual(ids('The card says "Wait — now".'), ["em-dash"])

    def test_short_bold_label_skipped(self):
        self.assertEqual(ids("Press **Awesome!** to go on."), [])
        self.assertIn("corporate-word", ids("**This is a robust and long sentence in bold.**"))

    def test_table_text_checked_code_cells_not(self):
        self.assertEqual(ids("| A | B |\n|---|---|\n| `robust` | plain |\n"), [])
        self.assertEqual(ids("| A | B |\n|---|---|\n| robust | plain |\n"), ["corporate-word"])

    def test_heading_and_list_checked(self):
        self.assertEqual(ids("## A seamless call\n"), ["corporate-word"])
        self.assertEqual(ids("- a seamless call\n"), ["corporate-word"])

    def test_html_comment_and_front_matter_skipped(self):
        self.assertEqual(ids("---\ntitle: robust\n---\n\nText.\n<!-- seamless -->\n"), [])

    def test_line_numbers(self):
        r = vc.check_text("# Title\n\nPlain.\nStill plain and robust.\n", RULES, PASS)
        self.assertEqual([(h.line, h.rule.id) for h in r.hits], [(4, "corporate-word")])

    def test_word_boundaries(self):
        self.assertEqual(ids("The robustness tests and the yolo flag."), [])
        self.assertEqual(ids("It empowers you."), ["corporate-word"])


class Markers(unittest.TestCase):
    def test_same_line(self):
        r = vc.check_text("Press it! <!-- voice-ok: the button says so -->\n", RULES, PASS)
        self.assertEqual(r.score, 0)
        self.assertEqual([h.waived for h in r.kept], ["the button says so"])

    def test_line_above(self):
        r = vc.check_text("<!-- voice-ok: quoted from the app -->\nPress it!\nAnd again!\n", RULES, PASS)
        self.assertEqual((r.score, len(r.kept)), (2, 1))

    def test_marker_needs_a_reason(self):
        self.assertEqual(vc.check_text("Press it! <!-- voice-ok: -->\n", RULES, PASS).score, 2)


class Scoring(unittest.TestCase):
    def test_score_and_pass(self):
        r = vc.check_text("It is robust. It is seamless.", RULES, PASS)
        self.assertEqual((r.score, r.passed), (4, False))
        r = vc.check_text("It is robust.", RULES, PASS)
        self.assertEqual((r.score, r.passed), (2, True))

    def test_main_exit_codes_and_json(self):
        page = SAMPLES / "01-calls-intro-machine.md"
        out = io.StringIO()
        with redirect_stdout(out):
            code = vc.main(["--json", str(page)])
        self.assertEqual(code, 1)
        data = json.loads(out.getvalue())
        self.assertFalse(data[0]["pass"])
        self.assertTrue(all({"rule", "line", "text", "why", "kept"} <= set(h) for h in data[0]["hits"]))
        with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            self.assertEqual(vc.main([str(SAMPLES / "01-calls-intro-plain.md")]), 0)
            self.assertEqual(vc.main(["--rules", str(SAMPLES / "01-calls-intro-plain.md"), str(page)]), 2)


class RulesTable(unittest.TestCase):
    BASE = ("A page passes with a score of 3 or less.\n\n### House rules the check reads\n\n"
            "| Rule | Weight | Looks for | Why |\n|---|---|---|---|\n%s\n\n"
            "### Signs of machine writing\n\n"
            "| Rule | Weight | Looks for | Why it reads as machine-made | Write instead |\n|---|---|---|---|---|\n%s\n")

    def parse(self, house, machine="| `m` | 1 | `delve` | why | instead |"):
        return vc.parse_rules(self.BASE % (house, machine))

    def test_minimal(self):
        rules, mark = self.parse("| `a` | 2 | `foo*` `bar baz` | why |")
        self.assertEqual(mark, 3)
        self.assertEqual([(r.id, r.weight, r.items) for r in rules], [("a", 2, ["foo*", "bar baz"]), ("m", 1, ["delve"])])
        self.assertEqual(rules[1].instead, "instead")

    def test_errors(self):
        bad = [
            "| `a` | 2 | `x` | why |\n| `a` | 1 | `y` | why |",   # rule twice
            "| `a` | 2 | `delve` | why |",                       # item in two rules
            "| `a` | two | `x` | why |",                          # weight
            "| `a` | 2 | nothing in code | why |",               # no items
            "| `long-sentence` | 1 | `many` | why |",            # built-in needs a number
        ]
        for house in bad:
            with self.assertRaises(vc.RulesError, msg=house):
                self.parse(house)
        with self.assertRaises(vc.RulesError):
            vc.parse_rules((self.BASE % ("| `a` | 1 | `x` | y |", "")).replace("passes with", "is ok with"))

    def test_gap_and_star(self):
        pat = vc.phrase_pattern(["not just … but", "empower*"])
        self.assertTrue(pat.search("not just a phone, but more"))
        self.assertFalse(pat.search("not just fast! It is more, but"))
        self.assertFalse(pat.search("not just " + "word " * 20 + "but"))
        self.assertTrue(pat.search("Empowering"))
        self.assertFalse(pat.search("disempower"))


PIN = re.compile(r"Pinned copy.*?at commit `?([0-9a-f]{40})", re.S)


class Pin(unittest.TestCase):
    """An app repo's copy names the core commit it came from, the same in
    all three files. The core repo itself has no pin."""

    def test_one_pin_everywhere(self):
        m = PIN.search(Path(vc.__file__).read_text(encoding="utf-8"))
        if not m:
            self.skipTest("not a pinned copy")
        for f in (vc.default_rules_path(), Path(__file__)):
            other = PIN.search(f.read_text(encoding="utf-8"))
            self.assertTrue(other, "%s has no pin" % f)
            self.assertEqual(other.group(1), m.group(1), "%s is pinned to another commit" % f)


class Samples(unittest.TestCase):
    """Short pages written on purpose in a machine voice, and the same content
    written plainly. The first set must fail clearly, the second must pass."""

    def pairs(self):
        machine = sorted(SAMPLES.glob("*-machine.md"))
        self.assertGreaterEqual(len(machine), 6)
        for m in machine:
            plain = m.with_name(m.name.replace("-machine.md", "-plain.md"))
            self.assertTrue(plain.is_file(), plain)
            yield m, plain

    def test_machine_scores_high_plain_scores_low(self):
        for m, plain in self.pairs():
            rm, rp = vc.check_file(m, RULES, PASS), vc.check_file(plain, RULES, PASS)
            self.assertGreater(rm.score, PASS, m.name)
            self.assertLessEqual(rp.score, 1, "%s: %s" % (plain.name, [(h.rule.id, h.text) for h in rp.counted]))

    def test_voice_md_passes_itself(self):
        r = vc.check_file(vc.default_rules_path(), RULES, PASS)
        self.assertTrue(r.passed, [(h.line, h.rule.id, h.text) for h in r.counted])


if __name__ == "__main__":
    unittest.main(verbosity=1)
