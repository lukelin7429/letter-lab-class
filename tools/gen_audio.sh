#!/bin/bash
# Generates letter-name and word audio with edge-tts (natural voice). Skips files that exist.
cd "$(dirname "$0")/.."
T=tools/tts/bin/edge-tts; V=en-US-JennyNeural
words=$(python3 - <<'PY'
import re
s=open('content/data.js').read()
ws=set(re.findall(r"'([a-z]{2,})'",s))
print(' '.join(sorted(ws)))
PY
)
for l in a b c d e f g h i j k l m n o p q r s t u v w x y z; do
  f=audio/name_$l.mp3; [ -s $f ] || $T --voice $V --rate=-10% --text "$(echo $l | tr a-z A-Z)." --write-media $f >/dev/null 2>&1
done
for w in $words; do
  f=audio/word_$w.mp3; [ -s $f ] || $T --voice $V --rate=-15% --text "$w." --write-media $f >/dev/null 2>&1
done
ls audio | wc -l
