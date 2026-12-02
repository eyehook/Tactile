#!/bin/bash
# Double-click in Finder or run from Terminal.
set -u

SITE_DIR="$(cd -- "$(dirname -- "$0")" && pwd)"
PORT=8080
ADB='/Applications/Meta Quest Developer Hub.app/Contents/Resources/bin/adb'

fail() {
  printf '\n%s\n' "$1" >&2
  if [[ -t 0 ]]; then read -r -p 'Press Return to close… ' unused; fi
  exit 1
}

[[ -f "$SITE_DIR/index.html" && -f "$SITE_DIR/demo/demo.js" ]] || fail "Cannot find the Tactile demo at $SITE_DIR."
command -v python3 >/dev/null 2>&1 || fail 'Python 3 was not found.'
if [[ ! -x "$ADB" ]]; then
  ADB="$(command -v adb)" || fail 'Install Meta Quest Developer Hub in Applications or add Android platform-tools to PATH.'
fi
if /usr/sbin/lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  fail 'Port 8080 is in use. Stop QuestLab or the other local server and run this launcher again.'
fi

printf 'Checking your Quest…\n'
DEVICE_LIST="$("$ADB" devices)" || fail 'Could not list ADB devices.'
SERIAL=''
while read -r serial state remainder; do
  [[ "$state" == device ]] || continue
  [[ -z "$SERIAL" ]] || fail 'More than one ADB device is connected. Disconnect the others and try again.'
  SERIAL="$serial"
done <<< "$DEVICE_LIST"
if [[ -z "$SERIAL" ]]; then
  printf '%s\n' "$DEVICE_LIST"
  fail 'Connect and unlock the Quest. If it says unauthorized, accept USB debugging in the headset and try again.'
fi

python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SITE_DIR" &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM

READY=0
for attempt in {1..30}; do
  kill -0 "$SERVER_PID" 2>/dev/null || break
  if curl -fsS --max-time 1 "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep .2
done
[[ "$READY" -eq 1 ]] || fail 'The Tactile web server could not start on port 8080.'

"$ADB" -s "$SERIAL" reverse "tcp:$PORT" "tcp:$PORT" || fail 'USB forwarding failed. Reconnect the Quest and try again.'

printf '\nOpen in Meta Quest Browser:\n\n  Tactile: http://localhost:%s/\n\n' "$PORT"
printf 'Keep the USB cable connected and this window open. Press Control-C to stop the server.\n'
wait "$SERVER_PID"
