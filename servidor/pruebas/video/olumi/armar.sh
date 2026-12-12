#!/bin/bash
# Arma un video de Olumi: ./armar.sh h|v
# Cada escena (cuadros/<escena>/f00000.jpg…) pasa a un tramo de video; se pegan con cortes en el compás y se les pone el sonido
# (sonido.py), llevado a −14 LUFS integrados con el pico real por debajo de −1 dB.
cd "$(dirname "$0")"; set -e
P=plan-$1.json; OUT=salida/$(python3 -c "import json;print(json.load(open('$P'))['video'])"); mkdir -p salida tramos
read W H <<< "$(python3 -c "import json;p=json.load(open('$P'));print(p['ancho'],p['alto'])")"
: > tramos/lista-$1.txt
if [ -z "$SOLO_SONIDO" ]; then
for e in $(python3 -c "import json;print(' '.join(x['nombre'] for x in json.load(open('$P'))['escenas']))"); do
  n=$(ls cuadros/$e | wc -l); c=$(python3 -c "import json;x=[x for x in json.load(open('$P'))['escenas'] if x['nombre']=='$e'][0];print(x['compases']*60 if 'compases' in x else x['pulsos']*15)")
  [ "$n" != "$c" ] && echo "OJO: $e tiene $n cuadros y deberían ser $c"
  ffmpeg -y -loglevel error -framerate 30 -i cuadros/$e/f%05d.jpg -vf "scale=$W:$H:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 16 -tune film -pix_fmt yuv420p -r 30 -g 60 tramos/$e.mp4
  echo "file '$e.mp4'" >> tramos/lista-$1.txt; echo "$e: $n cuadros"
done
ffmpeg -y -loglevel error -f concat -safe 0 -i tramos/lista-$1.txt -c copy tramos/mudo-$1.mp4
fi   # SOLO_SONIDO=1 ./armar.sh h: rehace solo el sonido sobre el video ya armado
python3 sonido.py $1 tramos/sonido-$1-crudo.wav
I=$(ffmpeg -hide_banner -nostats -i tramos/sonido-$1-crudo.wav -af ebur128 -f null - 2>&1 | grep -A1 "Integrated loudness" | grep -o "I: *-\?[0-9.]*" | grep -o "\-\?[0-9.]*")
G=$(python3 -c "print(-14.0-($I))"); echo "sonoridad cruda $I LUFS → ganancia $G dB"
python3 sonido.py ajustar tramos/sonido-$1-crudo.wav tramos/sonido-$1.wav $G
# el limitador baja un poco la sonoridad: segunda pasada con la diferencia
I2=$(ffmpeg -hide_banner -nostats -i tramos/sonido-$1.wav -af ebur128 -f null - 2>&1 | grep -A1 "Integrated loudness" | grep -o "I: *-\?[0-9.]*" | grep -o "\-\?[0-9.]*")
G=$(python3 -c "print($G+(-14.0-($I2)))"); echo "segunda pasada: $I2 LUFS → ganancia $G dB"
python3 sonido.py ajustar tramos/sonido-$1-crudo.wav tramos/sonido-$1.wav $G
ffmpeg -y -loglevel error -i tramos/mudo-$1.mp4 -i tramos/sonido-$1.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "== $OUT"; ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames -of compact "$OUT"
ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -A20 "Summary" | grep -E "I:|Peak:|LRA:"
