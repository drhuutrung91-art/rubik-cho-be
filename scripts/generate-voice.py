#!/usr/bin/env python3
"""
Tạo toàn bộ file MP3 giọng cô giáo tiếng Việt (vi-VN-HoaiMyNeural) bằng edge-tts.
Tự động chia nhỏ câu dài (> 160 ký tự) để tránh timeout / ngắt kết nối WS,
loại bỏ trùng lặp theo SHA-256 nội dung và ghi public/audio/manifest.json.
"""
import asyncio
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"
VOICE = "vi-VN-HoaiMyNeural"
RATE = "-4%"
PITCH = "+2Hz"
CONCURRENCY = 1
MAX_RETRIES = 4
REQ_TIMEOUT = 40
CHUNK_LIMIT = 140


def clip_filename(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:10] + ".mp3"


def split_chunks(text: str, limit: int = CHUNK_LIMIT) -> list[str]:
    text = text.strip()
    if len(text) <= limit:
        return [text]
    sentences = [
        p.strip()
        for p in re.split(r"(?<=[.!?])\s+", text)
        if p.strip() and any(c.isalnum() for c in p)
    ]
    chunks: list[str] = []
    cur = ""
    for sent in sentences:
        if not cur:
            cur = sent
        elif len(cur) + 1 + len(sent) <= limit:
            cur = f"{cur} {sent}"
        else:
            chunks.append(cur)
            cur = sent
    if cur:
        chunks.append(cur)
    return [c for c in chunks if any(ch.isalnum() for ch in c)]


async def synth_chunk(chunk_text: str) -> bytes:
    last_err = ""
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            comm = edge_tts.Communicate(chunk_text, voice=VOICE, rate=RATE, pitch=PITCH)
            buf = bytearray()

            async def _collect():
                async for msg in comm.stream():
                    if msg["type"] == "audio":
                        buf.extend(msg["data"])

            await asyncio.wait_for(_collect(), timeout=REQ_TIMEOUT)
            if len(buf) > 500:
                return bytes(buf)
            last_err = "chunk rỗng hoặc quá nhỏ"
        except Exception as exc:
            last_err = f"{type(exc).__name__}: {exc}"
        await asyncio.sleep(1.5 * attempt)
    raise RuntimeError(last_err)


async def synth_one(
    sem: asyncio.Semaphore,
    filename: str,
    text: str,
    progress: dict,
    total: int,
) -> tuple[str, bool, str]:
    target = AUDIO_DIR / filename
    if target.exists() and target.stat().st_size > 500:
        progress["done"] += 1
        return (filename, True, "cached")

    tmp = target.with_suffix(".tmp.mp3")
    chunks = split_chunks(text)
    async with sem:
        try:
            out = bytearray()
            for idx, ch in enumerate(chunks):
                data = await synth_chunk(ch)
                out.extend(data)
                if idx + 1 < len(chunks):
                    await asyncio.sleep(0.35)
            tmp.write_bytes(out)
            tmp.replace(target)
            progress["done"] += 1
            print(f"Đã tạo ({progress['done']}/{total}): {filename} ({len(chunks)} đoạn, {len(out)} B)", flush=True)
            return (filename, True, "generated")
        except Exception as exc:
            if tmp.exists():
                tmp.unlink(missing_ok=True)
            progress["done"] += 1
            print(f"Lỗi {filename}: {exc}", file=sys.stderr, flush=True)
            return (filename, False, str(exc))


async def main() -> int:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    proc = subprocess.run(
        ["node", str(ROOT / "scripts" / "export-voice-script.mjs")],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    items = json.loads(proc.stdout)

    manifest: dict[str, str] = {}
    unique: dict[str, str] = {}
    for item in items:
        fn = clip_filename(item["text"])
        manifest[item["id"]] = fn
        unique[fn] = item["text"]

    print(f"Tổng số câu hướng dẫn: {len(items)} | File MP3 duy nhất: {len(unique)}", flush=True)
    sem = asyncio.Semaphore(CONCURRENCY)
    progress = {"done": 0}
    tasks = [synth_one(sem, fn, text, progress, len(unique)) for fn, text in unique.items()]
    results = await asyncio.gather(*tasks)

    failed = [(fn, msg) for fn, ok, msg in results if not ok]
    cached = sum(1 for _, ok, msg in results if ok and msg == "cached")
    generated = sum(1 for _, ok, msg in results if ok and msg == "generated")

    if failed:
        print(f"LỖI: {len(failed)} file không tạo được:", file=sys.stderr)
        for fn, msg in failed[:10]:
            print(f"  - {fn}: {msg}", file=sys.stderr)
        return 1

    # Dọn các file .mp3 cũ không còn được tham chiếu
    valid_files = set(unique.keys())
    removed = 0
    for existing in AUDIO_DIR.glob("*.mp3"):
        if existing.name not in valid_files:
            existing.unlink(missing_ok=True)
            removed += 1

    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    total_bytes = sum((AUDIO_DIR / fn).stat().st_size for fn in valid_files)
    print(f"Hoàn tất! Tạo mới: {generated}, dùng lại cache: {cached}, xoá file cũ: {removed}.")
    print(f"Tổng dung lượng audio: {total_bytes / 1024:.1f} KB ({total_bytes / (1024 * 1024):.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
