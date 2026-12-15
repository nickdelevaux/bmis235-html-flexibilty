# Test diagrams and videos

Each test has three simple SVG diagrams in a shared style. They are drawn by `scripts/draw-test-diagrams.mjs`.

| Folder | File | What it shows |
|---|---|---|
| `knee-to-wall/` (side view) | `start.svg` | Barefoot, big toe 10 cm from the wall, fingers on the wall, tape with 0 at the wall |
| | `final.svg` | Knee just touching the wall over the 2nd toe, heel down; score = toe to wall |
| | `mistake-heel-lift.svg` | Heel lifting off the floor, in red with an X |
| `sit-and-reach/` (side view) | `start.svg` | One leg straight with the sole against the box, other knee bent, ruler with 0 at the foot |
| | `final.svg` | Hands stacked, slow reach, straight knee straight; + past the foot, − short of it |
| | `mistake-knee-bend.svg` | The straight knee bending, in red with an X |
| `back-scratch/` (view from behind) | `start.svg` | One hand over the shoulder, the other up from below |
| | `final.svg` | Middle fingers reaching toward each other, helper measuring with a ruler |
| | `mistake-forcing.svg` | Forcing the hands together, in red with an X |

**Style:** dark limbs, light torso with an outline, far-side limbs in grey, yellow tape or ruler. Key points are labelled in green, notes in grey, and mistakes in red with an X. Final positions have a green tick badge; mistakes have a red X badge.

## Changing a diagram

Edit `scripts/draw-test-diagrams.mjs`, then run `npm run draw:diagrams`. This overwrites the 9 `.svg` files. If what a diagram shows changes, update its alt text in `data/tests/mobility_tests.json` under `media`.

## Adding a demo video (optional)

Put a `demo.mp4` in the test's folder. Until one exists, the video slot stays hidden.

- **Format:** MP4 (H.264), under 10 seconds and under 5 MB.
- **Sound:** none needed. It plays muted and looping, with controls.
- **Consent:** this repo is public, so get consent from anyone who appears in it.

## Using photos instead

Add the photo, for example `knee-to-wall/start.jpg`, then change that slot's `file` and `alt` in `mobility_tests.json`. Photos are shown at 4:3, with the whole image visible.
