#!/usr/bin/env python3
"""
End-to-end Android APK compiler, 4-byte zipaligner, and V1+V2+V3 signer for HLcam.
Produces verified, installable HLcam.apk (Android 8.0 API 26 through Android 16).
"""

import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SDK_DIR = "/tmp/hlcam-sdk"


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
    """Align all uncompressed ZIP entries (resources.arsc, PNGs) to 4-byte boundaries (Android 11-16 requirement)."""
    uncompressed_exts = (".arsc", ".png", ".jpg", ".jpeg", ".wav", ".mp3", ".ogg")
    with zipfile.ZipFile(src_apk, "r") as zin, zipfile.ZipFile(dst_apk, "w") as zout:
        for item in zin.infolist():
            if item.filename.startswith("META-INF/"):
                continue
            data = zin.read(item.filename)
            info = zipfile.ZipInfo(filename=item.filename, date_time=(2026, 12, 4, 0, 0, 0))
            info.external_attr = 0o644 << 16
            if item.filename == "resources.arsc" or item.filename.endswith(uncompressed_exts):
                info.compress_type = zipfile.ZIP_STORED
                header_len = 30 + len(info.filename.encode("utf-8"))
                data_start = zout.fp.tell() + header_len
                pad = (align - (data_start % align)) % align
                info.extra = b"\x00" * pad
                zout.writestr(info, data)
            else:
                info.compress_type = zipfile.ZIP_DEFLATED
                info.extra = b""
                zout.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    verify_zipalign(dst_apk, align)


def verify_zipalign(apk_path: str, align: int = 4) -> None:
    with open(apk_path, "rb") as f:
        raw = f.read()
    with zipfile.ZipFile(apk_path, "r") as zcheck:
        for item in zcheck.infolist():
            if item.compress_type == zipfile.ZIP_STORED:
                off = item.header_offset
                fname_len = int.from_bytes(raw[off + 26 : off + 28], "little")
                extra_len = int.from_bytes(raw[off + 28 : off + 30], "little")
                data_offset = off + 30 + fname_len + extra_len
                if data_offset % align != 0:
                    raise RuntimeError(f"Misaligned ZIP_STORED entry {item.filename} at offset {data_offset}")


def main() -> None:
    tools = ensure_toolchain()

    # 1. Ensure icons and bundled neural network weights exist
    if not os.path.exists(os.path.join(ROOT, "android", "res", "mipmap-xxxhdpi", "ic_launcher.png")):
        subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "generate_icons.py")], check=True)
    if not os.path.exists(os.path.join(ROOT, "web", "ai", "neural_weights.js")):
        subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "bundle_neural_weights.py")], check=True)

    # 2. Sync web/ -> android/assets/www/
    android_dir = os.path.join(ROOT, "android")
    assets_www = os.path.join(android_dir, "assets", "www")
    if os.path.exists(assets_www):
        shutil.rmtree(assets_www)
    os.makedirs(os.path.dirname(assets_www), exist_ok=True)
    shutil.copytree(os.path.join(ROOT, "web"), assets_www)

    # Clean stale apktool build cache
    for sub in ("build", "dist"):
        p = os.path.join(android_dir, sub)
        if os.path.exists(p):
            shutil.rmtree(p)

    unsigned_apk = os.path.join(SDK_DIR, "hlcam-unsigned.apk")
    aligned_apk = os.path.join(SDK_DIR, "hlcam-aligned.apk")
    signed_apk = os.path.join(SDK_DIR, "hlcam-signed.apk")
    for f in (unsigned_apk, aligned_apk, signed_apk):
        if os.path.exists(f):
            os.remove(f)

    # 3. Compile Smali -> classes.dex and Android resources via apktool + aapt2
    print("[1/5] Compiling Smali classes & Android resources with apktool + aapt2...")
    subprocess.run(
        [
            tools["java"],
            "-jar",
            tools["apktool"],
            "b",
            "--use-aapt2",
            "--aapt",
            tools["aapt2"],
            android_dir,
            "-o",
            unsigned_apk,
        ],
        check=True,
    )

    # Remove temporary duplicated android/assets & android/build after packaging
    shutil.rmtree(os.path.join(android_dir, "assets"), ignore_errors=True)
    shutil.rmtree(os.path.join(android_dir, "build"), ignore_errors=True)

    # 4. 4-byte zipalign uncompressed resources.arsc & PNG icons
    print("[2/5] Performing strict 4-byte zipalign...")
    zipalign_apk(unsigned_apk, aligned_apk, align=4)

    # 5. Generate signing keystore if needed & sign with V1 + V2 + V3 schemes
    keystore = os.path.join(SDK_DIR, "hlcam-release.jks")
    ks_pass = "hlcam2026release"
    alias = "hlcam"
    if not os.path.exists(keystore):
        print("[3/5] Generating RSA-2048 Android signing keystore...")
        subprocess.run(
            [
                tools["keytool"],
                "-genkeypair",
                "-v",
                "-keystore",
                keystore,
                "-alias",
                alias,
                "-keyalg",
                "RSA",
                "-keysize",
                "2048",
                "-validity",
                "10000",
                "-storepass",
                ks_pass,
                "-keypass",
                ks_pass,
                "-dname",
                "CN=HLcam Pro, OU=Mobile Imaging, O=HLcam, L=Baghdad, S=Baghdad, C=IQ",
            ],
            check=True,
        )

    print("[4/5] Signing HLcam.apk with V1 + V2 + V3 APK Signature Schemes...")
    subprocess.run(
        [
            tools["java"],
            "-jar",
            tools["apksigner"],
            "sign",
            "--ks",
            keystore,
            "--ks-key-alias",
            alias,
            "--ks-pass",
            f"pass:{ks_pass}",
            "--key-pass",
            f"pass:{ks_pass}",
            "--v1-signing-enabled",
            "true",
            "--v2-signing-enabled",
            "true",
            "--v3-signing-enabled",
            "true",
            "--min-sdk-version",
            "21",
            "--out",
            signed_apk,
            aligned_apk,
        ],
        check=True,
    )

    # 6. Verify V1+V2+V3 signatures, zipalign, and badging
    print("[5/5] Verifying APK cryptographic signatures, alignment, and badging...")
    verify_out = subprocess.run(
        [tools["java"], "-jar", tools["apksigner"], "verify", "--verbose", "--print-certs", signed_apk],
        check=True,
        capture_output=True,
        text=True,
    )
    print(verify_out.stdout.strip())
    verify_zipalign(signed_apk, align=4)

    badging = subprocess.run(
        [tools["aapt2"], "dump", "badging", signed_apk],
        check=True,
        capture_output=True,
        text=True,
    )
    for line in badging.stdout.splitlines()[:10]:
        print("  ", line)

    # Copy verified APK to root HLcam.apk and releases/HLcam.apk
    root_apk = os.path.join(ROOT, "HLcam.apk")
    rel_dir = os.path.join(ROOT, "releases")
    os.makedirs(rel_dir, exist_ok=True)
    rel_apk = os.path.join(rel_dir, "HLcam.apk")
    shutil.copyfile(signed_apk, root_apk)
    shutil.copyfile(signed_apk, rel_apk)

    size_mb = os.path.getsize(root_apk) / (1024 * 1024)
    print(f"\nSUCCESS: Built & verified HLcam.apk ({size_mb:.2f} MB) -> {root_apk} & {rel_apk}")


if __name__ == "__main__":
    main()
