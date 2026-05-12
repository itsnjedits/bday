"""
generatejson.py
Birthday Website — Media JSON Generator
Run this script locally on Windows to auto-generate media.json.

Usage:
    python generatejson.py
"""

import os
import json
import re
from urllib.parse import quote

# ──────────────────────────────────────────────
# HARDCODED PATHS
# ──────────────────────────────────────────────
ROOT_DIR    = r"Y:\WEB DEVELOPMENT\bday"
AUDIO_DIR   = os.path.join(ROOT_DIR, "audio")
IMAGE_DIR   = os.path.join(ROOT_DIR, "images")
OUTPUT_FILE = os.path.join(ROOT_DIR, "media.json")

# ──────────────────────────────────────────────
# GITHUB PAGES BASE URL
# ──────────────────────────────────────────────
GITHUB_BASE = "https://itsnjedits.github.io/bday"

# ──────────────────────────────────────────────
# SUPPORTED FILE TYPES
# ──────────────────────────────────────────────
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".m4a"}


def format_title(filename: str) -> str:
    """
    Convert filename into clean title.
    """

    name = os.path.splitext(filename)[0]

    # replace separators with spaces
    name = re.sub(r"[_\-\.]+", " ", name)

    # camelCase split
    name = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name)

    # remove extra spaces
    name = re.sub(r"\s+", " ", name).strip()

    return name.title()


def build_github_url(base: str, folder: str, filename: str) -> str:
    """
    Build properly encoded GitHub Pages URL.
    """

    # URL encode filename safely
    encoded_filename = quote(filename)

    return f"{base}/{folder}/{encoded_filename}"


def collect_files(directory: str, extensions: set, media_type: str, folder_name: str) -> list:
    """
    Scan folder and generate media entries.
    """

    entries = []

    if not os.path.isdir(directory):
        print(f"[WARN] Missing directory: {directory}")
        return entries

    for filename in sorted(os.listdir(directory), key=lambda f: f.lower()):

        filepath = os.path.join(directory, filename)

        if not os.path.isfile(filepath):
            continue

        ext = os.path.splitext(filename)[1].lower()

        if ext not in extensions:
            continue

        entry = {
            "name": filename,
            "title": format_title(filename),
            "url": build_github_url(
                GITHUB_BASE,
                folder_name,
                filename
            ),
            "type": media_type
        }

        entries.append(entry)

        print(f"✔ {media_type:<6} {filename}")

    return entries


def main():

    print("=" * 60)
    print("Birthday Website — media.json Generator")
    print("=" * 60)
    print()

    # ─────────────────────────────
    # Images
    # ─────────────────────────────
    print("📸 Scanning images...")

    images = collect_files(
        directory=IMAGE_DIR,
        extensions=IMAGE_EXTS,
        media_type="image",
        folder_name="images"
    )

    print(f"Found {len(images)} image(s)\n")

    # ─────────────────────────────
    # Audio
    # ─────────────────────────────
    print("🎵 Scanning audio...")

    audio = collect_files(
        directory=AUDIO_DIR,
        extensions=AUDIO_EXTS,
        media_type="audio",
        folder_name="audio"
    )

    print(f"Found {len(audio)} audio file(s)\n")

    # ─────────────────────────────
    # Final JSON
    # ─────────────────────────────
    media_data = {
        "images": images,
        "audio": audio
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(media_data, f, indent=2, ensure_ascii=False)

    print("=" * 60)
    print("✅ media.json generated successfully")
    print(f"Location: {OUTPUT_FILE}")
    print("=" * 60)


if __name__ == "__main__":
    main()