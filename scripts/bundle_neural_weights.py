#!/usr/bin/env python3
"""
Bundles TensorFlow.js (WebGL GPU runtime) and real DIV2K-trained RDN-ESRGAN
convolutional neural network weights into web/ai/ for zero-key, offline-capable
on-device GPU neural photo enhancement (works on file:///android_asset/ with zero XHR issues).
"""

import base64
import json
import os
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NPM_DIR = "/tmp/hlcam-sdk/npm"
OUT_DIR = os.path.join(ROOT, "web", "ai")


def ensure_npm_models() -> None:
    tf_js = os.path.join(NPM_DIR, "node_modules", "@tensorflow", "tfjs", "dist", "tf.min.js")
    slim_json = os.path.join(NPM_DIR, "node_modules", "@upscalerjs", "esrgan-slim", "models", "x2", "model.json")
    med_json = os.path.join(NPM_DIR, "node_modules", "@upscalerjs", "esrgan-medium", "models", "x2", "model.json")
    if not (os.path.exists(tf_js) and os.path.exists(slim_json) and os.path.exists(med_json)):
        os.makedirs(NPM_DIR, exist_ok=True)
        subprocess.run(
            [
                "npm",
                "install",
                "--silent",
                "--prefix",
                NPM_DIR,
                "@tensorflow/tfjs",
                "@upscalerjs/esrgan-slim",
                "@upscalerjs/esrgan-medium",
            ],
            check=True,
        )


def pack_model(model_dir: str) -> dict:
    with open(os.path.join(model_dir, "model.json"), "r", encoding="utf-8") as f:
        meta = json.load(f)
    bin_name = meta["weightsManifest"][0]["paths"][0]
    with open(os.path.join(model_dir, bin_name), "rb") as f:
        raw_bytes = f.read()
    return {
        "modelTopology": meta["modelTopology"],
        "weightSpecs": meta["weightsManifest"][0]["weights"],
        "weightBase64": base64.b64encode(raw_bytes).decode("ascii"),
        "byteLength": len(raw_bytes),
    }


def main() -> None:
    ensure_npm_models()
    os.makedirs(OUT_DIR, exist_ok=True)

    tf_src = os.path.join(NPM_DIR, "node_modules", "@tensorflow", "tfjs", "dist", "tf.min.js")
    tf_dst = os.path.join(OUT_DIR, "tf.min.js")
    shutil.copyfile(tf_src, tf_dst)

    slim = pack_model(os.path.join(NPM_DIR, "node_modules", "@upscalerjs", "esrgan-slim", "models", "x2"))
    medium = pack_model(os.path.join(NPM_DIR, "node_modules", "@upscalerjs", "esrgan-medium", "models", "x2"))

    js_path = os.path.join(OUT_DIR, "neural_weights.js")
    with open(js_path, "w", encoding="utf-8") as out:
        out.write("// Auto-generated DIV2K RDN-ESRGAN pre-trained neural network weights for HLcam\n")
        out.write("(function(global){\n")
        out.write("  const MODELS = {\n")
        out.write("    fast: " + json.dumps(slim, separators=(",", ":")) + ",\n")
        out.write("    pro: " + json.dumps(medium, separators=(",", ":")) + "\n")
        out.write("  };\n")
        out.write(
            """  function decodeBase64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  const cache = {};
  global.HLNeuralModels = {
    async load(tf, tier = 'fast') {
      const key = MODELS[tier] ? tier : 'fast';
      if (cache[key]) return cache[key];
      const spec = MODELS[key];
      const weightData = decodeBase64ToArrayBuffer(spec.weightBase64);
      const handler = tf.io.fromMemory({
        modelTopology: spec.modelTopology,
        weightSpecs: spec.weightSpecs,
        weightData: weightData
      });
      const model = await tf.loadLayersModel(handler);
      cache[key] = model;
      return model;
    },
    info(tier = 'fast') {
      const key = MODELS[tier] ? tier : 'fast';
      return {
        tier: key,
        scale: 2,
        architecture: key === 'pro' ? 'DIV2K RDN-ESRGAN D10-G64 (10 Residual Dense Blocks)' : 'DIV2K RDN-ESRGAN D2-G64 (Fast Real-Time)',
        bytes: MODELS[key].byteLength
      };
    }
  };
})(window);
"""
        )
    print(f"Bundled tf.min.js ({os.path.getsize(tf_dst)//1024} KB) and neural_weights.js ({os.path.getsize(js_path)//1024} KB)")


if __name__ == "__main__":
    main()
