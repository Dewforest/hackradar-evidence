#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ -f .venv/bin/activate ]]; then
  source .venv/bin/activate
fi
if ! command -v codex >/dev/null && [[ -d "$HOME/.nvm/versions/node" ]]; then
  nodebins=("$HOME"/.nvm/versions/node/*/bin/codex(N))
  if (( ${#nodebins} )); then export PATH="${nodebins[-1]:h}:$PATH"; fi
fi
python3 -B radar.py serve --open --port 48762 --daily
