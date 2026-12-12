#!/bin/bash
# Saca cuadros de muestra de un video para revisarlo: ./muestras.sh salida/video.mp4 cada_segundos
cd "$(dirname "$0")"; v=$1; c=${2:-2.5}; n=$(basename "$v" .mp4); mkdir -p salida/muestras/$n; rm -f salida/muestras/$n/*.jpg
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v")
for t in $(python3 -c "d=$d;c=$c;import math;print(' '.join('%.2f'%(i*c+c/2) for i in range(int(d/c))))"); do
  ffmpeg -loglevel error -y -ss $t -i "$v" -frames:v 1 -q:v 3 salida/muestras/$n/t$(printf %06.2f $t).jpg; done
ls salida/muestras/$n | wc -l
