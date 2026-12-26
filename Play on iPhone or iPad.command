#!/bin/zsh
cd "${0:A:h}" || exit 1
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null; then
  echo "This launcher needs Node.js. You can still play CrazySkiing.html directly on your Mac."
  exit 1
fi
node share.mjs "$@"
