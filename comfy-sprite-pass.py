"""Generate a local sprite layout draft from two existing project illustrations."""
import argparse
import json
from pathlib import Path
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from uuid import uuid4

from PIL import Image


def request(route, data=None, content_type="application/json"):
    with urlopen(Request("http://127.0.0.1:8188" + route, data, {
        "Content-Type": content_type
    }), timeout=20) as response:
        return response.read()


def upload(image_path):
    name = "fogline-" + uuid4().hex + ".png"
    boundary = uuid4().hex
    header = (f'--{boundary}\r\nContent-Disposition: form-data; name="image"; '
              f'filename="{name}"\r\nContent-Type: image/png\r\n\r\n').encode()
    tail = f"\r\n--{boundary}--\r\n".encode()
    return json.loads(request("/upload/image", header + image_path.read_bytes() + tail,
                              "multipart/form-data; boundary=" + boundary))["name"]


def submit(reference, weapon, seed):
    def node(kind, **inputs):
        return {"class_type": kind, "inputs": inputs}

    def link(index, output=0):
        return [str(index), output]

    graph = {
        "1": node("CheckpointLoaderSimple", ckpt_name="noobaiXL_v11.safetensors"),
        "2": node("LoadImage", image=reference),
        "3": node("ImageScale", image=link(2), upscale_method="lanczos",
                  width=512, height=768, crop="disabled"),
        "4": node("VAEEncode", pixels=link(3), vae=link(1, 2)),
        "5": node("CLIPTextEncode", clip=link(1, 1),
                  text="pixel art game sprite, full body including feet, chibi SD proportions, "
                       "top-down 3/4 view, readable silhouette, limited flat color palette, one "
                       "character centered on solid bright magenta background, no cast shadow, "
                       "match hairstyle and outfit in reference image, holding " + weapon),
        "6": node("CLIPTextEncode", clip=link(1, 1),
                  text="cropped, closeup, extra limbs, multiple characters, text, gradient, "
                       "soft painted edges, photorealistic, scenery, nudity"),
        "7": node("KSampler", model=link(1), positive=link(5), negative=link(6),
                  latent_image=link(4), seed=seed, steps=22, cfg=6.5,
                  sampler_name="euler_ancestral", scheduler="normal", denoise=0.70),
        "8": node("VAEDecode", samples=link(7), vae=link(1, 2)),
        "9": node("SaveImage", images=link(8), filename_prefix="fogline_sprite/draft"),
    }
    data = json.dumps({"prompt": graph}).encode()
    return json.loads(request("/prompt", data))["prompt_id"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("sakuya", type=Path)
    parser.add_argument("tenshi", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    jobs = {}
    for name, source, weapon, seed in (
        ("sakuya", args.sakuya, "a small silver throwing knife", 591001),
        ("tenshi", args.tenshi, "a scarlet fantasy sword", 591002),
    ):
        prepared = args.output / f"{name}-input.png"
        Image.open(source).convert("RGB").save(prepared)
        jobs[name] = submit(upload(prepared), weapon, seed)
        print(f"Queued {name}: {jobs[name]}", flush=True)
    deadline = time.monotonic() + 480
    while jobs and time.monotonic() < deadline:
        for name, job in list(jobs.items()):
            entry = json.loads(request("/history/" + job)).get(job)
            if not entry:
                continue
            images = entry.get("outputs", {}).get("9", {}).get("images", [])
            if not images:
                raise RuntimeError(f"{name}: {entry.get('status')}")
            output = args.output / f"{name}-draft.png"
            output.write_bytes(request("/view?" + urlencode(images[0])))
            print(f"Saved {output}", flush=True)
            del jobs[name]
        if jobs:
            time.sleep(3)
    if jobs:
        raise TimeoutError(f"Unfinished: {', '.join(jobs)}")


if __name__ == "__main__":
    main()
