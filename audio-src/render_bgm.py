#!/usr/bin/env python3
"""Render arranged MIDIs through FluidSynth + GeneralUser GS, then encode loopable OGG."""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOOLS = ROOT / "tools"
SF2 = ROOT / "soundfonts" / "GeneralUser-GS.sf2"
MIDI = ROOT / "midi"
WAV = ROOT / "wav"
DIST = ROOT.parent / "dist" / "audio" / "bgm"
PREVIEW = ROOT / "preview"

TRACKS = ["chinese_tea", "chinese_tea_battle", "pocket_watch", "septette"]


def find_exe(name: str) -> Path:
    hits = list(TOOLS.rglob(name))
    if not hits:
        raise SystemExit(f"missing {name} under {TOOLS}")
    return hits[0]


def run(cmd, cwd=None):
    print(">", " ".join(str(c) for c in cmd))
    subprocess.check_call(cmd, cwd=cwd)


def main():
    fluidsynth = find_exe("fluidsynth.exe")
    ffmpeg = find_exe("ffmpeg.exe")
    if not SF2.exists():
        raise SystemExit(f"missing soundfont {SF2}")
    WAV.mkdir(parents=True, exist_ok=True)
    DIST.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)

    fluid_dir = fluidsynth.parent
    for name in TRACKS:
        mid = MIDI / f"{name}.mid"
        wav = WAV / f"{name}.wav"
        faded = WAV / f"{name}_mix.wav"
        ogg = DIST / f"{name}.ogg"
        if not mid.exists():
            raise SystemExit(f"missing {mid}")
        run([
            str(fluidsynth), "-ni", "-g", "0.55", "-R", "1", "-C", "1",
            "-r", "44100", "-F", str(wav), str(SF2), str(mid),
        ], cwd=str(fluid_dir))
        # Mix for in-game BGM. Tiny start/end fades (via reverse trick) remove clicks
        # without eating the loop seam.
        run([
            str(ffmpeg), "-y", "-i", str(wav),
            "-af", "highpass=f=30,loudnorm=I=-16:LRA=10:TP=-1.5,afade=t=in:st=0:d=0.01,areverse,afade=t=in:st=0:d=0.01,areverse",
            "-ar", "44100", "-ac", "2", str(faded),
        ])
        run([
            str(ffmpeg), "-y", "-i", str(faded),
            "-c:a", "libvorbis", "-q:a", "4", "-ar", "44100", "-ac", "2",
            str(ogg),
        ])
        preview = PREVIEW / f"{name}_preview.ogg"
        run([
            str(ffmpeg), "-y", "-i", str(ogg), "-t", "18",
            "-af", "afade=t=out:st=15:d=3",
            "-c:a", "libvorbis", "-q:a", "4",
            str(preview),
        ])
        size = ogg.stat().st_size
        print(f"OK {name}: {ogg} ({size} bytes, {size/1048576:.2f} MiB)")
    print("done")


if __name__ == "__main__":
    main()
