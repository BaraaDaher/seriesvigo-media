#!/bin/bash
# Installs what the episode engine needs (Ubuntu container). Safe to re-run.
set -e
if ! command -v espeak-ng >/dev/null || [ ! -d /usr/share/mbrola/ar2 ]; then
  (apt-get install -y -q espeak-ng mbrola mbrola-ar1 mbrola-ar2 fonts-noto-core >/dev/null 2>&1) || \
  (apt-get update -q >/dev/null 2>&1 && apt-get install -y -q espeak-ng mbrola mbrola-ar1 mbrola-ar2 fonts-noto-core >/dev/null)
fi
python3 -c "import skia, numpy, PIL" 2>/dev/null || pip install -q --break-system-packages skia-python numpy pillow
python3 -c "from PIL import features; assert features.check('raqm'), 'Pillow needs raqm for Arabic'"
command -v ffmpeg >/dev/null || (apt-get install -y -q ffmpeg >/dev/null)
echo "engine ready"
