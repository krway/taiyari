# Reel rendering prototype

Linux dependencies: Python 3, Pillow, FFmpeg with libx264, DejaVu Sans fonts (fonts-dejavu-core). Install dependencies in a virtual environment. Run from repository root:

```sh
python scripts/social/render_reel.py scripts/social/sample.json /tmp/taiyari-reel.mp4
ffprobe -v error -show_streams -show_format /tmp/taiyari-reel.mp4
```

Local smoke test produced an 18-second 1080x1920 H.264 yuv420p MP4 at 30 fps. This is a silent two-scene English quiz prototype, not a deployed generation job. Use only reviewed content. Input answer is a zero-based index; layout rejects overflowing question/options/explanation. Automated batch selection, Hindi font support, narration, asset storage and scheduling remain pending. No Gemini requests or Instagram publishing. Do not put credentials into the repository.
