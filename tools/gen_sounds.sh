#!/bin/bash
# Isolated letter sounds via Azure neural TTS (SSML IPA phonemes). Key read from margaux worker .dev.vars.
cd "$(dirname "$0")/.."
set -a; . ~/Developer/margaux-mandarin/worker/.dev.vars; set +a
VOICE=${VOICE:-en-US-JennyNeural}; OUT=${OUT:-audio}
# letter:ipa:rate
LIST="a:æ:-30% b:bə:-10% c:kə:-10% d:də:-10% e:ɛ:-30% f:ff:-30% g:ɡə:-10% h:hə:-10% i:ɪ:-30% j:dʒə:-10% k:kə:-10% l:ll:-30% m:mm:-30% n:nn:-30% o:ɑ:-30% p:pə:-10% q:kwə:-10% r:ɹɹ:-30% s:ss:-30% t:tə:-10% u:ʌ:-30% v:vv:-30% w:wə:-10% x:ks:-10% y:jə:-10% z:zz:-30%"
for item in $LIST; do
  l=${item%%:*}; rest=${item#*:}; ph=${rest%%:*}; rate=${rest#*:}
  f=$OUT/sound_$l.mp3; [ -s "$f" ] && continue
  ssml="<speak version=\"1.0\" xmlns=\"http://www.w3.org/2001/10/synthesis\" xml:lang=\"en-US\"><voice name=\"$VOICE\"><prosody rate=\"$rate\"><phoneme alphabet=\"ipa\" ph=\"$ph\">$l</phoneme></prosody></voice></speak>"
  code=$(curl -s -o "$f" -w "%{http_code}" "https://$AZURE_SPEECH_REGION.tts.speech.microsoft.com/cognitiveservices/v1" \
    -H "Ocp-Apim-Subscription-Key: $AZURE_SPEECH_KEY" -H "Content-Type: application/ssml+xml" \
    -H "X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3" -H "User-Agent: letter-lab" --data-binary "$ssml")
  echo "$l $code $(stat -f %z "$f")"
done
