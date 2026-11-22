"""Wire a hosted MySQL into the deployed Vercel site and seed it.

Run from the repository root:

    backend/.venv/Scripts/python.exe scripts/setup_hosted_db.py

It reads ``db-credentials`` (git-ignored) for a single Aiven-style connection
URI, pushes DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME / DB_SSL_CA to
the Vercel production environment, creates the tables, seeds the demo data and
redeploys. Secret values are never printed.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CREDENTIALS = ROOT / "db-credentials"
CA_FILE = ROOT / "database" / "ca.pem"
# Windows only exposes the launcher as npx.cmd / vercel.cmd to CreateProcess.
_NPX = shutil.which("npx") or shutil.which("npx.cmd") or "npx"
VERCEL = [_NPX, "--yes", "vercel@latest"]
LE_CA_URL = "https://letsencrypt.org/certs/isrgrootx1.pem.txt"
ENV_NAMES = ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME", "DB_SSL_CA"]
MANAGE = str(ROOT / "backend" / "manage.py")


def fail(message: str) -> "None":
    print(f"ERROR: {message}")
    raise SystemExit(1)


def read_uri() -> str:
    if not CREDENTIALS.is_file():
        fail(f"missing {CREDENTIALS.name}; copy db-credentials.example and paste the URI")
    for line in CREDENTIALS.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("mysql://"):
            return line
        if line.lower().startswith("mysql_url="):
            return line.split("=", 1)[1].strip()
    fail("no mysql:// URI found in db-credentials")


def parse(uri: str) -> dict[str, str]:
    parts = urllib.parse.urlsplit(uri)
    if not parts.hostname:
        fail("the URI has no host")
    database = parts.path.lstrip("/") or "defaultdb"
    return {
        "DB_HOST": parts.hostname,
        "DB_PORT": str(parts.port or 3306),
        "DB_USER": urllib.parse.unquote(parts.username or ""),
        "DB_PASSWORD": urllib.parse.unquote(parts.password or ""),
        "DB_NAME": database,
    }


def ensure_ca() -> None:
    """Aiven MySQL serves Let's Encrypt certificates; ship the root CA with the repo."""
    if CA_FILE.is_file() and CA_FILE.stat().st_size > 0:
        print(f"CA certificate present: {CA_FILE.relative_to(ROOT)}")
        return
    CA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(LE_CA_URL, timeout=30) as response:
        pem = response.read().decode("utf-8")
    if "BEGIN CERTIFICATE" not in pem:
        fail("downloaded CA file does not look like a PEM certificate")
    CA_FILE.write_text(pem, encoding="utf-8")
    print(f"Saved CA certificate to {CA_FILE.relative_to(ROOT)}")


def push_env(name: str, value: str) -> None:
    subprocess.run(
        VERCEL + ["env", "rm", name, "production", "--yes"],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    result = subprocess.run(
        VERCEL + ["env", "add", name, "production"],
        cwd=ROOT, input=value, text=True,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    if result.returncode != 0:
        fail(f"could not set {name} on Vercel:\n{result.stdout}")
    print(f"  {name} set on Vercel (production)")


def run(command: list[str], env: dict[str, str]) -> None:
    result = subprocess.run(command, cwd=ROOT, env=env, text=True)
    if result.returncode != 0:
        fail(f"command failed: {' '.join(command)}")


def main() -> None:
    settings = parse(read_uri())
    print(f"Target: {settings['DB_USER']}@{settings['DB_HOST']}:{settings['DB_PORT']}/{settings['DB_NAME']}")

    ensure_ca()
    settings["DB_SSL_CA"] = "database/ca.pem"

    print("Pushing environment variables to Vercel...")
    for name in ENV_NAMES:
        push_env(name, settings[name])

    python = sys.executable
    env = dict(os.environ)
    env.update(settings)

    print("Creating tables and seeding demo data...")
    run([python, MANAGE, "deploy"], {**env, "PYTHONPATH": str(ROOT / "backend")})

    print("Row counts:")
    run([python, MANAGE, "check"], {**env, "PYTHONPATH": str(ROOT / "backend")})

    print("Redeploying so the functions pick up the new variables...")
    run(VERCEL + ["--prod", "--yes"], env)

    print("Done.")


if __name__ == "__main__":
    main()
