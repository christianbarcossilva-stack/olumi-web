# voz: Piper con «daniela» (es-AR), datos de openslr.org/61, CC BY-SA 4.0
import wave, sys
from piper import PiperVoice, SynthesisConfig
M='/tmp/vid-modelos/vits-piper-es_MX-claude-high/es_MX-claude-high.onnx'
V=PiperVoice.load(M)
def di(t,f,lento=1.0):
    with wave.open(f,'wb') as w: V.synthesize_wav(t,w,syn_config=SynthesisConfig(length_scale=lento,noise_scale=0.5,noise_w_scale=0.6))
    with wave.open(f) as w: return w.getnframes()/w.getframerate()
if __name__=='__main__':
    print(di('Hola Christian. Hoy vamos a probar cómo relevar la patchera con la red. Desenchufás la boca uno y Ondi te dice: puerto cinco.','/tmp/vid-relevar/voz/prueba.wav'))
