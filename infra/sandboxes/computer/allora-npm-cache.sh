#!/usr/bin/env bash
# Seed the user's npm cache from the one baked into the image, once per home.
# The home is a volume, so the image cannot ship it there directly; copying the
# cache takes seconds, while downloading the same packages takes minutes.
set -u
seed=/opt/allora/npm-cache
cache="${npm_config_cache:-$HOME/.npm}"
[ -d "$seed/_cacache" ] || exit 0
[ -f "$cache/.allora-seeded" ] && exit 0
mkdir -p "$cache" && cp -a "$seed/." "$cache/" && touch "$cache/.allora-seeded"
exit 0
