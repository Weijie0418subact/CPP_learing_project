#!/bin/bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

if ! command -v python3 >/dev/null 2>&1; then
  echo "找不到 python3，請先在終端機執行：xcode-select --install"
  exit 1
fi
if ! command -v clang++ >/dev/null 2>&1 && ! command -v g++ >/dev/null 2>&1; then
  echo "提示：未偵測到 C++ 編譯器，請執行：xcode-select --install"
fi

if [ -f "$DIR/mac_server.py" ]; then
  exec python3 -u -X utf8 "$DIR/mac_server.py" --port 0 --open-browser
elif [ -f "$DIR/CPPLearningAcademy.app/Contents/Resources/mac_server.py" ]; then
  exec python3 -u -X utf8 "$DIR/CPPLearningAcademy.app/Contents/Resources/mac_server.py" --port 0 --open-browser
else
  echo "找不到 mac_server.py"
  exit 1
fi
