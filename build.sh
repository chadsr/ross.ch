#!/usr/bin/env bash

# Builds the Hugo site. Cloudflare's build installs the Node.js dependencies itself.

main() {
  DART_SASS_VERSION=${DART_SASS_VERSION:-1.91.0}

  export TZ="${DEPLOY_ENV:-Europe/Amsterdam}"

  echo "Installing Dart Sass ${DART_SASS_VERSION}..."
  curl -sLJO "https://github.com/sass/dart-sass/releases/download/${DART_SASS_VERSION}/dart-sass-${DART_SASS_VERSION}-linux-x64.tar.gz"
  tar -C "${HOME}/.local" -xf "dart-sass-${DART_SASS_VERSION}-linux-x64.tar.gz"
  rm "dart-sass-${DART_SASS_VERSION}-linux-x64.tar.gz"
  export PATH="${HOME}/.local/dart-sass:${PATH}"

  echo "Verifying installations..."
  echo Dart Sass: "$(sass --version)"
  echo Go: "$(go version)"
  echo Hugo: "$(hugo version)"
  echo Node.js: "$(node --version)"

  echo "Building the site..."
  npm run build
}

set -euo pipefail
main "$@"
