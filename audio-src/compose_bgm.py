#!/usr/bin/env python3
"""Original MIDI arrangements of Embodiment of Scarlet Devil themes.

These are new fan arrangements written from scratch for fogline-survivor.
They are not transcriptions of official game audio, and they do not use
third-party MIDI files.

Original compositions: ZUN / Team Shanghai Alice (上海アリス幻樂団)
Arrangement: 霧夜守線 / fogline-survivor (美術, 2026)

Usage: python compose_bgm.py [--out DIR]
"""
from __future__ import annotations

import argparse
import random
from pathlib import Path

from mido import Message, MetaMessage, MidiFile, MidiTrack, bpm2tempo

PPQ = 480
RNG = random.Random(20261124)

_PITCH = {}
for _oct in range(0, 9):
    for _i, _n in enumerate(("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")):
        _PITCH[f"{_n}{_oct}"] = 12 * (_oct + 1) + _i
    for _n, _a in (("Db", "C#"), ("Eb", "D#"), ("Gb", "F#"), ("Ab", "G#"), ("Bb", "A#")):
        _PITCH[f"{_n}{_oct}"] = _PITCH[f"{_a}{_oct}"]


def P(name: str | int | None) -> int | None:
    if name is None:
        return None
    if isinstance(name, int):
        return name
    return _PITCH[name]


class Song:
    def __init__(self, title: str, bpm: float, time_sig=(4, 4)):
        self.title = title
        self.bpm = bpm
        self.time_sig = time_sig
        self.parts: dict[str, list[tuple[int, object]]] = {}
        self.meta: dict[str, dict] = {}

    def ticks(self, beats: float) -> int:
        return int(round(beats * PPQ))

    def add_part(
        self,
        name: str,
        program: int | None = None,
        channel: int = 0,
        volume: int = 100,
        pan: int = 64,
        reverb: int = 64,
        chorus: int = 24,
    ) -> str:
        ev: list[tuple[int, object]] = []
        ev.append((0, MetaMessage("track_name", name=name)))
        if program is not None and channel != 9:
            ev.append((0, Message("program_change", channel=channel, program=program)))
        ev.append((0, Message("control_change", channel=channel, control=7, value=volume)))
        ev.append((0, Message("control_change", channel=channel, control=10, value=pan)))
        ev.append((0, Message("control_change", channel=channel, control=91, value=reverb)))
        ev.append((0, Message("control_change", channel=channel, control=93, value=chorus)))
        ev.append((0, Message("control_change", channel=channel, control=11, value=110)))
        self.parts[name] = ev
        self.meta[name] = {"channel": channel, "program": program}
        return name

    def _vel(self, vel: int) -> int:
        return max(1, min(127, int(vel + RNG.randint(-5, 5))))

    def _when(self, start: float) -> int:
        jitter = RNG.randint(-6, 6) if start > 0 else 0
        return max(0, self.ticks(start) + jitter)

    def note(self, part: str, start: float, dur: float, pitch, vel: int = 80, ch: int | None = None):
        p = P(pitch)
        if p is None or dur <= 0:
            return
        channel = self.meta[part]["channel"] if ch is None else ch
        on = self._when(start)
        off = max(on + self.ticks(max(dur * 0.92, 0.05)), on + 8)
        v = self._vel(vel)
        self.parts[part].append((on, Message("note_on", channel=channel, note=p, velocity=v)))
        self.parts[part].append((off, Message("note_off", channel=channel, note=p, velocity=0)))

    def chord(self, part: str, start: float, dur: float, pitches, vel: int = 70):
        for i, pitch in enumerate(pitches):
            self.note(part, start + i * 0.01, dur, pitch, vel)

    def phrase(self, part: str, start: float, events, vel: int = 80, gap: float = 0.0):
        t = start
        for item in events:
            if isinstance(item, tuple) and len(item) == 3:
                pitch, dur, v = item
            else:
                pitch, dur = item
                v = vel
            if pitch is not None and pitch != ".":
                if isinstance(pitch, (list, tuple)):
                    self.chord(part, t, dur * (1 - gap), pitch, v)
                else:
                    self.note(part, t, dur * (1 - gap), pitch, v)
            t += dur
        return t

    def save(self, path: Path):
        mid = MidiFile(ticks_per_beat=PPQ, type=1)
        cond = MidiTrack()
        cond.append(MetaMessage("track_name", name=self.title))
        cond.append(MetaMessage("set_tempo", tempo=bpm2tempo(self.bpm)))
        cond.append(MetaMessage("time_signature", numerator=self.time_sig[0], denominator=self.time_sig[1]))
        cond.append(MetaMessage("text", text="Fan arrangement of a ZUN / Team Shanghai Alice composition"))
        cond.append(MetaMessage("copyright", text="Original © Shanghai Alice Gengakudan. Arrangement: fogline-survivor."))
        cond.append(MetaMessage("end_of_track"))
        mid.tracks.append(cond)
        for name, ev in self.parts.items():
            ev = sorted(ev, key=lambda x: (x[0], 0 if x[1].type.endswith("off") or x[1].type == "note_off" else 1))
            track = MidiTrack()
            now = 0
            for abs_t, msg in ev:
                delta = max(0, abs_t - now)
                track.append(msg.copy(time=delta))
                now = abs_t
            track.append(MetaMessage("end_of_track", time=0))
            mid.tracks.append(track)
        path.parent.mkdir(parents=True, exist_ok=True)
        mid.save(path)
        return path


# --- pattern helpers -------------------------------------------------------

def ostinato_8ths(song: Song, part: str, start_bar: int, n_bars: int, notes, vel=62):
    """notes is a 4-beat (or list per bar) pattern of pitches for each eighth."""
    for b in range(n_bars):
        pat = notes[b % len(notes)] if notes and isinstance(notes[0], (list, tuple)) and not isinstance(notes[0], str) else notes
        t = (start_bar + b) * 4
        step = 4 / len(pat)
        for i, p in enumerate(pat):
            if p is not None:
                song.note(part, t + i * step, step * 0.9, p, vel)


def walking_bass(song: Song, part: str, start_bar: int, roots, vel=88):
    """roots: list of (pitch, beats) or one pitch per bar (4 beats)."""
    t = start_bar * 4
    for item in roots:
        if isinstance(item, tuple):
            pitch, dur = item
        else:
            pitch, dur = item, 4
        # split into two half notes with a slight approach
        if dur >= 4:
            song.note(part, t, 1.7, pitch, vel)
            song.note(part, t + 2, 0.9, pitch, vel - 8)
            # fifth or octave jump
            fifth = P(pitch) + 7 if isinstance(P(pitch), int) else None
            if fifth and fifth <= 48:
                song.note(part, t + 3, 0.85, fifth, vel - 12)
            else:
                song.note(part, t + 3, 0.85, pitch, vel - 10)
        else:
            song.note(part, t, dur * 0.9, pitch, vel)
        t += dur


def arp(song: Song, part: str, start: float, dur: float, pitches, unit=0.25, vel=64):
    n = max(1, int(round(dur / unit)))
    for i in range(n):
        song.note(part, start + i * unit, unit * 0.85, pitches[i % len(pitches)], vel - (i % 4) * 2)


def drums_tea(song: Song, part: str, start_bar: int, n_bars: int, battle=False):
    kick, stick, chh, ohh, wb_h, wb_l, tom, crash, ride, tamb = 36, 37, 42, 46, 76, 77, 45, 49, 51, 54
    for b in range(n_bars):
        t = (start_bar + b) * 4
        kvel = 86 if battle else 64
        song.note(part, t, 0.4, kick, kvel)
        if battle:
            song.note(part, t + 2, 0.35, kick, kvel - 8)
            song.note(part, t + 1, 0.25, 38, 70)  # snare
            song.note(part, t + 3, 0.25, 38, 74)
        else:
            if b % 2 == 1:
                song.note(part, t + 2, 0.3, stick, 68)
        # woodblock pulse (tea-house click)
        for i, beat in enumerate((0, 1, 2, 3)):
            song.note(part, t + beat, 0.15, wb_h if i % 2 == 0 else wb_l, 70 if i == 0 else 54)
        # hats / ride
        for i in range(8):
            if battle:
                song.note(part, t + i * 0.5, 0.2, chh, 48 + (8 if i % 2 == 0 else 0))
            else:
                if i % 2 == 0:
                    song.note(part, t + i * 0.5, 0.25, ride if b % 4 != 3 else chh, 42)
        if b % 8 == 0:
            song.note(part, t, 1.0, crash if battle else tamb, 78 if battle else 60)
        if battle and b % 8 == 7:
            song.note(part, t + 2, 0.3, tom, 72)
            song.note(part, t + 2.5, 0.3, tom, 76)
            song.note(part, t + 3, 0.3, 43, 80)
            song.note(part, t + 3.5, 0.3, 41, 84)


def drums_clock(song: Song, part: str, start_bar: int, n_bars: int):
    kick, stick, chh, click, crash, ride = 36, 37, 42, 76, 49, 51
    for b in range(n_bars):
        t = (start_bar + b) * 4
        # relentless pocket-watch tick
        for i in range(16):
            song.note(part, t + i * 0.25, 0.1, stick if i % 4 == 0 else chh, 72 if i % 4 == 0 else 36 + (i % 2) * 8)
        song.note(part, t, 0.3, kick, 78)
        song.note(part, t + 2, 0.3, kick, 70)
        song.note(part, t + 1, 0.15, click, 66)
        song.note(part, t + 3, 0.15, click, 62)
        if b % 8 == 0:
            song.note(part, t, 1.2, crash, 74)
        if b % 4 == 3:
            song.note(part, t + 3.5, 0.2, ride, 58)


def drums_septette(song: Song, part: str, start_bar: int, n_bars: int, intro=False):
    kick, snare, chh, timph, timpl, crash, ride = 36, 38, 42, 41, 43, 49, 51
    for b in range(n_bars):
        t = (start_bar + b) * 4
        if intro and b < 4:
            song.note(part, t, 1.5, crash if b % 2 == 0 else timph, 90 if b == 0 else 80)
            song.note(part, t, 2.0, kick, 96)
            song.note(part, t + 2, 0.8, timpl, 70)
            continue
        song.note(part, t, 0.4, kick, 92)
        song.note(part, t + 2, 0.4, kick, 84)
        song.note(part, t + 1, 0.3, snare, 78)
        song.note(part, t + 3, 0.3, snare, 82)
        for i in range(8):
            song.note(part, t + i * 0.5, 0.2, ride if b % 4 < 3 else chh, 46)
        if b % 8 == 0:
            song.note(part, t, 1.5, crash, 88)
            song.note(part, t, 1.0, timph, 80)
        if b % 8 == 7:
            song.note(part, t + 2, 0.4, timpl, 84)
            song.note(part, t + 2.66, 0.4, timph, 88)
            song.note(part, t + 3.33, 0.5, timpl, 92)


# --- musical material ------------------------------------------------------

TEA_A = [
    ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 1.0),
    ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("A4", 1.0),
    ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("D6", 0.5), ("C6", 0.5), ("A5", 1.0),
    ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("C5", 0.5), ("A4", 0.5), ("G4", 0.5), ("A4", 0.5),
    ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.75), ("D5", 0.25),
    ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 1.0),
    ("A5", 0.5), ("C6", 0.5), ("D6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 0.5), ("A5", 1.0),
    ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("A4", 0.5), ("G4", 0.5), ("A4", 1.0),
]

TEA_A_VAR = [
    ("E5", 0.5), ("G5", 0.25), ("A5", 0.25), ("C6", 0.5), ("D6", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 1.0),
    ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("E5", 0.5), ("D5", 1.0),
    ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 1.0),
    ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 1.0),
    ("C6", 0.5), ("D6", 0.5), ("E6", 0.5), ("G6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 1.0),
    ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 0.5), ("D5", 0.5), ("E5", 1.0),
    ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 1.0),
    ("C5", 0.5), ("A4", 0.5), ("G4", 0.5), ("A4", 0.5), ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("A4", 0.5),
]

TEA_B = [
    ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("D6", 0.5), ("E6", 1.0), ("D6", 1.0),
    ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("G5", 1.0), ("A5", 1.0),
    ("C6", 0.5), ("D6", 0.5), ("E6", 0.5), ("G6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 1.0),
    ("A5", 0.5), ("G5", 0.5), ("E5", 1.0), ("D5", 0.5), ("E5", 0.5), ("G5", 1.0),
    ("A5", 0.5), ("C6", 0.5), ("D6", 0.5), ("E6", 0.5), ("G6", 1.0), ("E6", 1.0),
    ("D6", 0.5), ("C6", 0.5), ("A5", 1.0), ("G5", 0.5), ("A5", 0.5), ("C6", 1.0),
    ("D6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 1.0),
    ("D5", 0.5), ("C5", 0.5), ("A4", 1.0), ("G4", 0.5), ("A4", 0.5), ("C5", 0.5), ("E5", 0.5),
]

TEA_FLUTE_ECHO = [
    (".", 1.0), ("E5", 0.5), ("G5", 0.5), ("A5", 1.0), ("G5", 1.0),
    (".", 1.0), ("D5", 0.5), ("C5", 0.5), ("A4", 2.0),
    (".", 1.0), ("A5", 0.5), ("C6", 0.5), ("D6", 1.0), ("C6", 1.0),
    ("A5", 1.0), ("G5", 1.0), ("E5", 1.0), ("A4", 1.0),
]

# Harmony loops (one chord name per bar). Am area with pentatonic color.
TEA_PROG_A = ["Am", "Am", "G", "G", "F", "C", "Em", "Am"]
TEA_PROG_B = ["C", "G", "Am", "Em", "F", "C", "G", "Am"]

CHORDS = {
    "Am": ["A2", "E3", "A3", "C4", "E4"],
    "Em": ["E2", "B2", "E3", "G3", "B3"],
    "F":  ["F2", "C3", "F3", "A3", "C4"],
    "C":  ["C2", "G2", "C3", "E3", "G3"],
    "G":  ["G2", "D3", "G3", "B3", "D4"],
    "Dm": ["D2", "A2", "D3", "F3", "A3"],
    "Bb": ["Bb1", "F2", "Bb2", "D3", "F3"],
    "A":  ["A1", "E2", "A2", "C#3", "E3"],
    "Gm": ["G1", "D2", "G2", "Bb2", "D3"],
    "C#dim": ["C#2", "G2", "C#3", "E3"],
    "Cm": ["C2", "G2", "C3", "Eb3", "G3"],
    "Ab": ["Ab1", "Eb2", "Ab2", "C3", "Eb3"],
    "BbM": ["Bb1", "F2", "Bb2", "D3", "F3"],
    "Eb": ["Eb2", "Bb2", "Eb3", "G3", "Bb3"],
    "Fm": ["F2", "C3", "F3", "Ab3", "C4"],
    "G7": ["G1", "D2", "G2", "B2", "F3"],
    "Gm7": ["G1", "D2", "F2", "Bb2", "D3"],
}


def pad_prog(song, part, start_bar, prog, vel=54, hold=4):
    for i, name in enumerate(prog):
        tones = CHORDS[name][1:]  # skip very low root (bass handles it)
        song.chord(part, (start_bar + i) * 4, hold - 0.08, tones, vel)


def roots_of(prog):
    return [CHORDS[name][0] for name in prog]


def compose_chinese_tea(path: Path, battle: bool = False) -> Path:
    bpm = 134 if battle else 124
    title = "Shanghai Teahouse ~ Chinese Tea (battle arrange)" if battle else "Shanghai Teahouse ~ Chinese Tea (dawn arrange)"
    s = Song(title, bpm)
    lead = s.add_part("lead", program=110, channel=0, volume=108 if battle else 100, pan=68, reverb=70, chorus=20)  # fiddle
    flute = s.add_part("flute", program=75, channel=1, volume=82, pan=40, reverb=80, chorus=16)  # pan flute
    koto = s.add_part("koto", program=107, channel=2, volume=78 if battle else 70, pan=80, reverb=50, chorus=10)
    pizz = s.add_part("pizz", program=45, channel=3, volume=72, pan=48, reverb=55)
    pad = s.add_part("pad", program=48, channel=4, volume=62 if battle else 70, pan=64, reverb=90, chorus=40)
    bass = s.add_part("bass", program=32, channel=5, volume=110, pan=64, reverb=30)
    guitar = s.add_part("guitar", program=24, channel=6, volume=68, pan=86, reverb=40)
    harp = s.add_part("harp", program=46, channel=7, volume=60, pan=30, reverb=70)
    drums = s.add_part("drums", program=0, channel=9, volume=100 if battle else 86, reverb=36)

    # Form: intro 8 | A 8 | Avar 8 | B 8 | A 8   = 40 bars
    # At 124 BPM: 40*4*60/124 = 77.4s; battle 134: 71.6s. Tight loopable length.

    # Intro: ostinato settles in, flute fragments
    intro_prog = ["Am", "Am", "G", "G", "F", "C", "Em", "Am"]
    pad_prog(s, pad, 0, intro_prog, vel=42)
    walking_bass(s, bass, 0, roots_of(intro_prog), vel=80)
    drums_tea(s, drums, 0, 8, battle=battle)
    # plucked pulse
    for b in range(8):
        t = b * 4
        root = CHORDS[intro_prog[b]]
        ostinato_8ths(s, pizz, b, 1, [root[2], None, root[3], None, root[2], None, root[4], None], vel=58)
        s.note(koto, t + 1.5, 0.6, root[3], 62)
        s.note(koto, t + 3.5, 0.4, root[2], 54)
        if b >= 2:
            arp(s, harp, t, 4, root[2:], unit=0.5, vel=48)
    s.phrase(flute, 4, TEA_FLUTE_ECHO, vel=72)

    # A
    pad_prog(s, pad, 8, TEA_PROG_A * 1, vel=58)
    walking_bass(s, bass, 8, roots_of(TEA_PROG_A), vel=90)
    drums_tea(s, drums, 8, 8, battle=battle)
    s.phrase(lead, 8 * 4, TEA_A, vel=96 if battle else 90, gap=0.04)
    s.phrase(flute, 8 * 4 + 1, TEA_FLUTE_ECHO, vel=66)
    for b, ch in enumerate(TEA_PROG_A):
        root = CHORDS[ch]
        ostinato_8ths(s, guitar, 8 + b, 1, [root[1], root[3], root[2], root[3]], vel=50)
        ostinato_8ths(s, pizz, 8 + b, 1, [root[2], None, root[3], None, root[2], None, root[4], None], vel=60)

    # A variation, fuller
    pad_prog(s, pad, 16, TEA_PROG_A, vel=64)
    walking_bass(s, bass, 16, roots_of(TEA_PROG_A), vel=94)
    drums_tea(s, drums, 16, 8, battle=True if battle else False)
    s.phrase(lead, 16 * 4, TEA_A_VAR, vel=100 if battle else 94, gap=0.03)
    # harmony a third below on fiddle is busy; use flute an octave
    s.phrase(flute, 16 * 4, TEA_A_VAR, vel=58, gap=0.05)
    for b, ch in enumerate(TEA_PROG_A):
        root = CHORDS[ch]
        ostinato_8ths(s, koto, 16 + b, 1, [None, root[3], None, root[4], None, root[3], None, root[2]], vel=66)
        arp(s, harp, (16 + b) * 4, 4, root[1:], unit=0.5, vel=52)

    # B
    pad_prog(s, pad, 24, TEA_PROG_B, vel=66)
    walking_bass(s, bass, 24, roots_of(TEA_PROG_B), vel=92)
    drums_tea(s, drums, 24, 8, battle=battle)
    s.phrase(lead, 24 * 4, TEA_B, vel=98 if battle else 92)
    s.phrase(flute, 24 * 4 + 2, TEA_B[8:], vel=70)
    for b, ch in enumerate(TEA_PROG_B):
        root = CHORDS[ch]
        arp(s, harp, (24 + b) * 4, 4, root[1:] + root[2:3], unit=0.25, vel=50)
        ostinato_8ths(s, guitar, 24 + b, 1, [root[1], None, root[3], None], vel=54)

    # Return A, last bar sets up loop back to intro Am
    pad_prog(s, pad, 32, TEA_PROG_A, vel=60)
    walking_bass(s, bass, 32, roots_of(TEA_PROG_A), vel=90)
    drums_tea(s, drums, 32, 8, battle=battle)
    s.phrase(lead, 32 * 4, TEA_A, vel=94 if battle else 88)
    s.phrase(flute, 32 * 4, TEA_FLUTE_ECHO, vel=64)
    for b, ch in enumerate(TEA_PROG_A):
        root = CHORDS[ch]
        ostinato_8ths(s, pizz, 32 + b, 1, [root[2], None, root[3], None, root[2], None, root[4], None], vel=58)
        s.note(koto, (32 + b) * 4 + 1.5, 0.55, root[3], 60)

    # Last two beats: land on A so looping into intro is smooth
    # (already ends on Am)

    return s.save(path)


WATCH_A = [
    ("D5", 0.75), ("F5", 0.25), ("A5", 1.0), ("D6", 0.5), ("C6", 0.5), ("Bb5", 0.5), ("A5", 0.5),
    ("G5", 0.75), ("A5", 0.25), ("Bb5", 1.0), ("A5", 0.5), ("F5", 0.5), ("E5", 1.0),
    ("D5", 0.5), ("F5", 0.5), ("A5", 0.5), ("D6", 0.5), ("E6", 0.5), ("F6", 0.5), ("E6", 1.0),
    ("D6", 0.5), ("C6", 0.5), ("Bb5", 0.5), ("A5", 0.5), ("G5", 0.5), ("F5", 0.5), ("E5", 0.5), ("Cs5", 0.5),
    ("D5", 0.75), ("F5", 0.25), ("A5", 1.0), ("A5", 0.5), ("Bb5", 0.5), ("C6", 0.5), ("D6", 0.5),
    ("C6", 0.75), ("A5", 0.25), ("Bb5", 1.0), ("A5", 0.5), ("F5", 0.5), ("G5", 1.0),
    ("A5", 0.5), ("C6", 0.5), ("D6", 0.5), ("F6", 0.5), ("E6", 0.5), ("D6", 0.5), ("Cs6", 1.0),
    ("D6", 1.0), ("A5", 1.0), ("F5", 1.0), ("E5", 0.5), ("D5", 0.5),
]

# fix Cs -> C#
WATCH_A = [(p.replace("Cs", "C#") if isinstance(p, str) else p, d) for p, d in WATCH_A]

WATCH_B = [
    ("F5", 0.5), ("G5", 0.5), ("A5", 1.0), ("C6", 1.0), ("A5", 1.0),
    ("Bb5", 0.5), ("A5", 0.5), ("G5", 1.0), ("F5", 0.5), ("E5", 0.5), ("D5", 1.0),
    ("E5", 0.5), ("F5", 0.5), ("G5", 0.5), ("A5", 0.5), ("Bb5", 1.0), ("C6", 1.0),
    ("A5", 2.0), ("G5", 0.5), ("F5", 0.5), ("E5", 1.0),
    ("D6", 0.5), ("C6", 0.5), ("Bb5", 0.5), ("A5", 0.5), ("G5", 1.0), ("F5", 1.0),
    ("E5", 0.5), ("F5", 0.5), ("G5", 1.0), ("A5", 1.0), ("C#6", 1.0),
    ("D6", 0.5), ("F6", 0.5), ("E6", 0.5), ("D6", 0.5), ("C#6", 1.0), ("A5", 1.0),
    ("D6", 2.0), ("A5", 1.0), ("D5", 1.0),
]

WATCH_PROG_A = ["Dm", "Bb", "A", "Dm", "Gm", "Dm", "A", "Dm"]
WATCH_PROG_B = ["Bb", "C", "F", "A", "Gm", "Dm", "A", "Dm"]


def compose_pocket_watch(path: Path) -> Path:
    s = Song("The Maid and the Pocket Watch of Blood (clockwork arrange)", 132)
    lead = s.add_part("lead", program=40, channel=0, volume=102, pan=70, reverb=72, chorus=18)  # violin
    piano = s.add_part("piano", program=0, channel=1, volume=86, pan=50, reverb=50, chorus=8)
    harpsi = s.add_part("harpsi", program=6, channel=2, volume=78, pan=86, reverb=36, chorus=12)
    pad = s.add_part("pad", program=49, channel=3, volume=72, pan=64, reverb=96, chorus=36)
    bass = s.add_part("bass", program=32, channel=4, volume=108, pan=64, reverb=24)
    chime = s.add_part("chime", program=14, channel=5, volume=64, pan=32, reverb=90, chorus=10)  # tubular bells
    box = s.add_part("box", program=10, channel=6, volume=60, pan=90, reverb=80)  # music box
    drums = s.add_part("drums", program=0, channel=9, volume=92, reverb=28)

    # intro 8 (ticks only, then melody peeks) + A 8 + B 8 + A 8 + tail 8 = 40 bars
    # 40*4*60/132 = 72.7s

    intro = ["Dm", "Dm", "Bb", "A", "Dm", "Gm", "A", "Dm"]
    pad_prog(s, pad, 0, intro, vel=40)
    drums_clock(s, drums, 0, 8)
    walking_bass(s, bass, 4, roots_of(intro[4:]), vel=80)  # bass enters bar 5
    for b, ch in enumerate(intro):
        tones = CHORDS[ch]
        arp(s, harpsi, b * 4, 4, [tones[1], tones[2], tones[3], tones[2]], unit=0.25, vel=48 if b < 4 else 58)
        if b >= 2:
            s.note(chime, b * 4, 2.0, tones[3], 50)
    s.phrase(box, 4 * 4, WATCH_A[:8], vel=58)

    def section(start_bar, prog, melody, vary=False):
        pad_prog(s, pad, start_bar, prog, vel=58)
        walking_bass(s, bass, start_bar, roots_of(prog), vel=92)
        drums_clock(s, drums, start_bar, len(prog))
        s.phrase(lead, start_bar * 4, melody, vel=94, gap=0.03)
        if vary:
            s.phrase(piano, start_bar * 4, melody, vel=60, gap=0.06)
        for b, ch in enumerate(prog):
            tones = CHORDS[ch]
            arp(s, harpsi, (start_bar + b) * 4, 4, [tones[1], tones[2], tones[3], tones[4] if len(tones) > 4 else tones[3]], unit=0.25, vel=62)
            # piano punctuation on downbeats
            s.chord(piano, (start_bar + b) * 4, 1.6, tones[1:4], 54)
        s.note(chime, start_bar * 4, 2.4, CHORDS[prog[0]][3], 62)

    section(8, WATCH_PROG_A, WATCH_A, vary=False)
    section(16, WATCH_PROG_B, WATCH_B, vary=True)
    section(24, WATCH_PROG_A, WATCH_A, vary=True)
    # closing 8 bars: music-box restatement, lands on Dm
    pad_prog(s, pad, 32, WATCH_PROG_A, vel=50)
    walking_bass(s, bass, 32, roots_of(WATCH_PROG_A), vel=86)
    drums_clock(s, drums, 32, 8)
    s.phrase(box, 32 * 4, WATCH_A, vel=70)
    s.phrase(lead, 32 * 4 + 16, WATCH_A[len(WATCH_A)//2:], vel=80)
    for b, ch in enumerate(WATCH_PROG_A):
        tones = CHORDS[ch]
        arp(s, harpsi, (32 + b) * 4, 4, [tones[1], tones[2], tones[3], tones[2]], unit=0.25, vel=54)
    # final Dm so loop to intro ticking is clean
    s.chord(piano, 39 * 4, 3.8, CHORDS["Dm"][1:4], 60)
    s.note(chime, 39 * 4, 3.5, "A5", 70)

    return s.save(path)


SEPT_A = [
    ("G4", 0.5), ("C5", 0.5), ("Eb5", 1.0), ("G5", 1.0), ("F5", 1.0),
    ("Eb5", 0.5), ("D5", 0.5), ("C5", 1.0), ("D5", 0.5), ("Eb5", 0.5), ("D5", 1.0),
    ("C5", 0.5), ("G4", 0.5), ("Ab4", 1.0), ("Bb4", 1.0), ("G4", 1.0),
    ("F4", 0.5), ("Eb4", 0.5), ("D4", 1.0), ("C4", 2.0),
    ("G4", 0.5), ("C5", 0.5), ("Eb5", 0.5), ("G5", 0.5), ("Ab5", 1.0), ("G5", 1.0),
    ("F5", 0.5), ("Eb5", 0.5), ("D5", 1.0), ("Eb5", 0.5), ("F5", 0.5), ("G5", 1.0),
    ("C6", 1.0), ("G5", 1.0), ("Eb5", 1.0), ("D5", 1.0),
    ("C5", 2.0), ("G4", 1.0), ("C4", 1.0),
]

SEPT_B = [
    ("Eb5", 0.5), ("F5", 0.5), ("G5", 1.0), ("Bb5", 1.0), ("G5", 1.0),
    ("Ab5", 0.5), ("G5", 0.5), ("F5", 1.0), ("Eb5", 1.0), ("D5", 1.0),
    ("Eb5", 0.5), ("G5", 0.5), ("Bb5", 0.5), ("C6", 0.5), ("D6", 1.0), ("Eb6", 1.0),
    ("D6", 1.0), ("Bb5", 1.0), ("C6", 1.0), ("G5", 1.0),
    ("Ab5", 0.5), ("Bb5", 0.5), ("C6", 1.0), ("Eb6", 1.0), ("D6", 1.0),
    ("C6", 0.5), ("Bb5", 0.5), ("Ab5", 1.0), ("G5", 1.0), ("F5", 1.0),
    ("G5", 0.5), ("Ab5", 0.5), ("G5", 0.5), ("F5", 0.5), ("Eb5", 1.0), ("D5", 1.0),
    ("C5", 2.0), ("G4", 1.0), ("C5", 1.0),
]

SEPT_PROG_A = ["Cm", "Cm", "Ab", "Eb", "Fm", "Cm", "G7", "Cm"]
SEPT_PROG_B = ["Eb", "BbM", "Ab", "Eb", "Fm", "Cm", "G7", "Cm"]


def compose_septette(path: Path) -> Path:
    s = Song("Septette for a Dead Princess (scarlet arrange)", 128)
    lead = s.add_part("lead", program=40, channel=0, volume=108, pan=68, reverb=78, chorus=20)  # violin
    strings = s.add_part("strings", program=48, channel=1, volume=90, pan=60, reverb=92, chorus=36)
    organ = s.add_part("organ", program=19, channel=2, volume=78, pan=64, reverb=80, chorus=8)
    brass = s.add_part("brass", program=61, channel=3, volume=86, pan=54, reverb=60, chorus=12)
    choir = s.add_part("choir", program=52, channel=4, volume=70, pan=74, reverb=100, chorus=30)
    bass = s.add_part("bass", program=32, channel=5, volume=110, pan=64, reverb=28)
    piano = s.add_part("piano", program=0, channel=6, volume=80, pan=40, reverb=46)
    horns = s.add_part("horns", program=60, channel=7, volume=76, pan=80, reverb=70)
    drums = s.add_part("drums", program=0, channel=9, volume=96, reverb=40)

    # intro 8 + A 8 + B 8 + A 8 + rise 8 = 40 bars
    # 40*4*60/128 = 75.0s  perfect

    intro = ["Cm", "Cm", "G7", "G7", "Cm", "Ab", "G7", "Cm"]
    drums_septette(s, drums, 0, 8, intro=True)
    pad_prog(s, strings, 0, intro, vel=70, hold=4)
    pad_prog(s, organ, 0, intro, vel=62, hold=4)
    pad_prog(s, choir, 4, intro[4:], vel=50, hold=4)
    # dramatic piano octaves / organ pedal
    for b, ch in enumerate(intro):
        root = CHORDS[ch][0]
        s.note(bass, b * 4, 3.6, root, 100)
        s.note(organ, b * 4, 3.7, root, 80)
        if b < 4:
            s.chord(piano, b * 4, 1.8, [CHORDS[ch][0], CHORDS[ch][2], CHORDS[ch][3]], 92 if b == 0 else 78)
            s.chord(brass, b * 4, 1.5, CHORDS[ch][2:5] if len(CHORDS[ch]) >= 5 else CHORDS[ch][1:], 70)
    # rising run bars 5-8
    rise = ["C3", "Eb3", "G3", "C4", "Eb4", "G4", "C5", "Eb5", "G5", "C6"]
    for i, n in enumerate(rise):
        s.note(piano, 4 * 4 + i * 0.4, 0.45, n, 70 + i * 3)
        s.note(lead, 4 * 4 + i * 0.4, 0.4, n, 60 + i * 3)

    def section(start_bar, prog, melody, heavy=False):
        pad_prog(s, strings, start_bar, prog, vel=74)
        pad_prog(s, choir, start_bar, prog, vel=46 if not heavy else 58)
        walking_bass(s, bass, start_bar, roots_of(prog), vel=96)
        drums_septette(s, drums, start_bar, len(prog), intro=False)
        s.phrase(lead, start_bar * 4, melody, vel=102, gap=0.02)
        # organ pedal
        for b, ch in enumerate(prog):
            tones = CHORDS[ch]
            s.note(organ, (start_bar + b) * 4, 3.7, tones[0], 72)
            s.chord(organ, (start_bar + b) * 4, 3.5, tones[1:3], 50)
            if b % 2 == 0 and heavy:
                s.chord(brass, (start_bar + b) * 4, 1.6, tones[2:], 76)
            if b in (0, 4):
                s.chord(horns, (start_bar + b) * 4, 2.2, tones[2:5] if len(tones) > 4 else tones[1:], 70)
            s.chord(piano, (start_bar + b) * 4, 1.2, tones[1:4], 58)

    section(8, SEPT_PROG_A, SEPT_A, heavy=False)
    section(16, SEPT_PROG_B, SEPT_B, heavy=True)
    section(24, SEPT_PROG_A, SEPT_A, heavy=True)

    # closing rise that resolves to Cm, loops into intro hit
    pad_prog(s, strings, 32, SEPT_PROG_A, vel=68)
    walking_bass(s, bass, 32, roots_of(SEPT_PROG_A), vel=92)
    drums_septette(s, drums, 32, 8, intro=False)
    s.phrase(lead, 32 * 4, SEPT_A, vel=96)
    pad_prog(s, choir, 32, SEPT_PROG_A, vel=60)
    for b, ch in enumerate(SEPT_PROG_A):
        tones = CHORDS[ch]
        s.note(organ, (32 + b) * 4, 3.7, tones[0], 70)
        s.chord(brass, (32 + b) * 4, 1.4, tones[2:], 64 if b % 2 == 0 else 50)
    # last bar: big Cm, ready to loop to intro's opening hit
    s.chord(piano, 39 * 4, 3.9, ["C2", "G2", "C3", "Eb3", "G3", "C4"], 92)
    s.chord(brass, 39 * 4, 3.5, ["C3", "Eb3", "G3", "C4"], 80)
    s.note(lead, 39 * 4, 3.6, "C5", 90)

    return s.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "midi")
    args = ap.parse_args()
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    files = {
        "chinese_tea": compose_chinese_tea(out / "chinese_tea.mid", battle=False),
        "chinese_tea_battle": compose_chinese_tea(out / "chinese_tea_battle.mid", battle=True),
        "pocket_watch": compose_pocket_watch(out / "pocket_watch.mid"),
        "septette": compose_septette(out / "septette.mid"),
    }
    for k, p in files.items():
        print(f"wrote {k}: {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
