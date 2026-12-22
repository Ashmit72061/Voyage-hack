# Dependency and asset licenses

License identifiers below were checked against the local `package.json` dependencies, installed package metadata in `node_modules`, and Python distribution metadata available through `.venv/bin/python` / `importlib.metadata`. This is a direct-dependency inventory, not legal advice or a full transitive-dependency SBOM. `UNKNOWN` means local metadata did not identify a license; verify the package's included license before redistribution.

## Direct JavaScript dependencies

| Package | License |
|---|---|
| `@fontsource-variable/dm-sans` | SIL Open Font License 1.1 (OFL-1.1) |
| `@playwright/test` | Apache-2.0 |
| `@radix-ui/react-dialog` | MIT |
| `@tailwindcss/vite` | MIT |
| `@types/react`, `@types/react-dom` | MIT |
| `@vitejs/plugin-react` | MIT |
| `eslint` | MIT |
| `lucide-react` | ISC |
| `openapi-typescript` | MIT |
| `prettier` | MIT |
| `react`, `react-dom`, `react-router-dom` | MIT |
| `tailwindcss`, `typescript-eslint`, `vite` | MIT |
| `typescript` | Apache-2.0 |

DM Sans is distributed under OFL-1.1. Preserve its license and copyright notice when redistributing the font; see the package's included license file.

## Direct Python dependencies

| Distribution | License |
|---|---|
| `fastapi` | MIT |
| `httpx2` | BSD-3-Clause |
| `itsdangerous` | BSD-3-Clause (installed LICENSE.txt) |
| `openpyxl` | MIT |
| `psycopg` | LGPL-3.0-only |
| `psycopg-binary` | LGPL-3.0-only |
| `PyYAML` | MIT |
| `SQLAlchemy` | MIT |
| `pytest` | MIT |
| `uvicorn` | BSD-3-Clause |
| `llama-cpp-python` (optional CPU runtime) | MIT |

The optional installer downloads [Qwen3-0.6B-GGUF](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF) and [Qwen3-4B-GGUF](https://huggingface.co/Qwen/Qwen3-4B-GGUF) from Qwen under Apache-2.0. Weights are not redistributed here. See [the installer](../scripts/models.py) for the revisions and checksums.

## Illustrative portrait assets

Portraits are illustrative, not VNORA customers or employees. Unsplash license: <https://unsplash.com/license>.

| Asset filename stem | Photographer |
|---|---|
| `vAXmZOtLfo0` | DICSON |
| `IF9TK5Uy-KI` | Jake Nackos |
| `iFgRcqHznqg` | Joseph Gonzalez |
| `mEZ3PoFGs_k` | Michael Dam |
| `SJvDxw0azqw` | Christina @ wocintechchat.com |
| `w1ktfW7s3oU` | Aditya Sethia |
