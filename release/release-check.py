"""Build and check a Windows x64 candidate from a Git commit."""

import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tarfile
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]
NODE_VERSION = "22.22.3"
NODE_ZIP_SHA256 = "6c8d54f635feff4df76c2ca80f45332eb2ff57d25226edce36592e51a177ee33"
APP = "motion-playground"
NODE = f"{APP}/runtime/node/node.exe"
FFMPEG = f"{APP}/runtime/ffmpeg/bin"
PORTABLE_FILES = {
    NODE, f"{APP}/runtime/node/LICENSE",
    f"{FFMPEG}/ffmpeg.exe", f"{FFMPEG}/ffprobe.exe",
    f"{APP}/runtime/ffmpeg/licenses/COPYING.LGPLv2.1",
    f"{APP}/runtime/ffmpeg/licenses/libvpx-LICENSE",
    f"{APP}/runtime/ffmpeg/licenses/zlib-LICENSE",
    f"{APP}/runtime/ffmpeg/source/zlib-1.4.tar.gz",
    f"{APP}/runtime/ffmpeg/source/ffmpeg-8.0.1.tar.xz",
    f"{APP}/runtime/ffmpeg/source/libvpx-1.15.2.tar.gz",
    f"{APP}/runtime/ffmpeg/source/build-ffmpeg-win64.sh",
    f"{APP}/node_modules/vite/package.json",
    f"{APP}/node_modules/puppeteer/package.json",
}
SKILLS = tuple(f".{agent}/skills/overlay-fx-generator" for agent in ("agents", "claude", "codebuddy", "workbuddy"))
BASELINE = "specs/004-expand-overlay-library/card-baseline.json"
DOCS = ("README.md", "WINDOWS.md", "DISTRIBUTION.md")
BIN = "motion-playground/desktop/bin"
DESKTOP_FILES = (
    "K-Overlay-Studio.exe", "Microsoft.Web.WebView2.Core.dll",
    "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll",
    "webview2-licenses/LICENSE.txt", "webview2-licenses/NOTICE.txt",
)
PRIVATE_NAMES = {"我的偏好.md", "经验规则.md", "STATUS.md", "lint-rules.local.json", "renderer-path.txt"}
LOCAL_DIRS = {"node_modules", "dist", "exports", "_media", "_fxframes", "bin", "obj"}
SOURCE_PATHS = (
    "motion-playground", "extra", "release-demo", ".nvmrc", "LICENSE", "NOTICE.md",
    *SKILLS, BASELINE, *(f"release/{doc}" for doc in DOCS),
)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(*command, cwd=ROOT, env=None, capture=False, timeout=300):
    print("+", subprocess.list2cmdline(command), flush=True)
    return subprocess.run(command, cwd=cwd, env=env, check=True, timeout=timeout,
                          stdout=subprocess.PIPE if capture else None).stdout


def export_source(commit, stage):
    archive = run("git", "archive", "--format=tar", commit, "--", *SOURCE_PATHS, capture=True)
    with tarfile.open(fileobj=io.BytesIO(archive), encoding="utf-8") as source:
        for member in source:
            if member.isdir():
                continue
            filename = PurePosixPath(member.name)
            require(member.isfile() and not filename.is_absolute() and ".." not in filename.parts,
                    f"Unexpected archive member: {filename}")
            if filename.name in PRIVATE_NAMES:
                continue
            require(not set(filename.parts) & LOCAL_DIRS and not filename.name.lower().startswith(".env")
                    and filename.suffix.lower() not in {".mp4", ".mov", ".webm", ".woff", ".woff2", ".ttf", ".otf"},
                    f"Local asset in release source: {filename}")
            if filename.parts[0] == "release":
                filename = PurePosixPath(filename.name)
            dest = stage.joinpath(*filename.parts)
            dest.parent.mkdir(parents=True, exist_ok=True)
            data = source.extractfile(member).read()
            if member.name == BASELINE:
                baseline = json.loads(data)
                data = (json.dumps({key: baseline[key] for key in ("ids", "legacy")},
                                   ensure_ascii=False, indent=2) + "\n").encode("utf-8")
            dest.write_bytes(data)


def stage_portable(work, stage, ffmpeg):
    name = f"node-v{NODE_VERSION}-win-x64"
    archive = work / f"{name}.zip"
    run("curl.exe", "--fail", "--silent", "--show-error", "--location", "--retry", "2",
        "--max-time", "120", "--output", str(archive), f"https://nodejs.org/dist/v{NODE_VERSION}/{name}.zip")
    require(hashlib.sha256(archive.read_bytes()).hexdigest() == NODE_ZIP_SHA256, "Node.js ZIP SHA-256 mismatch")
    runtime = stage / APP / "runtime"
    node = runtime / "node"
    node.mkdir(parents=True)
    with zipfile.ZipFile(archive) as package:
        for file in ("node.exe", "LICENSE"):
            (node / file).write_bytes(package.read(f"{name}/{file}"))
    shutil.copytree(ffmpeg, runtime / "ffmpeg")
    require(all((stage / f).is_file() for f in PORTABLE_FILES), "Portable runtime is incomplete")
    require(any((runtime / "ffmpeg/bin").glob("avcodec-*.dll")), "Missing shared FFmpeg libraries")
    for name in ("ffmpeg.exe", "ffprobe.exe"):
        version = run(str(runtime / "ffmpeg/bin" / name), "-version", capture=True, timeout=15).decode()
        require("8.0.1" in version and "--enable-libvpx" in version and "--enable-gpl" not in version,
                f"Unexpected FFmpeg build: {name}")


def installed_edge():
    for key in ("ProgramFiles(x86)", "ProgramW6432", "ProgramFiles", "LOCALAPPDATA"):
        if os.environ.get(key):
            edge = Path(os.environ[key]) / "Microsoft/Edge/Application/msedge.exe"
            if edge.is_file():
                return str(edge)
    raise RuntimeError("Microsoft Edge is required for offline runtime acceptance")


def write_zip(stage, archive, label, source_files):
    app = stage / "motion-playground"
    audio = sorted(file.relative_to(stage).as_posix() for file in (app / "public/sfx-default").glob("*.mp3"))
    require(audio, "Default sounds were not restored")
    bundled = {p.relative_to(stage).as_posix() for folder in ("node_modules", "runtime")
               for p in (app / folder).rglob("*") if p.is_file()}
    require(PORTABLE_FILES <= bundled, "Missing portable runtime files")
    paths = sorted(source_files | {f"{BIN}/{name}" for name in DESKTOP_FILES} | set(audio) | bundled)
    require(len(set(path.casefold() for path in paths)) == len(paths), "ZIP paths collide on Windows")
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as output:
        for path in paths:
            output.write(stage / path, f"{label}/{path}")


def unpack_checked(archive, install, label, source_files):
    with zipfile.ZipFile(archive) as package:
        require(package.testzip() is None, "ZIP failed CRC check")
        names = {name.removeprefix(f"{label}/") for name in package.namelist()}
        required = {*DOCS, "LICENSE", "NOTICE.md", "motion-playground/public/LICENSE.txt", "release-demo/demo.srt", "release-demo/demo-candidate.json",
                    "motion-playground/public/sfx-default/来源与授权.txt", *(f"{BIN}/{name}" for name in DESKTOP_FILES)}
        skill_files = ("SKILL.md", "我的偏好.default.md", "版本-快排版.md", "精编检查.md",
                       "版式预设.md", "编排模板.md", "连续场景编排.md")
        required.update(f"{skill}/{file}" for skill in SKILLS for file in skill_files)
        missing = (source_files | required | PORTABLE_FILES) - names
        require(not missing, f"Missing ZIP paths: {sorted(missing)}")
        package.extractall(install)
    installation = install / label
    require((installation / "LICENSE").read_bytes() ==
            (installation / "motion-playground/public/LICENSE.txt").read_bytes(),
            "Application license does not match the repository MIT license")
    for doc in DOCS:
        for target in re.findall(r"\]\(([^:#)]+)\)", (installation / doc).read_text(encoding="utf-8")):
            require((installation / target).is_file(), f"Broken link in {doc}: {target}")
    demo = installation / "release-demo"
    handoff = json.loads((demo / "demo-candidate.json").read_bytes())["handoff"]
    require(handoff["srtSha256"] == hashlib.sha256((demo / "demo.srt").read_bytes()).hexdigest(),
            "Demo subtitle does not match the handoff hash")
    return installation


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref", default="HEAD", help="Git commit to build (default: HEAD)")
    parser.add_argument("--ffmpeg", type=Path, required=True, help="Pinned LGPL FFmpeg build directory")
    parser.add_argument("--output", type=Path, required=True, help="Directory for the checked ZIP and report")
    args = parser.parse_args()
    require(os.name == "nt", "The Windows release check needs Windows.")
    commit = run("git", "rev-parse", "--verify", "--end-of-options", f"{args.ref}^{{commit}}", capture=True).decode().strip()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    env = {**os.environ, "PUPPETEER_SKIP_DOWNLOAD": "true"}

    with tempfile.TemporaryDirectory(prefix="release-check-", dir=output, ignore_cleanup_errors=True) as scratch:
        work = Path(scratch)
        stage = work / "source"
        export_source(commit, stage)
        source_files = {file.relative_to(stage).as_posix() for file in stage.rglob("*") if file.is_file()}
        app = stage / "motion-playground"
        version = json.loads((app / "package.json").read_bytes())["version"]
        match = re.fullmatch(r"((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})(?:-preview\.([1-9]\d*))?", version)
        require(match is not None, f"Unsupported release version: {version}")
        file_version = f"{match[1]}.{match[2] or '0'}"
        lock = json.loads((app / "package-lock.json").read_bytes())
        require(lock["version"] == lock["packages"][""]["version"] == version, "Package and lock versions differ")
        label = f"K-Overlay-Studio-v{version}-windows-x64"
        archive = work / f"{label}.zip"
        run("node", "extra/restore-assets.mjs", cwd=stage)
        run("npm.cmd", "ci", cwd=app, env=env)
        run("npm.cmd", "run", "build:desktop", cwd=app, env=env)
        run("npm.cmd", "run", "build", cwd=app, env=env)
        stage_portable(work, stage, args.ffmpeg.resolve())
        write_zip(stage, archive, label, source_files)
        installation = unpack_checked(archive, work / "install", label, source_files)
        app = installation / "motion-playground"
        versions = run("powershell.exe", "-NoProfile", "-Command",
                       "(Get-Item -LiteralPath 'desktop/bin/K-Overlay-Studio.exe').VersionInfo | "
                       "Select-Object FileVersion,ProductVersion | ConvertTo-Json -Compress", cwd=app, capture=True)
        require(json.loads(versions) == {"FileVersion": file_version, "ProductVersion": version},
                f"Unexpected EXE version: {versions.decode().strip()}")
        # The unpacked program is never reinstalled. Prove exports use only its own runtime.
        node = str(installation / NODE)
        win = Path(os.environ["SystemRoot"])
        clean = {k: v for k, v in os.environ.items() if k.upper() not in {
            "PATH", "NODE_PATH", "NODE_OPTIONS", "PUPPETEER_EXECUTABLE_PATH", "PUPPETEER_CACHE_DIR"}}
        clean.update({
            "PATH": os.pathsep.join(str(p) for p in (installation / FFMPEG, win / "System32", win)),
            "PUPPETEER_EXECUTABLE_PATH": installed_edge(),
            "PUPPETEER_CACHE_DIR": str(work / "empty-browser-cache"),
            "PUPPETEER_SKIP_DOWNLOAD": "true",
        })
        require(run(node, "--version", capture=True, timeout=15).decode().strip() == f"v{NODE_VERSION}",
                "Unexpected bundled Node.js")
        for name in ("ffmpeg.exe", "ffprobe.exe"):
            version_output = run(str(installation / FFMPEG / name), "-version", cwd=app, env=clean,
                                 capture=True, timeout=15).decode()
            require("8.0.1" in version_output, f"Unpacked {name} could not start without global dependencies")
        run(node, "scripts/check-card-defaults.mjs", cwd=app, env=clean)
        run(node, "scripts/check-motion.mjs", cwd=app, env=clean)
        run(node, "scripts/sync-skill-cards.mjs", "--check", cwd=app, env=clean)
        run(node, "scripts/sync-agent-skills.mjs", "--check", cwd=app, env=clean)
        run(node, "node_modules/tsx/dist/cli.mjs", "--tsconfig", "tsconfig.app.json",
            "scripts/lint-overlay.ts", "../release-demo/demo-candidate.json", cwd=app, env=clean)
        run(node, "scripts/release-smoke.mjs", cwd=app, env=clean)

        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        (work / "SHA256SUMS.txt").write_text(f"{digest}  {archive.name}\n", encoding="ascii")
        report = {"commit": commit, "tag": f"v{version}", "fileVersion": file_version, "archive": archive.name,
                  "sha256": digest, "checks": ["package paths", "EXE version", "build", "card catalog",
                                               "demo lint", "bundled runtime with no global Node or FFmpeg",
                                               "version update dialog", "transparent MOV and WebM"]}
        (work / "release-check.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        for file in (archive, work / "SHA256SUMS.txt", work / "release-check.json"):
            shutil.copyfile(file, output / file.name)
        print(f"Checked {archive.name} from {commit}", flush=True)


if __name__ == "__main__":
    main()
