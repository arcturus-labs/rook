"""Run with: python3 -m unittest discover -s TASKS/COMPLETE/2026-10-16-mac-capabilities -p 'test_*.py'."""

import importlib.util
from pathlib import Path
import plistlib
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location(
    "builder", Path(__file__).with_name("build-applescript-skill.py"))
builder = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(builder)


class SkillBuilderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.app = Path(self.temp.name) / "Example.app"
        self.resources = self.app / "Contents/Resources"
        self.resources.mkdir(parents=True)
        with (self.app / "Contents/Info.plist").open("wb") as target:
            plistlib.dump({"CFBundleIdentifier": "org.example.App", "CFBundleName": "Example"}, target)

    def dictionary(self, name="Example.sdef", body=None):
        path = self.resources / name
        path.write_text(body or '<dictionary><suite name="Example Suite" description="Published description">'
                        '<command name="show" description="Show an object."/>'
                        '<command name="secret" description="Hidden" hidden="yes"/>'
                        '<class name="item"/></suite></dictionary>', encoding="utf-8")
        return path

    def test_multiple_files_metadata_and_pointers_without_source_copy(self):
        first = self.dictionary()
        self.dictionary("Other.sdef")
        text, count = builder.build_skill(self.app)
        self.assertEqual(count, 2)
        self.assertIn(str(first), text)
        self.assertIn("mac:org.example.App", text)
        self.assertIn("Published description", text)
        self.assertNotIn("Show an object.", text)
        self.assertNotIn("<dictionary>", text)
        self.assertNotIn("Hidden", text)
        self.assertNotIn("non-hidden command(s)", text)
        self.assertIn("Open the SDEF files below", text)

    def test_every_suite_is_listed_but_commands_and_classes_are_not(self):
        suites = ''.join(f'<suite name="Suite {i}" description="Suite description {i}">'
                         '<command name="alpha" description="Alpha command"/>'
                         '<class name="item" description="Item class"/></suite>'
                         for i in range(25))
        self.dictionary(body=f'<dictionary>{suites}</dictionary>')
        text, _ = builder.build_skill(self.app)
        for i in range(25):
            self.assertIn(f'**Suite {i}**: Suite description {i}', text)
        self.assertNotIn('Alpha command', text)
        self.assertNotIn('Item class', text)

    def test_suites_stay_under_their_corresponding_dictionary(self):
        self.dictionary("First.sdef", '<dictionary><suite name="First suite"/></dictionary>')
        self.dictionary("Last.sdef", '<dictionary><suite name="Last suite"/></dictionary>')
        text, _ = builder.build_skill(self.app)
        first = text.split('### Contents/Resources/First.sdef', 1)[1].split(
            '### Contents/Resources/Last.sdef', 1)[0]
        last = text.split('### Contents/Resources/Last.sdef', 1)[1]
        self.assertIn('**First suite**', first)
        self.assertNotIn('Last suite', first)
        self.assertIn('**Last suite**', last)
        self.assertNotIn('First suite', last)

    def test_includes_are_reported_not_loaded(self):
        self.dictionary(body='<dictionary xmlns:xi="http://www.w3.org/2001/XInclude">'
                        '<xi:include href="https://invalid.example/never-fetch.sdef"/></dictionary>')
        text, _ = builder.build_skill(self.app)
        self.assertIn("not resolved", text)
        self.assertIn("never-fetch.sdef", text)

    def test_symlinked_files_and_directories_are_not_scanned(self):
        self.dictionary()
        outside = Path(self.temp.name) / "outside"
        outside.mkdir()
        (outside / "Other.sdef").write_text("bad XML")
        (self.resources / "link.sdef").symlink_to(outside / "Other.sdef")
        (self.resources / "linked-dir").symlink_to(outside, target_is_directory=True)
        self.assertEqual(len(builder.discover(self.app)), 1)

    def test_missing_dictionary_and_unsupported_entities_fail(self):
        with self.assertRaises(ValueError):
            builder.build_skill(self.app)
        self.dictionary(body='<!DOCTYPE dictionary [<!ENTITY x "expanded">]>'
                        '<dictionary/>')
        with self.assertRaises(ValueError):
            builder.build_skill(self.app)

    def test_source_descriptions_cannot_add_markdown_sections_or_html(self):
        self.dictionary(body='<dictionary><suite name="A" description="&lt;img&gt;&#10;# heading"/>'
                        '</dictionary>')
        text, _ = builder.build_skill(self.app)
        self.assertIn("&lt;img&gt; # heading", text)
        self.assertNotIn("\n# heading", text)


if __name__ == "__main__":
    unittest.main()
