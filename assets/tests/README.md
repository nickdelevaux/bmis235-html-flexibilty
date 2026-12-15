# Test photos and videos

Put your own photos and videos here. The app shows a "Photo coming soon" placeholder for any photo that isn't there yet. A missing video is simply hidden. Only the file names below are used, and they're case-sensitive.

| Folder | File | What it should show |
|---|---|---|
| `knee-to-wall/` | `start.jpg` | Standing barefoot facing the wall, big toe 10 cm from it, two fingers of each hand on the wall |
| | `final.jpg` | Knee just touching the wall, in line with the second toe, heel flat |
| | `mistake-heel-lift.jpg` | The heel lifting off the floor as the knee reaches the wall |
| | `demo.mp4` *(optional)* | The whole test, side view so the heel is visible |
| `sit-and-reach/` | `start.jpg` | Sitting, one leg straight with the sole against a box, other knee bent |
| | `final.jpg` | Reaching along the ruler with the straight knee straight |
| | `mistake-knee-bend.jpg` | The straight knee bending during the reach |
| | `demo.mp4` *(optional)* | The whole test, side view |
| `back-scratch/` | `start.jpg` | One hand over the shoulder down the back, the other up from below |
| | `final.jpg` | Middle fingers reaching toward each other, a helper measuring |
| | `mistake-forcing.jpg` | Straining to force the hands together |
| | `demo.mp4` *(optional)* | The whole test, back view |

## Tips

- **Photos:** JPEG, landscape 4:3, about 1200 px wide and under 300 KB. They're shown at 4:3 with the whole photo visible, so there's no cropping.
- **Videos:** MP4 (H.264), under 10 seconds and under 5 MB. They play muted and looping, so no sound is needed.
- **Alt text:** each photo's alt text, the description screen readers read out, is in `data/tests/mobility_tests.json` under `media`. It describes what the photo *should* show, so update it if your photo shows something different.
- **People in photos:** this repo is public, so get consent from anyone who appears in a photo or video.
