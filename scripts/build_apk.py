#!/usr/bin/env python3
"""
Automated end-to-end Android APK builder for 2000sCam.
1. Generates multi-density launcher icons
2. Syncs web/ -> android/assets/www/
3. Compiles Smali -> classes.dex & resources via apktool + aapt2
4. Performs strict 4-byte zipalign on uncompressed entries (Android 11-15 targetSdk 34 requirement)
5. Signs with V1 + V2 + V3 APK Signature Schemes via apksigner
6. Verifies signatures, alignment, manifest badging, and bundled assets
"""

import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SDK_DIR = "/tmp/android-sdk"


def ensure_toolchain() -> dict:
    java = os.path.join(SDK_DIR, "py/jdk4py/java-runtime/bin/java")
    keytool = os.path.join(SDK_DIR, "py/jdk4py/java-runtime/bin/keytool")
    aapt2 = os.path.join(SDK_DIR, "npm/node_modules/aaptjs3/bin/x64/linux/aapt2")
    apktool = os.path.join(SDK_DIR, "npm/node_modules/@postar/apktool-node/lib/apktool.jar")
    apksigner = os.path.join(SDK_DIR, "npm/node_modules/@postar/apktool-node/lib/apksigner.jar")

    if not os.path.exists(java):
        os.makedirs(SDK_DIR, exist_ok=True)
        subprocess.run(
            [sys.executable, "-m", "pip", "install", "--quiet", "--target", os.path.join(SDK_DIR, "py"), "jdk4py"],
            check=True,
        )
    if not (os.path.exists(aapt2) and os.path.exists(apktool) and os.path.exists(apksigner)):
        os.makedirs(SDK_DIR, exist_ok=True)
        subprocess.run(
            ["npm", "install", "--silent", "--prefix", os.path.join(SDK_DIR, "npm"), "aaptjs3", "@postar/apktool-node"],
            check=True,
        )
    os.chmod(aapt2, 0o755)
    return {
        "java": java,
        "keytool": keytool,
        "aapt2": aapt2,
        "apktool": apktool,
        "apksigner": apksigner,
    }


def zipalign_apk(src_apk: str, dst_apk: str, align: int = 4) -> None:
    """Align all uncompressed ZIP entries (resources.arsc, PNGs) to 4-byte boundaries."""
    uncompressed_exts = (".arsc", ".png", ".jpg", ".jpeg", ".wav", ".mp3", ".ogg")
    with zipfile.ZipFile(src_apk, "r") as zin, zipfile.ZipFile(dst_apk, "w") as zout:
        for item in zin.infolist():
            if item.filename.startswith("META-INF/"):
                continue
            data = zin.read(item.filename)
            info = zipfile.ZipInfo(filename=item.filename, date_time=(2026, 12, 1, 0, 0, 0))
            info.external_attr = 0o644 << 16
            if item.filename == "resources.arsc" or item.filename.endswith(uncompressed_exts):
                info.compress_type = zipfile.ZIP_STORED
                header_len = 30 + len(info.filename.encode("utf-8"))
                data_start = zout.fp.tell() + header_len
                pad = (align - (data_start % align)) % align
                info.extra = b"\x00" * pad
            else:
                info.compress_type = zipfile.ZIP_DEFLATED
                info.extra = b""
                zout.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
                continue
            zout.writestr(info, data)

    # Verify alignment of every stored entry
    with open(dst_apk, "rb") as f:
        raw = f.read()
    with zipfile.ZipFile(dst_apk, "r") as zcheck:
        for item in zcheck.infolist():
            if item.compress_type == zipfile.ZIP_STORED:
                off = item.header_offset
                fname_len = int.from_bytes(raw[off + 26 : off + 28], "little")
                extra_len = int.from_bytes(raw[off + 28 : off + 30], "little")
                data_offset = off + 30 + fname_len + extra_len
                assert data_offset % align == 0, f"Misaligned entry {item.filename} at {data_offset}"


def main() -> None:
    tools = ensure_toolchain()

    # 1. Generate icons & ensure bundled offline Neural AI weights exist
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts/generate_icons.py")], check=True)
    if not os.path.exists(os.path.join(ROOT, "web/ai/neural_models.js")):
        subprocess.run([sys.executable, os.path.join(ROOT, "scripts/bundle_ai.py")], check=True)

    # 2. Sync web/ into android/assets/www/
    www_dst = os.path.join(ROOT, "android/assets/www")
    if os.path.exists(www_dst):
        shutil.rmtree(www_dst)
    shutil.copytree(os.path.join(ROOT, "web"), www_dst)

    # Clean any stale apktool build cache inside android/
    for stale in ("build", "dist"):
        sp = os.path.join(ROOT, "android", stale)
        if os.path.exists(sp):
            shutil.rmtree(sp)

    unsigned_apk = "/tmp/2000sCam-unsigned.apk"
    aligned_apk = "/tmp/2000sCam-aligned.apk"
    keystore = "/tmp/2000sCam-release.keystore"

    for tmpf in (unsigned_apk, aligned_apk):
        if os.path.exists(tmpf):
            os.remove(tmpf)

    # 3. Compile APK via Apktool + AAPT2
    subprocess.run(
        [
            tools["java"],
            "-jar",
            tools["apktool"],
            "b",
            os.path.join(ROOT, "android"),
            "-o",
            unsigned_apk,
            "--aapt",
            tools["aapt2"],
        ],
        check=True,
    )

    # Remove apktool's intermediate android/build directory so repo stays clean
    android_build = os.path.join(ROOT, "android/build")
    if os.path.exists(android_build):
        shutil.rmtree(android_build)

    # 4. Zipalign (4-byte alignment for targetSdkVersion 34)
    zipalign_apk(unsigned_apk, aligned_apk, align=4)

    # 5. Generate keystore if needed & sign V1 + V2 + V3
    if not os.path.exists(keystore):
        subprocess.run(
            [
                tools["keytool"],
                "-genkeypair",
                "-keystore",
                keystore,
                "-storepass",
                "cam2000pass",
                "-keypass",
                "cam2000pass",
                "-alias",
                "cam2000key",
                "-keyalg",
                "RSA",
                "-keysize",
                "2048",
                "-validity",
                "10000",
                "-dname",
                "CN=2000sCam, OU=CyberGlass, O=2000sCam, L=Baghdad, ST=BG, C=IQ",
            ],
            check=True,
        )

    releases_dir = os.path.join(ROOT, "releases")
    os.makedirs(releases_dir, exist_ok=True)
    release_apk = os.path.join(releases_dir, "2000sCam.apk")
    root_apk = os.path.join(ROOT, "2000sCam.apk")

    subprocess.run(
        [
            tools["java"],
            "-jar",
            tools["apksigner"],
            "sign",
            "--ks",
            keystore,
            "--ks-key-alias",
            "cam2000key",
            "--ks-pass",
            "pass:cam2000pass",
            "--key-pass",
            "pass:cam2000pass",
            "--v1-signing-enabled",
            "true",
            "--v2-signing-enabled",
            "true",
            "--v3-signing-enabled",
            "true",
            "--out",
            release_apk,
            aligned_apk,
        ],
        check=True,
    )

    # Remove .idsig sidecar if created
    idsig = release_apk + ".idsig"
    if os.path.exists(idsig):
        os.remove(idsig)

    shutil.copy2(release_apk, root_apk)

    # 6. Verify APK signatures & badging
    print("\n=== Verifying APK Signature Schemes ===")
    subprocess.run([tools["java"], "-jar", tools["apksigner"], "verify", "--verbose", release_apk], check=True)

    print("\n=== Verifying Android Manifest & Badging ===")
    subprocess.run([tools["aapt2"], "dump", "badging", release_apk], check=True)

    with zipfile.ZipFile(release_apk, "r") as zf:
        names = set(zf.namelist())
        required = {
            "AndroidManifest.xml",
            "classes.dex",
            "resources.arsc",
            "assets/www/index.html",
            "assets/www/styles.css",
            "assets/www/app.js",
            "assets/www/ai/tf.min.js",
            "assets/www/ai/neural_models.js",
            "assets/www/ai/flagship_enhancer.js",
            "res/mipmap-xxxhdpi-v4/ic_launcher.png",
        }
        missing = required - names
        assert not missing, f"Missing APK entries: {missing}"

    size_kb = os.path.getsize(release_apk) / 1024.0
    print(f"\nSUCCESS: Built & verified {release_apk} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
