from __future__ import annotations

import json
import sys
from pathlib import Path


def patch_function(config_path: Path) -> bool:
    config = json.loads(config_path.read_text(encoding="utf-8"))
    file_map = config.get("filePathMap", {})
    for task_path in list(file_map):
        filename = Path(task_path).name
        api_path = task_path.removeprefix("user/api/")
        excluded_api_file = (
            filename.startswith(".env")
            or filename == ".gitignore.env"
            or filename.endswith((".sql", ".dump"))
            or filename.startswith("test")
            or filename.startswith("migrar")
            or filename.startswith("migracion")
            or filename in {"alter.php", "prueba_conexion.php", "update_db.php"}
        )
        keep_runtime_file = (
            task_path.startswith(("php/", "lib/"))
            or task_path in {"helpers.js", "launcher.js", "launcher-orig.js"}
            or task_path.startswith("user/api/") and not excluded_api_file
        )
        if not keep_runtime_file or excluded_api_file and task_path.startswith("user/api/"):
            del file_map[task_path]

    launcher_source = file_map.get("launcher.js")
    runtime_launcher_source = ".vercel/builders/node_modules/vercel-php/dist/launchers/builtin.js"
    file_map.setdefault(
        "helpers.js",
        ".vercel/builders/node_modules/vercel-php/dist/launchers/helpers.js",
    )

    if launcher_source and launcher_source.startswith(".vercel/builders/"):
        file_map["launcher-orig.js"] = launcher_source
        file_map["launcher.js"] = "vercel-php-bridge.cjs"
    elif launcher_source == "vercel-php-bridge.cjs":
        file_map["launcher-orig.js"] = runtime_launcher_source

    config["handler"] = "launcher.js"
    config["launcherType"] = "Nodejs"
    config["awsLambdaHandler"] = "launcher.launcher"
    config_path.write_text(
        json.dumps(config, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return True


def main() -> int:
    output_root = Path(sys.argv[1] if len(sys.argv) > 1 else ".vercel/output")
    configs = sorted(output_root.glob("functions/api/*.func/.vc-config.json"))
    if not configs:
        print(f"No Vercel PHP function configs found under {output_root}")
        return 1

    for config_path in configs:
        patch_function(config_path)

    print(f"Patched {len(configs)} Vercel PHP function configs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
