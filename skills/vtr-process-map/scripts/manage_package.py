#!/usr/bin/env python3
"""Deploy and safely update a self-contained VTR process-map package."""

from __future__ import annotations

import argparse
import hashlib
import html as html_module
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


SKILL_NAME = "vtr-process-map"
REPOSITORY = "https://github.com/Aksenod2/vtr-node-map-template"
SCHEMA_VERSION = 1
MANIFEST_NAME = ".vtr-process-map.json"
VERSION_NAME = ".vtr-generator-version"
SKILL_ROOT = Path(__file__).resolve().parents[1]
BUNDLED_ROOT = SKILL_ROOT / "assets" / "generator"
SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class PackageError(RuntimeError):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def within(path: Path, parent: Path) -> bool:
    try:
        path.relative_to(parent)
        return True
    except ValueError:
        return False


def safe_relative(value: str) -> Path:
    relative = Path(value)
    if (
        not value
        or relative.is_absolute()
        or relative == Path(".")
        or ".." in relative.parts
    ):
        raise PackageError(f"небезопасный путь в манифесте: {value!r}")
    return relative


def ensure_regular_destination(root: Path, relative: Path) -> Path:
    destination = root / relative
    cursor = root
    for part in relative.parts:
        cursor = cursor / part
        if cursor.is_symlink():
            raise PackageError(f"символическая ссылка в управляемом пути: {cursor}")
    if destination.exists() and not destination.is_file():
        raise PackageError(f"ожидался обычный файл: {destination}")
    return destination


def validate_slug(slug: str) -> str:
    value = slug.strip()
    if value.lower().endswith(".html"):
        raise PackageError("передайте slug без расширения .html")
    if not SLUG_PATTERN.fullmatch(value):
        raise PackageError(
            "slug должен состоять из строчных латинских букв, цифр и одиночных дефисов"
        )
    return value


def js_string(value: str) -> str:
    return (
        json.dumps(value, ensure_ascii=False)
        .replace("&", "\\u0026")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def hash_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def bundle_files() -> dict[str, Path]:
    if not BUNDLED_ROOT.is_dir():
        raise PackageError(f"в skill отсутствует bundled generator: {BUNDLED_ROOT}")
    files: dict[str, Path] = {}
    for path in sorted(BUNDLED_ROOT.rglob("*")):
        if path.is_symlink():
            raise PackageError(f"bundled generator содержит символическую ссылку: {path}")
        if path.is_file():
            relative = path.relative_to(BUNDLED_ROOT).as_posix()
            safe_relative(relative)
            files[relative] = path
    required = {
        VERSION_NAME,
        "AGENTS.md",
        "README.md",
        "swimlane-engine.js",
        "проверить-карту.mjs",
        "Карты/starter-swimlane.html",
        "метод/VTR — метод и линзы.md",
        "метод/Чек-лист приёмки карты.md",
    }
    missing = sorted(required - set(files))
    if missing:
        raise PackageError(f"bundled generator неполон: {', '.join(missing)}")
    return files


def bundle_version() -> str:
    value = (BUNDLED_ROOT / VERSION_NAME).read_text(encoding="utf-8").strip()
    if not re.fullmatch(r"\d+\.\d+\.\d+", value):
        raise PackageError(f"некорректная версия bundled generator: {value!r}")
    return value


def validate_map(root: Path, map_path: Path) -> str:
    node = shutil.which("node")
    if not node:
        raise PackageError("node не найден; обязательный validator нельзя запустить")
    result = subprocess.run(
        [node, str(root / "проверить-карту.mjs"), str(map_path)],
        cwd=root,
        text=True,
        capture_output=True,
        check=False,
    )
    output = "\n".join(
        part.strip() for part in (result.stdout, result.stderr) if part.strip()
    )
    if result.returncode != 0:
        raise PackageError(f"validator отклонил карту:\n{output}")
    return output


def make_map(staging: Path, slug: str, label: str) -> Path:
    starter = staging / "Карты" / "starter-swimlane.html"
    map_path = staging / "Карты" / f"{slug}.html"
    source = starter.read_text(encoding="utf-8")
    old_html_title = "<title>Новая карта процесса</title>"
    old_config_title = "  title: 'Название процесса',"
    if old_html_title not in source or old_config_title not in source:
        raise PackageError("starter изменился: не найдены ожидаемые поля заголовка")
    source = source.replace(
        old_html_title,
        f"<title>{html_module.escape(label)}</title>",
        1,
    ).replace(
        old_config_title,
        f"  title: {js_string(label)},",
        1,
    )
    map_path.write_text(source, encoding="utf-8")
    return map_path


def make_registry(staging: Path, map_path: Path, label: str) -> Path:
    registry = staging / "swimlane-maps.js"
    registry.write_text(
        "/* Реестр карт локального проектного пакета. */\n"
        "window.SWIMLANE_MAPS = [\n"
        f"  {{ label: {js_string(label)}, file: {js_string(map_path.name)} }},\n"
        "  { label: 'Новая карта · starter', file: 'starter-swimlane.html' }\n"
        "];\n",
        encoding="utf-8",
    )
    return registry


def write_json_atomic(path: Path, value: dict[str, Any]) -> None:
    handle, temporary_name = tempfile.mkstemp(
        prefix=f".{path.name}.",
        suffix=".tmp",
        dir=path.parent,
        text=True,
    )
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2, sort_keys=True)
            stream.write("\n")
        Path(temporary_name).replace(path)
    except Exception:
        Path(temporary_name).unlink(missing_ok=True)
        raise


def manifest_for(staging: Path, mode: str) -> dict[str, Any]:
    installed = utc_now()
    managed = {
        relative: hash_file(staging / safe_relative(relative))
        for relative in bundle_files()
    }
    return {
        "schema_version": SCHEMA_VERSION,
        "skill": SKILL_NAME,
        "repository": REPOSITORY,
        "generator_version": bundle_version(),
        "mode": mode,
        "installed_at": installed,
        "updated_at": installed,
        "managed_files": managed,
    }


def build(target: Path, slug: str, label: str, mode: str) -> dict[str, Any]:
    raw_target = target.expanduser()
    if not raw_target.is_absolute():
        raise PackageError("target должен быть абсолютным путём")
    if raw_target.is_symlink():
        raise PackageError(f"target не должен быть символической ссылкой: {raw_target}")
    target = raw_target.resolve()
    protected = (SKILL_ROOT.resolve(), BUNDLED_ROOT.resolve())
    if target.exists() or target.is_symlink():
        raise PackageError(f"target уже существует; ничего не перезаписано: {target}")
    if any(within(target, root) or within(root, target) for root in protected):
        raise PackageError("target пересекается с установленным skill")

    target.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(
        tempfile.mkdtemp(prefix=f".{target.name}.staging-", dir=target.parent)
    )
    try:
        for relative, source in bundle_files().items():
            destination = staging / safe_relative(relative)
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, destination)
        map_path = make_map(staging, slug, label)
        registry = make_registry(staging, map_path, label)
        validator_output = validate_map(staging, map_path)
        write_json_atomic(staging / MANIFEST_NAME, manifest_for(staging, mode))
        staging.rename(target)
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise

    return {
        "status": "created",
        "package": str(target),
        "map": str(target / "Карты" / map_path.name),
        "registry": str(target / registry.name),
        "generator_version": bundle_version(),
        "repository": REPOSITORY,
        "validator": validator_output,
        "visual_qa_required": True,
    }


def load_manifest(target: Path) -> dict[str, Any]:
    path = target / MANIFEST_NAME
    if not path.is_file() or path.is_symlink():
        raise PackageError(
            f"пакет не управляется {SKILL_NAME}: отсутствует обычный файл {path}"
        )
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise PackageError(f"не удалось прочитать манифест: {error}") from error
    if not isinstance(value, dict) or value.get("schema_version") != SCHEMA_VERSION:
        raise PackageError("неподдерживаемая схема манифеста")
    if value.get("skill") != SKILL_NAME:
        raise PackageError("манифест принадлежит другому skill")
    managed = value.get("managed_files")
    if not isinstance(managed, dict):
        raise PackageError("в манифесте нет managed_files")
    for relative, digest in managed.items():
        safe_relative(str(relative))
        if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
            raise PackageError(f"некорректный hash для {relative}")
    return value


def resolved_target(target: Path) -> Path:
    raw_target = target.expanduser()
    if raw_target.is_symlink():
        raise PackageError(f"target не должен быть символической ссылкой: {raw_target}")
    target = raw_target.resolve(strict=True)
    if not target.is_dir():
        raise PackageError(f"target не является каталогом: {target}")
    return target


def checked_backup_parent(target: Path) -> Path:
    backup_parent = target.parent / f".{target.name}.vtr-process-map-backups"
    if backup_parent.is_symlink():
        raise PackageError(
            f"каталог backup не должен быть символической ссылкой: {backup_parent}"
        )
    if backup_parent.exists() and not backup_parent.is_dir():
        raise PackageError(f"путь backup не является каталогом: {backup_parent}")
    return backup_parent


def install_managed_file(source: Path, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary_name = tempfile.mkstemp(
        prefix=f".{destination.name}.",
        suffix=".vtr-update",
        dir=destination.parent,
    )
    os.close(handle)
    temporary = Path(temporary_name)
    try:
        shutil.copy2(source, temporary)
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


def plan_update(target: Path) -> dict[str, Any]:
    target = resolved_target(target)
    manifest = load_manifest(target)
    previous: dict[str, str] = manifest["managed_files"]
    bundled = bundle_files()
    current_hashes = {relative: hash_file(path) for relative, path in bundled.items()}
    changes: list[dict[str, Any]] = []

    for relative in sorted(set(previous) | set(bundled)):
        safe = safe_relative(relative)
        destination = ensure_regular_destination(target, safe)
        local_hash = hash_file(destination) if destination.is_file() else None
        old_hash = previous.get(relative)
        new_hash = current_hashes.get(relative)

        if new_hash is None:
            status = "obsolete_upstream" if local_hash else "obsolete_missing"
        elif local_hash is None:
            status = "missing"
        elif local_hash == new_hash:
            status = "up_to_date"
        elif old_hash is None:
            status = "local_collision"
        elif local_hash == old_hash:
            status = "upstream_update"
        elif new_hash == old_hash:
            status = "local_customized"
        else:
            status = "local_drift_conflict"

        changes.append(
            {
                "file": relative,
                "status": status,
                "previous_hash": old_hash,
                "local_hash": local_hash,
                "bundled_hash": new_hash,
            }
        )

    blockers = [
        item["file"]
        for item in changes
        if item["status"] in {"local_collision", "local_drift_conflict"}
    ]
    actionable = [
        item["file"]
        for item in changes
        if item["status"]
        in {"missing", "upstream_update", "local_collision", "local_drift_conflict"}
    ]
    return {
        "status": "planned",
        "package": str(target),
        "installed_version": manifest.get("generator_version"),
        "bundled_version": bundle_version(),
        "actionable_files": actionable,
        "blocking_local_drift": blockers,
        "changes": changes,
        "registry_and_project_maps": "preserved",
        "requires_explicit_apply": bool(actionable),
    }


def apply_update(
    target: Path,
    confirm_shared_files: bool,
    accept_local_drift: bool,
) -> dict[str, Any]:
    if not confirm_shared_files:
        raise PackageError(
            "обновление общих файлов не подтверждено; передайте --confirm-shared-files"
        )

    target = resolved_target(target)
    manifest = load_manifest(target)
    plan = plan_update(target)
    blockers = plan["blocking_local_drift"]
    if blockers and not accept_local_drift:
        raise PackageError(
            "найдены локально изменённые общие файлы; нужен отдельный выбор "
            f"--accept-local-drift: {', '.join(blockers)}"
        )

    bundled = bundle_files()
    statuses = {item["file"]: item["status"] for item in plan["changes"]}
    replaceable = {"missing", "upstream_update"}
    if accept_local_drift:
        replaceable |= {"local_collision", "local_drift_conflict"}
    selected = [
        relative
        for relative in sorted(bundled)
        if statuses.get(relative) in replaceable
    ]

    validator_output = validate_map(
        BUNDLED_ROOT,
        BUNDLED_ROOT / "Карты" / "starter-swimlane.html",
    )
    backup_root: Path | None = None
    if selected:
        backup_parent = checked_backup_parent(target)
        staging = Path(
            tempfile.mkdtemp(
                prefix=f".{target.name}.vtr-staging-",
                dir=target.parent,
            )
        )
        try:
            shutil.copytree(
                target,
                staging,
                dirs_exist_ok=True,
                symlinks=True,
            )
            for relative in selected:
                destination = ensure_regular_destination(
                    staging,
                    safe_relative(relative),
                )
                install_managed_file(bundled[relative], destination)

            now = utc_now()
            staged_manifest = dict(manifest)
            staged_manifest["repository"] = REPOSITORY
            staged_manifest["generator_version"] = bundle_version()
            staged_manifest["updated_at"] = now
            staged_manifest["managed_files"] = {
                relative: hash_file(path) for relative, path in bundled.items()
            }
            write_json_atomic(staging / MANIFEST_NAME, staged_manifest)

            post_plan = plan_update(staging)
            if post_plan["actionable_files"]:
                raise PackageError(
                    "staging обновления не сошёлся: "
                    + ", ".join(post_plan["actionable_files"])
                )

            backup_parent.mkdir(parents=True, exist_ok=True)
            if backup_parent.is_symlink() or not backup_parent.is_dir():
                raise PackageError(
                    f"каталог backup небезопасен: {backup_parent}"
                )
            stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
            backup_root = backup_parent / f"{stamp}-{uuid.uuid4().hex[:8]}"
            target.rename(backup_root)
            try:
                staging.rename(target)
            except Exception as error:
                try:
                    backup_root.rename(target)
                except Exception as rollback_error:
                    raise PackageError(
                        "не удалось активировать staging и вернуть прежний пакет; "
                        f"backup сохранён в {backup_root}: {rollback_error}"
                    ) from error
                raise
        finally:
            if staging.exists():
                shutil.rmtree(staging, ignore_errors=True)

    return {
        "status": "updated" if selected else "up_to_date",
        "package": str(target),
        "generator_version": bundle_version(),
        "updated_shared_files": selected,
        "backup": str(backup_root) if backup_root else None,
        "preserved_obsolete_files": [
            item["file"]
            for item in plan["changes"]
            if item["status"] == "obsolete_upstream"
        ],
        "preserved_local_customizations": [
            item["file"]
            for item in plan["changes"]
            if item["status"] == "local_customized"
        ],
        "registry_and_project_maps": "preserved",
        "validator": validator_output,
        "visual_qa_required": bool(selected),
    }


def doctor(target: Path) -> dict[str, Any]:
    target = resolved_target(target)
    load_manifest(target)
    maps = sorted((target / "Карты").glob("*.html"))
    if not maps:
        raise PackageError("в пакете нет HTML-карт")
    return {
        "status": "checked",
        "package": str(target),
        "maps": [
            {
                "map": str(path),
                "type": "symlink" if path.is_symlink() else "file",
                "validator": "not_executed",
            }
            for path in maps
        ],
        "update_plan": plan_update(target),
        "validator": (
            "not_executed: doctor never runs JavaScript from an inspected package"
        ),
        "manual_validation_required": True,
        "visual_qa_required": True,
    }


def prompt_init(args: argparse.Namespace) -> tuple[Path, str, str, str]:
    print("Куда развернуть рабочий пакет генератора?")
    target = Path(input("Абсолютный путь: ").strip())
    print("Как установить: 1 — отдельная папка, 2 — внутри существующего проекта")
    choice = input("Режим [1/2]: ").strip()
    modes = {"1": "standalone", "2": "project"}
    if choice not in modes:
        raise PackageError("режим должен быть 1 или 2")
    slug = input("Slug первой карты (latin-kebab-case): ").strip()
    label = input("Название первой карты: ").strip()
    return target, validate_slug(slug), label, modes[choice]


def init_values(args: argparse.Namespace) -> tuple[Path, str, str, str]:
    if args.interactive:
        return prompt_init(args)
    missing = [
        name
        for name in ("target", "slug", "label", "mode")
        if getattr(args, name) in (None, "")
    ]
    if missing:
        raise PackageError(
            "для неинтерактивного init нужны: --target, --mode, --slug, --label"
        )
    return args.target, validate_slug(args.slug), args.label.strip(), args.mode


def make_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Развернуть или безопасно обновить VTR/swimlane-пакет."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    init_parser = subparsers.add_parser("init", help="создать новый пакет")
    init_parser.add_argument("--interactive", action="store_true")
    init_parser.add_argument("--target", type=Path)
    init_parser.add_argument("--mode", choices=("standalone", "project"))
    init_parser.add_argument("--slug")
    init_parser.add_argument("--label")

    plan_parser = subparsers.add_parser(
        "plan-update",
        help="показать обновление без изменений",
    )
    plan_parser.add_argument("--target", required=True, type=Path)

    apply_parser = subparsers.add_parser(
        "apply-update",
        help="применить отдельно подтверждённое обновление общих файлов",
    )
    apply_parser.add_argument("--target", required=True, type=Path)
    apply_parser.add_argument("--confirm-shared-files", action="store_true")
    apply_parser.add_argument("--accept-local-drift", action="store_true")

    doctor_parser = subparsers.add_parser(
        "doctor",
        help="проверить манифест, карты и доступное обновление",
    )
    doctor_parser.add_argument("--target", required=True, type=Path)
    return parser


def main() -> int:
    parser = make_parser()
    args = parser.parse_args()
    try:
        if args.command == "init":
            target, slug, label, mode = init_values(args)
            if not label:
                raise PackageError("label не должен быть пустым")
            result = build(target, slug, label, mode)
        elif args.command == "plan-update":
            result = plan_update(args.target)
        elif args.command == "apply-update":
            result = apply_update(
                args.target,
                args.confirm_shared_files,
                args.accept_local_drift,
            )
        elif args.command == "doctor":
            result = doctor(args.target)
        else:
            parser.error("неизвестная команда")
            return 2
    except (OSError, PackageError) as error:
        print(f"❌ {error}", file=sys.stderr)
        return 1

    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
