#!/usr/bin/env python3
"""Fetch latest Instagram posts from a Behold.so JSON feed (BEHOLD_FEED_URL).

Uses only the Python standard library so GitHub Actions needs no extra installs.
Downloads optimized WebP/JPEG thumbnails into images/instagram/ so GitHub Pages
serves them directly with unlimited visitor traffic and zero third-party requests.
"""

from __future__ import annotations

import json
import mimetypes
import os
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "instagram.json"
IMAGES_DIR = ROOT / "images" / "instagram"


def fetch_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "AnanyaKriti-Feed-Sync/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_image(url: str, dest_stem: pathlib.Path) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "AnanyaKriti-Feed-Sync/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        content_type = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        data = resp.read()

    ext = {
        "image/webp": ".webp",
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
    }.get(content_type)
    if not ext:
        path_ext = pathlib.Path(urllib.parse.urlparse(url).path).suffix.lower()
        ext = path_ext if path_ext in {".webp", ".jpg", ".jpeg", ".png"} else (mimetypes.guess_extension(content_type) or ".jpg")
    if ext == ".jpeg":
        ext = ".jpg"

    dest = dest_stem.with_suffix(ext)
    dest.write_bytes(data)
    return dest.relative_to(ROOT).as_posix()


def pick_image_url(item: dict) -> str | None:
    sizes = item.get("sizes") or {}
    # Prefer optimized 700px WebP (crisp on 290px @2x cards, small repo footprint)
    for key in ("medium", "large", "small", "full"):
        entry = sizes.get(key)
        if isinstance(entry, dict) and entry.get("mediaUrl"):
            return entry["mediaUrl"]

    media_type = str(item.get("mediaType") or item.get("media_type") or "").upper()
    if media_type == "VIDEO":
        return item.get("thumbnailUrl") or item.get("thumbnail_url")
    return item.get("mediaUrl") or item.get("media_url")


def clean_caption(raw_text: str) -> str:
    # Strip #hashtags even when stuck together without spaces (e.g. #fyp#reels#art)
    text = re.sub(r"#[^\s#]+", "", str(raw_text or ""))
    text = " ".join(text.split()).strip(" ·—-|,")
    if len(text) > 120:
        text = text[:117].rstrip() + "…"
    return text


def load_existing_posts() -> dict[str, dict]:
    if not DATA_FILE.exists():
        return {}
    try:
        data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {}
    if not isinstance(data, list):
        return {}
    existing: dict[str, dict] = {}
    for post in data:
        if not isinstance(post, dict):
            continue
        post_id = str(post.get("id") or "")
        image = str(post.get("image") or "")
        # Only preserve real downloaded posts from images/instagram/ (never dummy data)
        if post_id and image.startswith("images/instagram/") and (ROOT / image).is_file():
            existing[post_id] = post
    return existing


def main() -> int:
    feed_url = os.environ.get("BEHOLD_FEED_URL", "").strip()
    if not feed_url:
        print("BEHOLD_FEED_URL is not set; skipping fetch.")
        return 0

    try:
        max_posts = max(1, min(20, int(os.environ.get("INSTAGRAM_LIMIT", "10"))))
    except ValueError:
        max_posts = 10

    try:
        payload = fetch_json(feed_url)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        print(f"Behold HTTP {exc.code}: {body}", file=sys.stderr)
        return 1
    except urllib.error.URLError as exc:
        print(f"Behold request failed: {exc}", file=sys.stderr)
        return 1

    raw_items = payload.get("posts") if isinstance(payload, dict) else payload
    if not isinstance(raw_items, list):
        print("Unexpected Behold JSON response format.", file=sys.stderr)
        return 1

    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)

    # Start with previously archived real posts so the strip grows to 10 over time
    merged: dict[str, dict] = load_existing_posts()
    fetched_count = 0

    for item in raw_items:
        post_id = str(item.get("id") or "")
        permalink = item.get("permalink")
        image_url = pick_image_url(item)
        if not (post_id and permalink and image_url):
            continue

        stem = IMAGES_DIR / f"post-{post_id}"
        existing_post = merged.get(post_id)
        rel_path = existing_post["image"] if existing_post else None
        if not rel_path or not (ROOT / rel_path).is_file():
            try:
                rel_path = download_image(image_url, stem)
            except Exception as exc:  # noqa: BLE001
                print(f"Warning: could not download image for post {post_id}: {exc}", file=sys.stderr)
                continue

        media_type = str(item.get("mediaType") or item.get("media_type") or "").upper()
        raw_caption = item.get("prunedCaption") or item.get("caption") or ""
        caption = clean_caption(raw_caption)

        merged[post_id] = {
            "id": post_id,
            "image": rel_path,
            "permalink": str(permalink),
            "caption": caption,
            "media_type": media_type,
            "timestamp": item.get("timestamp") or (existing_post or {}).get("timestamp", ""),
        }
        fetched_count += 1

    if not fetched_count and not merged:
        print("No usable Instagram posts returned; keeping existing feed unchanged.")
        return 0

    # Sort newest first and retain up to max_posts (default 10)
    posts = sorted(merged.values(), key=lambda p: p.get("timestamp") or "", reverse=True)[:max_posts]
    kept_files = {(ROOT / p["image"]).resolve() for p in posts}

    for existing in IMAGES_DIR.glob("post-*"):
        if existing.is_file() and existing.resolve() not in kept_files:
            existing.unlink()

    DATA_FILE.write_text(json.dumps(posts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated {DATA_FILE.relative_to(ROOT)} with {len(posts)} post(s) ({fetched_count} refreshed).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
