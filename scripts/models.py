"""Install the optional Apache-2.0 Qwen weights in the ignored workspace."""

import hashlib
from pathlib import Path
from urllib.request import urlopen

MODELS = {
    "small": (
        "0.6B",
        "Q8_0",
        "23749fefcc72300e3a2ad315e1317431b06b590a",
        "9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031",
    ),
    "large": (
        "4B",
        "Q4_K_M",
        "bc640142c66e1fdd12af0bd68f40445458f3869b",
        "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5",
    ),
}


def verified(path, digest):
    if not path.is_file():
        return False
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest() == digest


def install(tier):
    size, quant, revision, digest = MODELS[tier]
    target = Path(".data") / f"{tier}.gguf"
    target.parent.mkdir(exist_ok=True)
    if verified(target, digest):
        print(f"Qwen3-{size} verified.")
        return
    if target.exists():
        raise SystemExit(f"Unexpected file at {target}. Move it before installing.")
    part = target.with_suffix(".gguf.part")
    if not verified(part, digest):
        print(f"Downloading Qwen3-{size} from Hugging Face…", flush=True)
        url = f"https://huggingface.co/Qwen/Qwen3-{size}-GGUF/resolve/{revision}/Qwen3-{size}-{quant}.gguf"
        with urlopen(url, timeout=90) as response, part.open("wb") as out:
            while block := response.read(1024 * 1024):
                out.write(block)
                if out.tell() % (128 * 1024 * 1024) == 0:
                    print(f"{out.tell() // 1048576} MiB", flush=True)
        if not verified(part, digest):
            raise SystemExit(
                f"Checksum mismatch for {part}. Please retry the installation."
            )
    part.replace(target)
    print(f"Installed Qwen3-{size} ({quant}).")


if __name__ == "__main__":
    for key in MODELS:
        install(key)
