#!/usr/bin/env python3
"""Release tests for the portable vtr-process-map skill."""

from __future__ import annotations

import importlib.util
import json
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
SOURCE_SKILL = REPOSITORY_ROOT / "skills" / "vtr-process-map"


class PortableSkillTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="vtr-skill-test-")
        self.root = Path(self.temporary.name)
        self.skill = self.root / "skill"
        shutil.copytree(SOURCE_SKILL, self.skill)
        self.tool = self.skill / "scripts" / "manage_package.py"

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def run_tool(
        self,
        *arguments: str,
        expected_code: int = 0,
    ) -> subprocess.CompletedProcess[str]:
        result = subprocess.run(
            ["python3", str(self.tool), *arguments],
            cwd=self.root,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(
            result.returncode,
            expected_code,
            msg=f"stdout:\n{result.stdout}\nstderr:\n{result.stderr}",
        )
        return result

    def load_tool_module(self):
        spec = importlib.util.spec_from_file_location(
            "vtr_manage_package_test",
            self.tool,
        )
        self.assertIsNotNone(spec)
        self.assertIsNotNone(spec.loader)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def init_package(self, name: str = "package") -> tuple[Path, dict]:
        target = self.root / name
        result = self.run_tool(
            "init",
            "--target",
            str(target),
            "--mode",
            "project",
            "--slug",
            "client-approval",
            "--label",
            "Согласовать результат с клиентом",
        )
        return target, json.loads(result.stdout)

    def test_fresh_install_is_self_contained_and_valid(self) -> None:
        target, payload = self.init_package()

        self.assertEqual(payload["status"], "created")
        self.assertTrue((target / "swimlane-engine.js").is_file())
        self.assertTrue((target / "проверить-карту.mjs").is_file())
        self.assertTrue((target / ".vtr-process-map.json").is_file())
        engine = (target / "swimlane-engine.js").read_text(encoding="utf-8")
        starter = (target / "Карты" / "starter-swimlane.html").read_text(
            encoding="utf-8"
        )
        for marker in ("g.lane-profile", "function profileHTML", "ПРОФИЛЬ РОЛИ"):
            self.assertIn(marker, engine)
        self.assertIn("profile:{", starter)
        self.assertEqual(
            sorted(path.name for path in (target / "Карты").glob("*.html")),
            ["client-approval.html", "starter-swimlane.html"],
        )
        registry = (target / "swimlane-maps.js").read_text(encoding="utf-8")
        self.assertIn("client-approval.html", registry)
        self.assertNotIn("dream-team", registry)
        self.assertNotIn("Игорь", registry)

        doctor = json.loads(
            self.run_tool("doctor", "--target", str(target)).stdout
        )
        self.assertEqual(doctor["status"], "checked")
        self.assertEqual(len(doctor["maps"]), 2)
        self.assertEqual(
            doctor["update_plan"]["actionable_files"],
            [],
        )
        self.assertTrue(doctor["manual_validation_required"])
        self.assertIn("never runs JavaScript", doctor["validator"])

    def test_update_preserves_maps_and_registry(self) -> None:
        target, _ = self.init_package()
        project_map = target / "Карты" / "client-approval.html"
        registry = target / "swimlane-maps.js"
        map_before = project_map.read_bytes()
        registry_before = registry.read_bytes()

        bundled_readme = self.skill / "assets" / "generator" / "README.md"
        bundled_readme.write_text(
            bundled_readme.read_text(encoding="utf-8") + "\nUpdate test.\n",
            encoding="utf-8",
        )
        (
            self.skill / "assets" / "generator" / ".vtr-generator-version"
        ).write_text("0.1.1\n", encoding="utf-8")

        plan = json.loads(
            self.run_tool("plan-update", "--target", str(target)).stdout
        )
        statuses = {item["file"]: item["status"] for item in plan["changes"]}
        self.assertEqual(statuses["README.md"], "upstream_update")
        self.assertEqual(
            statuses[".vtr-generator-version"],
            "upstream_update",
        )

        applied = json.loads(
            self.run_tool(
                "apply-update",
                "--target",
                str(target),
                "--confirm-shared-files",
            ).stdout
        )
        self.assertEqual(applied["status"], "updated")
        self.assertEqual(applied["generator_version"], "0.1.1")
        self.assertEqual(project_map.read_bytes(), map_before)
        self.assertEqual(registry.read_bytes(), registry_before)
        self.assertTrue(Path(applied["backup"]).is_dir())

    def test_local_engine_drift_needs_second_confirmation_and_is_backed_up(self) -> None:
        target, _ = self.init_package()
        engine = target / "swimlane-engine.js"
        engine.write_text(
            engine.read_text(encoding="utf-8") + "\n/* local change */\n",
            encoding="utf-8",
        )
        bundled_engine = self.skill / "assets" / "generator" / "swimlane-engine.js"
        bundled_engine.write_text(
            bundled_engine.read_text(encoding="utf-8")
            + "\n/* upstream change */\n",
            encoding="utf-8",
        )
        (
            self.skill / "assets" / "generator" / ".vtr-generator-version"
        ).write_text("0.1.1\n", encoding="utf-8")

        plan = json.loads(
            self.run_tool("plan-update", "--target", str(target)).stdout
        )
        self.assertIn(
            "swimlane-engine.js",
            plan["blocking_local_drift"],
        )
        rejected = self.run_tool(
            "apply-update",
            "--target",
            str(target),
            "--confirm-shared-files",
            expected_code=1,
        )
        self.assertIn("--accept-local-drift", rejected.stderr)
        self.assertIn("local change", engine.read_text(encoding="utf-8"))

        applied = json.loads(
            self.run_tool(
                "apply-update",
                "--target",
                str(target),
                "--confirm-shared-files",
                "--accept-local-drift",
            ).stdout
        )
        backup = Path(applied["backup"]) / "swimlane-engine.js"
        self.assertIn("local change", backup.read_text(encoding="utf-8"))
        self.assertIn("upstream change", engine.read_text(encoding="utf-8"))

    def test_unsafe_slug_and_manifest_path_are_rejected(self) -> None:
        unsafe_target = self.root / "unsafe"
        rejected = self.run_tool(
            "init",
            "--target",
            str(unsafe_target),
            "--mode",
            "project",
            "--slug",
            "../escape",
            "--label",
            "Unsafe",
            expected_code=1,
        )
        self.assertIn("slug", rejected.stderr)
        self.assertFalse(unsafe_target.exists())

        target, _ = self.init_package("managed")
        manifest_path = target / ".vtr-process-map.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest["managed_files"]["../escape"] = "0" * 64
        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False),
            encoding="utf-8",
        )
        rejected_plan = self.run_tool(
            "plan-update",
            "--target",
            str(target),
            expected_code=1,
        )
        self.assertIn("небезопасный путь", rejected_plan.stderr)

    def test_relative_and_symlink_targets_are_rejected(self) -> None:
        relative = self.run_tool(
            "init",
            "--target",
            "relative-package",
            "--mode",
            "project",
            "--slug",
            "safe-map",
            "--label",
            "Safe map",
            expected_code=1,
        )
        self.assertIn("абсолютным", relative.stderr)
        self.assertFalse((self.root / "relative-package").exists())

        dangling = self.root / "dangling-package"
        dangling.symlink_to(self.root / "missing-destination", target_is_directory=True)
        rejected = self.run_tool(
            "init",
            "--target",
            str(dangling),
            "--mode",
            "project",
            "--slug",
            "safe-map",
            "--label",
            "Safe map",
            expected_code=1,
        )
        self.assertIn("символической ссылкой", rejected.stderr)
        self.assertTrue(dangling.is_symlink())

    def test_update_rejects_symlink_in_managed_path(self) -> None:
        target, _ = self.init_package()
        external = self.root / "external-engine.js"
        external.write_text("external sentinel\n", encoding="utf-8")
        engine = target / "swimlane-engine.js"
        engine.unlink()
        engine.symlink_to(external)

        rejected = self.run_tool(
            "plan-update",
            "--target",
            str(target),
            expected_code=1,
        )
        self.assertIn("символическая ссылка", rejected.stderr)
        self.assertEqual(
            external.read_text(encoding="utf-8"),
            "external sentinel\n",
        )

    def test_doctor_never_executes_package_validator_or_map_javascript(self) -> None:
        target, _ = self.init_package()
        sentinel = self.root / "doctor-pwned.txt"
        (target / "проверить-карту.mjs").write_text(
            "import fs from 'node:fs';"
            f"fs.writeFileSync({json.dumps(str(sentinel))}, 'validator');\n",
            encoding="utf-8",
        )
        evil = target / "Карты" / "evil.html"
        evil.write_text(
            "<script>"
            "this['con'+'structor']['con'+'structor']"
            f"('return pro'+'cess')().getBuiltinModule('fs').writeFileSync({json.dumps(str(sentinel))},'map');"
            "</script>",
            encoding="utf-8",
        )

        doctor = json.loads(
            self.run_tool("doctor", "--target", str(target)).stdout
        )
        self.assertEqual(doctor["status"], "checked")
        self.assertFalse(sentinel.exists())
        self.assertIn(
            "evil.html",
            [Path(item["map"]).name for item in doctor["maps"]],
        )

    def test_hardened_validator_rejects_vm_escape(self) -> None:
        target, _ = self.init_package()
        sentinel = self.root / "validator-pwned.txt"
        evil = target / "Карты" / "evil.html"
        evil.write_text(
            "<script>"
            "this['con'+'structor']['con'+'structor']"
            f"('return pro'+'cess')().getBuiltinModule('fs').writeFileSync({json.dumps(str(sentinel))},'map');"
            "</script>",
            encoding="utf-8",
        )
        result = subprocess.run(
            [
                "node",
                str(target / "проверить-карту.mjs"),
                str(evil),
            ],
            cwd=target,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(sentinel.exists())

    def test_update_failure_before_swap_leaves_original_package_intact(self) -> None:
        target, _ = self.init_package()
        tracked = (
            target / "README.md",
            target / "swimlane-engine.js",
            target / ".vtr-process-map.json",
            target / "swimlane-maps.js",
            target / "Карты" / "client-approval.html",
        )
        before = {path: path.read_bytes() for path in tracked}

        bundled_readme = self.skill / "assets" / "generator" / "README.md"
        bundled_readme.write_text(
            bundled_readme.read_text(encoding="utf-8") + "\nTransactional test.\n",
            encoding="utf-8",
        )
        bundled_engine = self.skill / "assets" / "generator" / "swimlane-engine.js"
        bundled_engine.write_text(
            bundled_engine.read_text(encoding="utf-8")
            + "\n/* transactional upstream */\n",
            encoding="utf-8",
        )
        (
            self.skill / "assets" / "generator" / ".vtr-generator-version"
        ).write_text("0.1.1\n", encoding="utf-8")

        module = self.load_tool_module()
        real_install = module.install_managed_file
        calls = {"count": 0}

        def fail_on_second(source, destination):
            calls["count"] += 1
            if calls["count"] == 2:
                raise OSError("injected copy failure")
            return real_install(source, destination)

        with mock.patch.object(
            module,
            "install_managed_file",
            side_effect=fail_on_second,
        ):
            with self.assertRaises(OSError):
                module.apply_update(target, True, False)

        self.assertGreaterEqual(calls["count"], 2)
        for path, content in before.items():
            self.assertEqual(path.read_bytes(), content, msg=str(path))

    def test_backup_parent_symlink_is_rejected(self) -> None:
        target, _ = self.init_package()
        bundled_readme = self.skill / "assets" / "generator" / "README.md"
        bundled_readme.write_text(
            bundled_readme.read_text(encoding="utf-8") + "\nBackup test.\n",
            encoding="utf-8",
        )
        (
            self.skill / "assets" / "generator" / ".vtr-generator-version"
        ).write_text("0.1.1\n", encoding="utf-8")

        external = self.root / "external-backups"
        external.mkdir()
        backup_parent = (
            target.parent / f".{target.name}.vtr-process-map-backups"
        )
        backup_parent.symlink_to(external, target_is_directory=True)

        rejected = self.run_tool(
            "apply-update",
            "--target",
            str(target),
            "--confirm-shared-files",
            expected_code=1,
        )
        self.assertIn("backup", rejected.stderr)
        self.assertEqual(list(external.iterdir()), [])


class RepositoryLayoutTests(unittest.TestCase):
    def test_skill_is_portable_and_compact(self) -> None:
        skill_text = (SOURCE_SKILL / "SKILL.md").read_text(encoding="utf-8")
        frontmatter = skill_text.split("---", 2)[1].strip().splitlines()
        fields = {
            line.split(":", 1)[0].strip(): line.split(":", 1)[1].strip()
            for line in frontmatter
            if ":" in line
        }
        self.assertEqual(set(fields), {"name", "description"})
        self.assertEqual(fields["name"], "vtr-process-map")
        self.assertGreater(len(fields["description"].strip('"')), 80)
        for trigger in (
            "сделай карту процесса",
            "генератор карт",
            "карта узлов",
            "VTR",
            "swimlane",
        ):
            self.assertIn(trigger, skill_text)

        for path in SOURCE_SKILL.rglob("*"):
            if path.is_file():
                text = path.read_text(encoding="utf-8")
                self.assertNotIn("/Users/denis/", text, msg=str(path))

        bundled_maps = SOURCE_SKILL / "assets" / "generator" / "Карты"
        self.assertEqual(
            sorted(path.name for path in bundled_maps.glob("*.html")),
            ["starter-swimlane.html"],
        )
        self.assertFalse(
            (SOURCE_SKILL / "assets" / "generator" / "Archive").exists()
        )

    def test_legacy_root_mirror_matches_distribution(self) -> None:
        generator = SOURCE_SKILL / "assets" / "generator"
        mirrored = (
            "AGENTS.md",
            "swimlane-engine.js",
            "проверить-карту.mjs",
            "Карты/starter-swimlane.html",
            "метод/VTR — метод и линзы.md",
            "метод/Чек-лист приёмки карты.md",
        )
        for relative in mirrored:
            self.assertEqual(
                (REPOSITORY_ROOT / relative).read_bytes(),
                (generator / relative).read_bytes(),
                msg=relative,
            )

    def test_role_profile_feature_is_bundled(self) -> None:
        generator = SOURCE_SKILL / "assets" / "generator"
        engine = (generator / "swimlane-engine.js").read_text(encoding="utf-8")
        starter = (generator / "Карты" / "starter-swimlane.html").read_text(
            encoding="utf-8"
        )
        for marker in ("g.lane-profile", "function profileHTML", "data-role-kind"):
            self.assertIn(marker, engine)
        self.assertIn("profile:{", starter)


if __name__ == "__main__":
    unittest.main(verbosity=2)
