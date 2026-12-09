#!/usr/bin/env python3
"""Generate base artwork with movable elements erased, per animation blueprint.

The flagship frames are single flattened transparent WebP files. To animate
wings/crown/gems/gift-box independently (Universal Intelligent Animation
Engine, docs/widgets/ANIMATION-ENGINE.md), the runtime renders each element
as a masked duplicate of the original artwork clipped to the blueprint
polygon. If the base still contained the element, moving the duplicate would
leave a ghost copy behind. So this script erases each blueprint element
polygon from the base alpha (feathered edge); at rest, base + element layers
reconstruct the original artwork exactly.

Usage: python3 scripts/make-animation-layers.py   (requires Pillow)
"""
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
JOBS = [
    ("src/widget-library/flagship/blueprints/dz01-ice-dragon/animation-blueprint.json",
     "src/assets/dz01-ice-dragon-frame.webp",
     "src/assets/dz01-ice-dragon-base.webp"),
    ("src/widget-library/flagship/blueprints/dz02-royal-gold/animation-blueprint.json",
     "src/assets/dz02-royal-gold-gift-frame.webp",
     "src/assets/dz02-royal-gold-base.webp"),
    ("src/widget-library/flagship/blueprints/dz03-fantasy-castle/animation-blueprint.json",
     "src/assets/dz03-fantasy-castle-frame.webp",
     "src/assets/dz03-fantasy-castle-base.webp"),
    ("src/widget-library/flagship/blueprints/dz04-royal-throne/animation-blueprint.json",
     "src/assets/dz04-royal-throne-frame.webp",
     "src/assets/dz04-royal-throne-base.webp"),
    ("src/widget-library/flagship/blueprints/dz05-diamond-podium/animation-blueprint.json",
     "src/assets/dz05-diamond-podium-frame.webp",
     "src/assets/dz05-diamond-podium-base.webp"),
    ("src/widget-library/flagship/blueprints/dz06-ranking-bars/animation-blueprint.json",
     "src/assets/dz06-ranking-bar-frame.webp",
     "src/assets/dz06-ranking-bar-base.webp"),
    ("src/widget-library/flagship/blueprints/dz07-gift-goal/animation-blueprint.json",
     "src/assets/dz07-gift-goal-frame.webp",
     "src/assets/dz07-gift-goal-base.webp"),
    ("src/widget-library/flagship/blueprints/dz08-heart-me/animation-blueprint.json",
     "src/assets/dz08-heart-me-frame.webp",
     "src/assets/dz08-heart-me-base.webp"),
    ("src/widget-library/flagship/blueprints/dz09-followers-counter/animation-blueprint.json",
     "src/assets/dz09-followers-counter-frame.webp",
     "src/assets/dz09-followers-counter-base.webp"),
    ("src/widget-library/flagship/blueprints/dz10-social-card/animation-blueprint.json",
     "src/assets/dz10-social-card-frame.webp",
     "src/assets/dz10-social-card-base.webp"),
    ("src/widget-library/flagship/blueprints/dz11-live-timer/animation-blueprint.json",
     "src/assets/dz11-live-timer-frame.webp",
     "src/assets/dz11-live-timer-base.webp"),
    ("src/widget-library/flagship/blueprints/dz12-comment-highlight/animation-blueprint.json",
     "src/assets/dz12-comment-highlight-frame.webp",
     "src/assets/dz12-comment-highlight-base.webp"),
    ("src/widget-library/flagship/blueprints/dz13-gaming-hud/animation-blueprint.json",
     "src/assets/dz13-gaming-hud-frame.webp",
     "src/assets/dz13-gaming-hud-base.webp"),
    ("src/widget-library/flagship/blueprints/dz14-phoenix-join/animation-blueprint.json",
     "src/assets/dz14-phoenix-join-frame.webp",
     "src/assets/dz14-phoenix-join-base.webp"),
    ("src/widget-library/flagship/blueprints/dz15-royal-gold-member/animation-blueprint.json",
     "src/assets/dz15-royal-gold-member-frame.webp",
     "src/assets/dz15-royal-gold-member-base.webp"),
    ("src/widget-library/flagship/blueprints/dz16-pink-love-follower/animation-blueprint.json",
     "src/assets/dz16-pink-love-follower-frame.webp",
     "src/assets/dz16-pink-love-follower-base.webp"),
    ("src/widget-library/flagship/blueprints/dz17-like-alert/animation-blueprint.json",
     "src/assets/dz17-like-alert-frame.webp",
     "src/assets/dz17-like-alert-base.webp"),
]

for blueprint_rel, src_rel, out_rel in JOBS:
    blueprint = json.loads((ROOT / blueprint_rel).read_text())
    img = Image.open(ROOT / src_rel).convert("RGBA")
    w, h = img.size
    erase = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(erase)
    for element in blueprint["movableElements"]:
        pts = [(x * w / 100, y * h / 100) for x, y in element["polygonPct"]]
        draw.polygon(pts, fill=255)
    # Feather the cut edge so element layers blend back seamlessly at rest.
    erase = erase.filter(ImageFilter.GaussianBlur(2))
    alpha = img.split()[3]
    keep = Image.eval(erase, lambda v: 255 - v)
    img.putalpha(ImageChops.multiply(alpha, keep))
    img.save(ROOT / out_rel, "WEBP", quality=92)
    print(f"{out_rel}: erased {len(blueprint['movableElements'])} elements from {src_rel}")
