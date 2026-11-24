#!/usr/bin/env python3
"""AAC (.m4a) fallbacks for browsers that cannot play Ogg Vorbis (iPhone/iPad Safari before Ogg support).

BGM: re-encoded from the loudness-normalised mixes in audio-src/wav/*_mix.wav (fallback: the .ogg) at 96 kbps.
SFX: re-encoded from dist/audio/sfx/*.ogg at 64 kbps mono.
Run from anywhere: python audio-src/make_m4a.py
"""
import subprocess
from pathlib import Path

import render_bgm

ROOT = Path(__file__).resolve().parent
BGM = ROOT.parent / "dist" / "audio" / "bgm"
SFX = ROOT.parent / "dist" / "audio" / "sfx"


def enc(src: Path, dst: Path, args):
    cmd = [str(render_bgm.find_exe("ffmpeg.exe")), "-y", "-loglevel", "error", "-i", str(src), "-map_metadata", "-1",
           "-c:a", "aac", *args, "-movflags", "+faststart", str(dst)]
    subprocess.check_call(cmd)
    print(f"{dst.name}: {dst.stat().st_size} bytes")


for ogg in sorted(BGM.glob("*.ogg")):
    mix = render_bgm.WAV / f"{ogg.stem}_mix.wav"
    enc(mix if mix.exists() else ogg, ogg.with_suffix(".m4a"), ["-b:a", "96k", "-ar", "44100", "-ac", "2"])
for ogg in sorted(SFX.glob("*.ogg")):
    enc(ogg, ogg.with_suffix(".m4a"), ["-b:a", "64k", "-ac", "1"])
