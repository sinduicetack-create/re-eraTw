#!/usr/bin/env python3
"""Stage 2 (bamboo forest) BGM: original from-scratch MIDI arrangements.

New fan arrangements written for fogline-survivor, using the same Song class
and helpers as compose_bgm.py. Melodies are re-written from memory in the
spirit of the originals; they are not transcriptions of official audio and
do not use third-party MIDI files.

  usa_banner         ← お宇佐さまの素い幡（竹林地圖）
  usa_banner_battle  ← お宇佐さまの素い幡（因幡帝戰）
  invisible_moon     ← 狂気の瞳 ～ Invisible Full Moon（鈴仙戰）

Original compositions: ZUN / Team Shanghai Alice (上海アリス幻樂団)
Arrangement: 霧夜守線 / fogline-survivor (美術, 2026)

Usage: python compose_bgm_stage2.py [--out DIR]
"""
from __future__ import annotations

import argparse
from pathlib import Path

from compose_bgm import CHORDS, Song, arp, ostinato_8ths, pad_prog, roots_of, walking_bass

CHORDS = dict(CHORDS)
CHORDS.update({
    "D":   ["D2", "A2", "D3", "F#3", "A3"],
    "Bm":  ["B1", "F#2", "B2", "D3", "F#3"],
    "E":   ["E2", "B2", "E3", "G#3", "B3"],
    "E7":  ["E2", "B2", "D3", "G#3", "B3"],
    "F#m": ["F#2", "C#3", "F#3", "A3", "C#4"],
    "Bbm": ["Bb1", "F2", "Bb2", "Db3", "F3"],
    "Dm7": ["D2", "A2", "C3", "F3", "A3"],
    "Am7": ["A1", "E2", "G2", "C3", "E3"],
})


def _pad(prog):
    import compose_bgm
    compose_bgm.CHORDS.update(CHORDS)
    return prog


# --- お宇佐さまの素い幡：跳來跳去的 D 大調五聲音階 -----------------------------

USA_A = [
    ("A4", 0.5), ("D5", 0.5), ("E5", 0.5), ("F#5", 0.5), ("A5", 1.0), ("F#5", 0.5), ("E5", 0.5),
    ("D5", 0.5), ("E5", 0.5), ("F#5", 0.5), ("E5", 0.5), ("D5", 1.0), ("B4", 1.0),
    ("A4", 0.5), ("B4", 0.5), ("D5", 0.5), ("E5", 0.5), ("F#5", 0.75), ("E5", 0.25), ("D5", 0.5), ("B4", 0.5),
    ("A4", 1.5), ("B4", 0.5), ("A4", 2.0),
    ("A4", 0.5), ("D5", 0.5), ("E5", 0.5), ("F#5", 0.5), ("A5", 1.0), ("B5", 0.5), ("A5", 0.5),
    ("F#5", 0.5), ("A5", 0.5), ("B5", 0.5), ("D6", 0.5), ("B5", 1.0), ("A5", 1.0),
    ("F#5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("F#5", 0.5), ("A5", 0.5), ("E5", 0.5), ("F#5", 0.5),
    ("D5", 3.0), (".", 1.0),
]
USA_B = [
    ("B5", 0.5), ("A5", 0.5), ("F#5", 1.0), ("A5", 0.5), ("F#5", 0.5), ("E5", 1.0),
    ("F#5", 0.5), ("E5", 0.5), ("D5", 1.0), ("B4", 1.0), ("D5", 1.0),
    ("E5", 0.5), ("F#5", 0.5), ("A5", 0.5), ("B5", 0.5), ("A5", 0.5), ("F#5", 0.5), ("E5", 0.5), ("D5", 0.5),
    ("E5", 3.0), (".", 1.0),
    ("B5", 0.5), ("D6", 0.5), ("B5", 0.5), ("A5", 0.5), ("F#5", 1.0), ("A5", 1.0),
    ("B5", 0.5), ("A5", 0.5), ("F#5", 0.5), ("E5", 0.5), ("D5", 1.0), ("E5", 1.0),
    ("F#5", 0.5), ("A5", 0.5), ("E5", 0.5), ("F#5", 0.5), ("D5", 0.5), ("E5", 0.5), ("B4", 0.5), ("D5", 0.5),
    ("A4", 2.0), ("E5", 1.0), ("A5", 1.0),
]
USA_PROG_A = ["D", "Bm", "G", "A", "D", "Bm", "G", "D"]
USA_PROG_B = ["G", "D", "Em", "A", "G", "D", "Bm", "A"]
USA_INTRO = [
    ("D6", 0.5), ("A5", 0.5), ("F#5", 0.5), ("A5", 0.5), ("D6", 0.5), ("A5", 0.5), ("F#5", 0.5), ("E5", 0.5),
    ("D5", 0.5), ("F#5", 0.5), ("A5", 0.5), ("B5", 0.5), ("A5", 2.0),
]


def drums_usa(s, part, start_bar, n_bars, battle):
    kick, snare, chh, ohh, wb_h, wb_l, clap, crash, tamb = 36, 38, 42, 46, 76, 77, 39, 49, 54
    for b in range(n_bars):
        t = (start_bar + b) * 4
        # 兔子跳的附點節奏
        for beat in (0, 1.5, 2) if not battle else (0, 1.5, 2, 3.5):
            s.note(part, t + beat, 0.3, kick, 88 if battle else 70)
        if battle:
            s.note(part, t + 1, 0.25, snare, 82)
            s.note(part, t + 3, 0.25, snare, 86)
            for i in range(8):
                s.note(part, t + i * 0.5, 0.15, chh if i % 2 == 0 else ohh, 52 if i % 2 == 0 else 40)
        else:
            s.note(part, t + 1, 0.2, clap, 58)
            s.note(part, t + 3, 0.2, clap, 62)
            for i in range(4):
                s.note(part, t + i + 0.5, 0.15, tamb, 46)
        s.note(part, t, 0.12, wb_h, 64)
        s.note(part, t + 2.5, 0.12, wb_l, 56)
        if b % 8 == 0:
            s.note(part, t, 1.0, crash, 80 if battle else 62)
        if battle and b % 8 == 7:
            for i, tom in enumerate((50, 48, 45, 43)):
                s.note(part, t + 2 + i * 0.5, 0.3, tom, 72 + i * 4)


def compose_usa_banner(path: Path, battle: bool = False) -> Path:
    _pad(None)
    bpm = 162 if battle else 146
    title = "Usa's Banner (battle arrange)" if battle else "Usa's Banner (bamboo sunrise arrange)"
    s = Song(title, bpm)
    lead = s.add_part("lead", program=80 if battle else 77, channel=0, volume=96 if battle else 98, pan=66, reverb=60)  # square / shakuhachi
    shami = s.add_part("shamisen", program=106, channel=1, volume=84, pan=42, reverb=40)
    marimba = s.add_part("marimba", program=12, channel=2, volume=76, pan=86, reverb=50)
    pizz = s.add_part("pizz", program=45, channel=3, volume=70, pan=54, reverb=50)
    pad = s.add_part("pad", program=48 if battle else 49, channel=4, volume=60, pan=64, reverb=96, chorus=40)
    bass = s.add_part("bass", program=33 if battle else 32, channel=5, volume=96, pan=64, reverb=20)
    flute = s.add_part("flute", program=72, channel=6, volume=70, pan=30, reverb=80)
    drums = s.add_part("drums", channel=9, volume=96 if battle else 84, reverb=36)

    # intro (4 bars)
    pad_prog(s, pad, 0, ["D", "G", "D", "A"], vel=50)
    s.phrase(marimba, 0, USA_INTRO * 2, vel=72)
    for b, ch in enumerate(["D", "G", "D", "A"]):
        s.note(bass, b * 4, 3.6, CHORDS[ch][0], 80)
    drums_usa(s, drums, 2, 2, battle)

    def section(bar, prog, melody, harmony):
        pad_prog(s, pad, bar, prog, vel=58)
        walking_bass(s, bass, bar, roots_of(prog), vel=92)
        drums_usa(s, drums, bar, len(prog), battle)
        s.phrase(lead, bar * 4, melody, vel=98 if battle else 92, gap=0.05)
        if harmony:
            s.phrase(flute, bar * 4 + 0.5, melody, vel=54, gap=0.1)
        for i, ch in enumerate(prog):
            tones = CHORDS[ch]
            ostinato_8ths(s, shami, bar + i, 1, [tones[2], None, tones[3], tones[2], None, tones[4], tones[3], None], vel=62)
            ostinato_8ths(s, pizz, bar + i, 1, [tones[1], tones[3]], vel=54)
            if battle or i % 2:
                arp(s, marimba, (bar + i) * 4, 4, tones[2:], unit=0.5, vel=50)

    section(4, USA_PROG_A, USA_A, False)
    section(12, USA_PROG_A, USA_A, True)
    section(20, USA_PROG_B, USA_B, False)
    section(28, USA_PROG_A, USA_A, True)
    # tail: one bar resolving to D, loops back to the intro
    s.chord(pad, 36 * 4, 3.8, CHORDS["D"][1:], 60)
    s.note(bass, 36 * 4, 3.6, "D2", 88)
    s.note(lead, 36 * 4, 2.0, "D5", 84)
    s.phrase(marimba, 36 * 4 + 2, [("A5", 0.5), ("F#5", 0.5), ("E5", 0.5), ("A4", 0.5)], vel=66)
    drums_usa(s, drums, 36, 1, battle)
    return s.save(path)


# --- 狂気の瞳 ～ Invisible Full Moon：A 小調、合成器、緊張的八分音符 ------------

MOON_A = [
    ("A5", 0.5), ("C6", 0.5), ("B5", 0.5), ("A5", 0.5), ("E5", 1.0), ("E5", 0.5), ("G5", 0.5),
    ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 2.0),
    ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("D5", 1.0), ("A4", 1.0),
    ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("E5", 2.0),
    ("A5", 0.5), ("C6", 0.5), ("B5", 0.5), ("A5", 0.5), ("E6", 1.0), ("D6", 0.5), ("C6", 0.5),
    ("B5", 0.5), ("C6", 0.5), ("D6", 0.5), ("B5", 0.5), ("G5", 2.0),
    ("A5", 0.5), ("G5", 0.5), ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("F5", 0.5), ("G#5", 0.5),
    ("A5", 3.0), (".", 1.0),
]
MOON_B = [
    ("E6", 1.5), ("D6", 0.5), ("C6", 1.0), ("B5", 1.0),
    ("C6", 0.5), ("B5", 0.5), ("A5", 0.5), ("G5", 0.5), ("A5", 2.0),
    ("F5", 0.5), ("A5", 0.5), ("C6", 0.5), ("F6", 0.5), ("E6", 1.0), ("C6", 1.0),
    ("D6", 0.5), ("C6", 0.5), ("B5", 0.5), ("G5", 0.5), ("B5", 2.0),
    ("E6", 1.5), ("D6", 0.5), ("C6", 1.0), ("E6", 1.0),
    ("F6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 0.5), ("D6", 2.0),
    ("C6", 0.5), ("B5", 0.5), ("A5", 0.5), ("G#5", 0.5), ("A5", 0.5), ("B5", 0.5), ("C6", 0.5), ("D6", 0.5),
    ("E6", 2.0), ("G#5", 2.0),
]
MOON_PROG_A = ["Am", "Em", "Dm", "C", "Am", "G", "Dm", "E"]
MOON_PROG_B = ["Am", "Am7", "F", "G", "Am", "Dm", "E", "E7"]


def drums_moon(s, part, start_bar, n_bars, intro=False):
    kick, snare, chh, ohh, crash, ride, clap = 36, 38, 42, 46, 49, 51, 39
    for b in range(n_bars):
        t = (start_bar + b) * 4
        if intro:
            for i in range(16):
                s.note(part, t + i * 0.25, 0.1, chh, 30 + (i % 4 == 0) * 18 + b * 6)
            if b % 2 == 1:
                for i in range(4):
                    s.note(part, t + 2 + i * 0.5, 0.2, snare, 60 + i * 8)
            continue
        for beat in (0, 0.75, 2, 2.5):
            s.note(part, t + beat, 0.3, kick, 96)
        s.note(part, t + 1, 0.3, snare, 86)
        s.note(part, t + 3, 0.3, snare, 90)
        s.note(part, t + 3, 0.2, clap, 50)
        for i in range(16):
            s.note(part, t + i * 0.25, 0.1, chh if i % 8 != 6 else ohh, 40 + (i % 2 == 0) * 12)
        if b % 8 == 0:
            s.note(part, t, 1.5, crash, 90)
        if b % 8 == 7:
            for i in range(8):
                s.note(part, t + 2 + i * 0.25, 0.15, snare, 64 + i * 4)


def compose_invisible_moon(path: Path) -> Path:
    _pad(None)
    s = Song("Lunatic Eyes ~ Invisible Full Moon (bamboo arrange)", 156)
    lead = s.add_part("lead", program=81, channel=0, volume=96, pan=64, reverb=56, chorus=30)  # saw lead
    piano = s.add_part("piano", program=0, channel=1, volume=80, pan=46, reverb=58)
    synth = s.add_part("arp", program=87, channel=2, volume=62, pan=86, reverb=60, chorus=30)  # bass+lead used as arp
    strings = s.add_part("strings", program=50, channel=3, volume=66, pan=64, reverb=96, chorus=40)
    bass = s.add_part("bass", program=38, channel=4, volume=100, pan=64, reverb=16)  # synth bass
    bell = s.add_part("bell", program=9, channel=5, volume=58, pan=24, reverb=90)  # glockenspiel
    drums = s.add_part("drums", channel=9, volume=96, reverb=30)

    # intro (4 bars): eerie bells over a rising hat, the "invisible" moon
    pad_prog(s, strings, 0, ["Am", "Am", "F", "E"], vel=56)
    for b, ch in enumerate(["Am", "Am", "F", "E"]):
        arp(s, synth, b * 4, 4, CHORDS[ch][2:], unit=0.25, vel=56)
        s.note(bass, b * 4, 3.7, CHORDS[ch][0], 82)
    s.phrase(bell, 0, [("E6", 1.0), ("A6", 1.0), ("G6", 1.0), ("E6", 1.0), ("C6", 2.0), ("B5", 2.0),
                       ("A5", 1.0), ("C6", 1.0), ("F6", 2.0), ("G#5", 4.0)], vel=70)
    drums_moon(s, drums, 0, 4, intro=True)

    def section(bar, prog, melody, heavy):
        pad_prog(s, strings, bar, prog, vel=62 if heavy else 54)
        drums_moon(s, drums, bar, len(prog))
        s.phrase(lead, bar * 4, melody, vel=100 if heavy else 92, gap=0.04)
        if heavy:
            s.phrase(bell, bar * 4, melody, vel=46, gap=0.2)
        for i, ch in enumerate(prog):
            tones = CHORDS[ch]
            t = (bar + i) * 4
            # 十六分音符的低音推進
            for k in range(8):
                s.note(bass, t + k * 0.5, 0.42, tones[0] if k % 4 != 3 else tones[1], 94 if k % 2 == 0 else 80)
            arp(s, synth, t, 4, [tones[2], tones[3], tones[4], tones[3]], unit=0.25, vel=50)
            s.chord(piano, t, 0.9, tones[2:], 66)
            s.chord(piano, t + 1.5, 0.9, tones[2:], 54)
            s.chord(piano, t + 3, 0.9, tones[2:], 58)

    section(4, MOON_PROG_A, MOON_A, False)
    section(12, MOON_PROG_A, MOON_A, True)
    section(20, MOON_PROG_B, MOON_B, False)
    section(28, MOON_PROG_B, MOON_B, True)
    # tail: one bar on E, the dominant, so the loop falls back into the intro's Am
    s.chord(strings, 36 * 4, 3.8, CHORDS["E7"][1:], 66)
    s.note(bass, 36 * 4, 3.6, "E2", 92)
    s.note(lead, 36 * 4, 3.6, "G#5", 88)
    drums_moon(s, drums, 36, 1)
    return s.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "midi")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    files = {
        "usa_banner": compose_usa_banner(args.out / "usa_banner.mid", battle=False),
        "usa_banner_battle": compose_usa_banner(args.out / "usa_banner_battle.mid", battle=True),
        "invisible_moon": compose_invisible_moon(args.out / "invisible_moon.mid"),
    }
    for k, p in files.items():
        print(f"wrote {k}: {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
