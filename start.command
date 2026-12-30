#!/bin/bash
# Installs CryptScan if needed, starts it and opens the browser.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.local/bin:$PATH"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
stop() { echo; echo "$1"; echo "Is window ka screenshot Claude ko bhej do."; read -r -p "Band karne ke liye Enter dabao. " _; exit 1; }
if ! command -v node >/dev/null; then open "https://nodejs.org/en/download" 2>/dev/null; stop "Node.js nahi mila. Khule hue page se macOS installer lagao, phir yeh file dobara chalao."; fi
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||(a===20&&b>=9)?0:1)' || stop "Node.js $(node -v) purana hai. 20.9 ya naya chahiye: https://nodejs.org"
echo "Node $(node -v)"
if [ ! -x node_modules/.bin/next ]; then
  echo "Pehli baar install ho raha hai, thoda ruko..."
  npm install --no-audit --no-fund --cache "${TMPDIR:-/tmp}/cryptscan-npm" || stop "Install fail hua. Internet check karke dobara chalao."
fi
PORT=$(node -e 'const n=require("net");const t=p=>{const s=n.createServer();s.once("error",()=>t(p+1));s.listen(p,()=>{s.close(()=>console.log(p))})};t(3000)')
URL="http://localhost:$PORT"
( for _ in $(seq 60); do sleep 1; curl -s -o /dev/null "$URL" && { open "$URL" 2>/dev/null; echo; echo "Khul gaya: $URL  (is window ko khula rakho)"; break; }; done ) &
node_modules/.bin/next dev -p "$PORT" || stop "App start nahi hui."
