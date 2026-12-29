import json
import os
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path

from shorts_quality import digest, inside_run


CANONICAL_LOCK = Path("native-kit/probe/Cargo.lock")
CANONICAL_MANIFEST = Path("native-kit/probe/Cargo.toml")


def sdk_dependency(manifest):
    dependencies = tomllib.loads(manifest.read_text()).get("dependencies", {})
    dependency = dependencies.get("fframes", {})
    declared_path = manifest.parent / dependency.get("path", "")
    return {**dependency, "path": os.path.normpath(declared_path)}


def require_shared_sdk(manifest, root):
    canonical = sdk_dependency((root / CANONICAL_MANIFEST).resolve())
    if sdk_dependency(manifest) != canonical:
        raise ValueError(f"Composition must depend on the shared SDK: {canonical}")


def cargo(action, manifest, *options, **streams):
    return subprocess.run(
        [
            "cargo",
            action,
            "--offline",
            "--release",
            "--manifest-path",
            str(manifest),
            *options,
        ],
        **streams,
    )


def compile_package(directory, manifest, package):
    evidence = directory / "evidence"
    evidence.mkdir(exist_ok=True)
    with (
        (evidence / "build.stdout").open("w") as output,
        (evidence / "build.stderr").open("w") as errors,
    ):
        build = cargo(
            "build",
            manifest,
            "--config",
            f'profile.release.package."{package}".opt-level=0',
            stdout=output,
            stderr=errors,
        )
    if build.returncode:
        raise ValueError("Composition build failed; inspect evidence/build.stderr")


def build_composition(directory, root, manifest_path):
    manifest = inside_run(directory, manifest_path)
    require_shared_sdk(manifest, root)
    package = tomllib.loads(manifest.read_text())["package"]["name"]
    shutil.copyfile(root / CANONICAL_LOCK, manifest.with_name("Cargo.lock"))
    compile_package(directory, manifest, package)
    binary = directory / "bin" / package
    binary.parent.mkdir(exist_ok=True)
    shutil.copy2(Path(os.environ["CARGO_TARGET_DIR"]) / "release" / package, binary)
    cargo("clean", manifest, "--package", package, check=True, capture_output=True)
    return {"binary": str(binary.relative_to(directory)), "sha256": digest(binary)}


def render_picture(directory, binary, composition):
    picture = directory / "master.mp4"
    with tempfile.TemporaryDirectory(prefix="shorts-render-") as working_folder:
        subprocess.run(
            [str(directory / binary), "render", "-o", str(picture)],
            cwd=composition,
            env={**os.environ, "TMPDIR": working_folder},
            check=True,
        )
    return picture


def encode_final(picture, soundtrack, final):
    subprocess.run(
        [
            *("ffmpeg", "-v", "error", "-y"),
            *("-i", str(picture), "-i", str(soundtrack)),
            *("-map", "0:v:0", "-map", "1:a:0"),
            *("-c:v", "h264_nvenc", "-preset", "p7", "-tune", "hq"),
            *("-rc", "vbr", "-cq", "19", "-multipass", "fullres"),
            *("-spatial-aq", "1", "-temporal-aq", "1", "-rc-lookahead", "32"),
            *("-bf", "3", "-b_ref_mode", "middle"),
            *("-maxrate", "4000k", "-bufsize", "8000k", "-pix_fmt", "yuv420p"),
            *("-color_range", "tv", "-colorspace", "bt709"),
            *("-color_primaries", "bt709", "-color_trc", "bt709"),
            *("-c:a", "aac", "-b:a", "192k", "-ar", "48000"),
            *("-movflags", "+faststart", str(final)),
        ],
        check=True,
    )


def inspect_final(final, evidence):
    probe = subprocess.run(
        [
            *("ffprobe", "-v", "error", "-show_entries"),
            "stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,"
            "duration,sample_rate,nb_frames:format=duration,size,bit_rate",
            *("-of", "json", str(final)),
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    (evidence / "probe.json").write_text(probe)
    report = subprocess.run(
        [
            *("ffmpeg", "-hide_banner", "-nostats", "-i", str(final)),
            *("-vf", "blackdetect=d=0.05:pix_th=0.06,freezedetect=n=0.0005:d=0.4"),
            *("-af", "ebur128=peak=true", "-f", "null", "-"),
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stderr.splitlines()
    (evidence / "inspection.txt").write_text("\n".join(report) + "\n")
    return {
        "probe": json.loads(probe),
        "loudness": [line.strip() for line in report[-14:] if line.strip()],
        "black_and_freeze": [
            line for line in report if "black_start" in line or "freeze_" in line
        ],
    }


def finish_composition(directory, root, manifest_path, soundtrack_path):
    soundtrack = inside_run(directory, soundtrack_path)
    built = build_composition(directory, root, manifest_path)
    composition = inside_run(directory, manifest_path).parent
    picture = render_picture(directory, built["binary"], composition)
    final = directory / "final.mp4"
    encode_final(picture, soundtrack, final)
    inspection = inspect_final(final, directory / "evidence")
    return {**built, "video": final.name, "video_sha256": digest(final), **inspection}


def discard_build_caches(directory):
    run = directory.resolve()
    for marker in list(directory.glob("*/**/CACHEDIR.TAG")):
        if marker.resolve().is_relative_to(run):
            shutil.rmtree(marker.parent, ignore_errors=True)
