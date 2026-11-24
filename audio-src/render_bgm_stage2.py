#!/usr/bin/env python3
"""Render only the stage 2 tracks with render_bgm.py's exact pipeline (FluidSynth + GeneralUser GS → loudnorm → OGG q4)."""
import render_bgm

render_bgm.TRACKS = ["usa_banner", "usa_banner_battle", "invisible_moon"]

if __name__ == "__main__":
    render_bgm.main()
