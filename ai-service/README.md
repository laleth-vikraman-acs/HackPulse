# Local document processing on Windows

Run PowerShell from the project root alongside package.json. The [engineering report](../PHASE5.md) explains the measured results. Use synthetic documents while evaluating the prototype.

## First installation

Use 64-bit Python 3.12 with the Windows py launcher, Node 26, Git and curl.exe. Close running development servers before replacing dependencies. Back up the database and document key before migrating.

```powershell
npm.cmd ci
if (!(Test-Path .env.development.local)) { node scripts/local.mjs }
npm.cmd run db:init
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-ai.ps1
npm.cmd run dev:ai
```

The setup script creates ai-service/.venv and installs the pinned packages. The tesserocr wheel supplies native Tesseract. The script downloads tam, eng and osd from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) into .data/tessdata and checks them against the project's recorded SHA-256 values. A different file stops installation. Review any changed upstream assets before changing pins. No machine-wide PATH change is required.

## HP Victus with NVIDIA GPU

Check the driver with `nvidia-smi`. To add CUDA and DocRes, stop the server and run the following in the same directory. Omit -DocRes for CUDA illumination only.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-ai.ps1 -GPU -DocRes
ai-service\.venv\Scripts\python.exe -c "import torch; print(torch.__version__,torch.cuda.is_available())"
npm.cmd run dev:ai
```

This installs torch 2.11.0 and torchvision 0.26.0 from the cu128 wheel index. It checks out [DocRes](https://github.com/ZZZHANG-jx/DocRes/tree/d3e3a18c7c7ad10e4615ca2eb6a10f83128d8560) in .data/research and checks both files from the [linked demo](https://huggingface.co/spaces/qubvel-hf/documents-restoration/tree/e9d734906ea26ec569a8daeac0bfd14f495990ab) against their Git LFS SHA-256 identifiers. The worker detects .data/models/docres.pkl and mbd.pkl. Treat the checkout as executable code and restrict local write access. The runtime adapts upstream inference to FP32 in memory, disables gradients and requests weights-only loading. No training is involved.

## Return visits

```powershell
Set-Location D:\e-Nila_Thozhan\e-Nile_Thozhn
npm.cmd run dev:ai
```

Visit http://127.0.0.1:3174 exactly. If the website is already running alone, use `npm.cmd run ai:worker` in another shell. Use one worker per database. Stop with Ctrl+C. The separate property demo on port 3176 has a different database. The combined launcher runs the website and a local queue consumer. Python communicates over private stdin/stdout with a per-process token. No additional HTTP server or inbound port is needed.

## Configuration

Keep secrets out of source control. Use .env.development.local for development. See [.env.example](../.env.example) and [the portal instructions](../README.md) for authentication and SMS settings.

- APP_ORIGIN must match the browser origin. Both processes need the same DB_FILE and document key. AUTH_SECRET is generated on first setup. Development falls back to the current user's .ent-private/documents.key. In production set DOCUMENT_KEY to the same 32-byte base64 key in both processes and configure production auth separately. Losing or replacing the key breaks decryption.
- AI_PYTHON can override the interpreter path. TESSDATA_DIR overrides the language folder. AI_DEVICE=cpu disables CUDA. DOCRES_MAX defaults to 640 pixels for the worker. For custom trusted installations set DOCRES_ROOT, DOCRES_MODEL, DOCRES_MBD and the two matching *_SHA256 settings. Restart after changes.
- AI_ADMIN is an optional department reference for authenticated GET /api/intelligence?health. Check worker freshness, languages and device. Checkpoint availability and an in-memory model are separate states. Loading starts on demand.
- Leave OPENAI_API_KEY empty for local use. To enable optional citizen questions set this server secret and OPENAI_MODEL (default gpt-4.1-mini), then restart. A consenting request sends the question, selected page text and an image of the first selected document page to OpenAI. This may include personal information. The client requests store=false. Review provider handling and costs before enabling. The Python queue worker does not receive the API key.

## Reproduce the experiments

Use Chrome and the Nirmala UI font on Windows. Start a new shell without exported model settings. The current development laptop uses an additional .data/pydeps directory for locally installed packages. A fresh virtual environment uses its normal site-packages.

```powershell
node tests/fixtures.mjs
$env:PYTHONUTF8="1"
$env:PYTHONPATH="$pwd\.data\pydeps;$pwd\ai-service"
$python="ai-service\.venv\Scripts\python.exe"
& $python ai-service/test_engine.py
& $python ai-service/bench.py
npm.cmd run test:unit
npm.cmd run test:ai
```

For the second run after the verified DocRes installation, keep that shell open and run

```powershell
$env:DOCRES_ROOT="$pwd\.data\research\DocRes"
$env:DOCRES_MODEL="$pwd\.data\models\docres.pkl"
$env:DOCRES_MBD="$pwd\.data\models\mbd.pkl"
$env:DOCRES_MODEL_SHA256="1d6a89d754fe1e58ffd1865eab0ef3f03344798d39197b2d9a77ce4fbc8c02fd"
$env:DOCRES_MBD_SHA256="7c2dc15a6b0e613adf7c3a794891f44caef544b92c5898ac610ae689e9cd9085"
$env:TORCH_FORCE_WEIGHTS_ONLY_LOAD="1"
 
$env:DOCRES_MAX="640"
& $python ai-service/bench.py
```

The benchmark overwrites benchmark.json or docres-benchmark.json according to the verified model configuration. Check actual methods and device in each row for fallback. Avoid running unrelated GPU workloads during comparisons.
