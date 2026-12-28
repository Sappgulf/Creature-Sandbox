#!/bin/bash
# Build for the website and copy into its demos folder. usage: tools/to-site.sh /path/to/austinmadeit-site
set -e; cd "$(dirname "$0")/.."; [ -d "$1/public/demos" ] || exit 1; S="$1/public/demos/creature-sandbox"
BASE=/demos/creature-sandbox/ npx vite build --logLevel error; npm run -s build:twin -- --logLevel error
mkdir -p "$S"; find "$S" -mindepth 1 -delete; cp -r dist/. "$S/"; rm -f "$S/sw.js"; cp dist-twin/twin.js "$S/"; find "$S" -name '*.map' -delete
python3 - "$S/index.html" <<'P'
import sys
p=sys.argv[1]; s=open(p).read()
s=s.replace('</head>','<meta name="robots" content="noindex">\n<link rel="stylesheet" href="/demos/demo-chrome.css">\n</head>').replace('</body>','<div class="ami-demo-return"><a href="/projects/creature-sandbox">← Project notes</a></div>\n</body>')
open(p,'w').write(s)
P
du -sh "$S"
