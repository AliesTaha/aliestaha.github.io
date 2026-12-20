#!/bin/sh
# Refresh the WebP renditions with libwebp and Ruby.
set -eu
cd "$(dirname "$0")/../assets/images"
mkdir -p mobile
rendition() {
  cwebp -quiet -mt -m 6 -q "$2" -resize "$3" 0 "$1" -o "mobile/$1"
}
for window in window-*.webp; do rendition "$window" 88 240; done
rendition health-portrait.webp 87 480
rendition embarcadero.webp 74 1080
ruby ../../scripts/gym-ink.rb
