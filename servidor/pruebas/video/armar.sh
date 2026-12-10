#!/bin/bash
# une las escenas: cada una a Full HD con fundido de entrada y de salida, y después se pegan sin volver a codificar
cd "$(dirname "$0")"; set -e; : > lista.txt
for e in intro excel cero armado cables fibra cierre; do n=$(ls cuadros-$e | wc -l); d=$(python3 -c "print($n/30)"); fo=$(python3 -c "print($n/30-0.4)")
  vf="scale=1920:1080:flags=lanczos"; [ $e != intro ] && vf="$vf,fade=in:st=0:d=0.4"; vf="$vf,fade=out:st=$fo:d=0.4,format=yuv420p"
  ffmpeg -y -loglevel error -framerate 30 -i cuadros-$e/f%05d.jpg -vf "$vf" -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p -r 30 e-$e.tmp.mp4 && mv e-$e.tmp.mp4 e-$e.mp4
  echo "file 'e-$e.mp4'" >> lista.txt; echo "$e $d s"; done
ffmpeg -y -loglevel error -f concat -safe 0 -i lista.txt -c copy -movflags +faststart mudo.tmp.mp4
# el sonido: sale de los eventos de cada escena (eventos-*.json) y se suma sin volver a codificar la imagen
python3 sonido.py sonido.wav && ffmpeg -y -loglevel error -i mudo.tmp.mp4 -i sonido.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart ondi.tmp.mp4 && mv ondi.tmp.mp4 "$1"; rm -f mudo.tmp.mp4; ls -la "$1"
