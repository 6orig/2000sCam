#!/usr/bin/env python3
"""
Bundles TensorFlow.js (WebGL GPU runtime) and two real pretrained DIV2K Super-Resolution
Neural Networks for 100% offline, zero-fetch execution inside Android WebView & browsers:
  1. RRDN-GANS x4 (477-layer Generative Adversarial Residual-in-Residual Dense Network)
     -> Flagship Perceptual Texture & Edge Synthesis ("Ultra GAN")
  2. ESRGAN-RDN x4 (24-layer Residual Dense Network)
     -> Fast Sub-Second Neural Super-Resolution ("Turbo CNN")
"""

import base64
import json
import os
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AI_CACHE = "/tmp/ai-check"
OUT_DIR = os.path.join(ROOT, "web", "ai")


def ensure_npm_models() -> None:
    gans_dir = os.path.join(AI_CACHE, "node_modules/@upscalerjs/esrgan-legacy/models/gans")
    slim_dir = os.path.join(AI_CACHE, "node_modules/@upscalerjs/esrgan-slim/models/x4")
    tf_js = os.path.join(AI_CACHE, "node_modules/@tensorflow/tfjs/dist/tf.min.js")
    if os.path.exists(gans_dir) and os.path.exists(slim_dir) and os.path.exists(tf_js):
        return
    os.makedirs(AI_CACHE, exist_ok=True)
    subprocess.run(
        [
            "npm",
            "install",
            "--silent",
            "--prefix",
            AI_CACHE,
            "@tensorflow/tfjs",
            "@upscalerjs/esrgan-legacy",
            "@upscalerjs/esrgan-slim",
        ],
        check=True,
    )


def pack_model(model_dir: str) -> dict:
    with open(os.path.join(model_dir, "model.json"), "r", encoding="utf-8") as f:
        m = json.load(f)
    with open(os.path.join(model_dir, "group1-shard1of1.bin"), "rb") as f:
        raw_bin = f.read()
    return {
        "modelTopology": m["modelTopology"],
        "weightSpecs": m["weightsManifest"][0]["weights"],
        "weightBase64": base64.b64encode(raw_bin).decode("ascii"),
    }


def main() -> None:
    ensure_npm_models()
    os.makedirs(OUT_DIR, exist_ok=True)

    tf_src = os.path.join(AI_CACHE, "node_modules/@tensorflow/tfjs/dist/tf.min.js")
    tf_dst = os.path.join(OUT_DIR, "tf.min.js")
    shutil.copy2(tf_src, tf_dst)

    gans_dir = os.path.join(AI_CACHE, "node_modules/@upscalerjs/esrgan-legacy/models/gans")
    slim_dir = os.path.join(AI_CACHE, "node_modules/@upscalerjs/esrgan-slim/models/x4")

    payload = {
        "gans_x4": {
            "name": "RRDN-GANS 4x (477-Layer Flagship Adversarial Super-Res)",
            "scale": 4,
            "inputRange": [0, 1],
            "outputRange": [0, 1],
            "architecture": "rrdn",
            **pack_model(gans_dir),
        },
        "rdn_x4": {
            "name": "ESRGAN-RDN 4x (24-Layer Turbo Neural Super-Res)",
            "scale": 4,
            "inputRange": [0, 255],
            "outputRange": [0, 255],
            "architecture": "rdn",
            **pack_model(slim_dir),
        },
    }

    models_js = os.path.join(OUT_DIR, "neural_models.js")
    with open(models_js, "w", encoding="utf-8") as f:
        f.write("/* Pretrained DIV2K Super-Resolution Neural Networks (RRDN-GANS 4x + ESRGAN-RDN 4x) */\n")
        f.write("window.CAM_NEURAL_MODELS = ")
        json.dump(payload, f, separators=(",", ":"))
        f.write(";\n")

    print(f"Bundled tf.min.js ({os.path.getsize(tf_dst)/1e6:.2f} MB) + neural_models.js ({os.path.getsize(models_js)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
