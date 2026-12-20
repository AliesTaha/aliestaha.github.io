#!/bin/sh
# Build smaller WebP renditions from the existing artwork. Requires libwebp.
set -eu
cd "$(dirname "$0")/../assets/images"
mkdir -p mobile
rendition() {
  cwebp -quiet -mt -m 6 -q "$2" -resize "$3" 0 "$1" -o "mobile/$1"
}
for window in window-*.webp; do rendition "$window" 88 240; done
for lift in strength-*.webp; do rendition "$lift" 87 480; done
rendition health-portrait.webp 87 480
rendition embarcadero.webp 74 1080
rendition gym-bay.webp 73 1008
rendition bay-bridge.webp 76 1024
