"""Edit the Kenney recordings into 5 sets of 5 single strikes, mono PCM.
Run decode.cjs first. Source takes stay local. See SOURCES.md."""
from pathlib import Path
import numpy as np
import wave
here=Path(__file__).parent
rate=32000
length=rate//2
def shape(audio,low,high):
    hz=np.fft.rfftfreq(len(audio),1/rate)
    return np.fft.irfft(np.fft.rfft(audio)*(hz**2/(low**2+hz**2))/(1+(hz/high)**4),len(audio))
def export():
    for surface in ('wood','concrete','tile','metal','earth'):
        for i in range(5):
            mix=np.zeros(length)
            def add(name,level,pitch=1,ms=0,lo=52,hi=9500,variant=i):
                path=name if not name.startswith(('footstep_','impact')) else name+'_00'+str(variant)
                src=np.fromfile(here/'originals'/(path+'.ogg.f32'),'f')
                offset=max(0,np.argmax(abs(src)>.06)-36)
                src=src[offset:]
                start=int(ms*rate/1000)
                data=np.interp(np.arange(length-start)*pitch,np.arange(len(src)),src,right=0)
                data=shape(data,lo,hi)
                mix[start:]+=level*data/max(.01,abs(data).max())
            # Broad heel, leather sole and weight transfer. Alternate the ten boot takes.
            pace=[.87,.93,.9,.97,.85][i]
            shift=[69,82,64,76,71][i]
            add('footstep0'+str([0,2,1,7,5][i]),.49,pace,0,60,2900 if surface=='wood' else 6500)
            add('impactSoft_heavy',.25,.94,5,40,300)
            add('footstep0'+str([3,5,7,4,9][i]),.17,1.1,shift,110,3100)
            add('footstep_carpet',.18,.79,shift+6,65,1250)
            add('dropLeather',.072,1.2,shift-25,370,4300)
            if surface=='wood':
                add('impactPlank_medium',.61,.87,1,65,2300)
                add('footstep_wood',.38,1.17,shift,70,1400)
                add('impactWood_medium',.31,1.33,3,155,3600)
            if surface=='concrete':
                add('footstep_concrete',.57,.84)
                add('footstep_grass',.22,1.61,shift,370,5500)
            if surface=='tile':
                add('footstep08',.53,1.05,0,350)
                add('footstep_concrete',.34,1.25,shift)
                add('impactGeneric_light',.16,1.4,1,290)
            if surface=='metal':
                add('impactPlate_heavy',.54,.75,1,98,3400)
                add('impactMetal_heavy',.094,.41,shift,80,2000)
                add('footstep_concrete',.25,1.18,7)
            if surface=='earth':
                mix=shape(mix,55,350)*.46
                add('footstep_grass',.76,1.4)
                add('footstep_grass',.23,1.18,shift,120,4000,(i+2)%5)
            if surface!='earth':
                # Short diffuse returns, with longer decays in the pump and turbine halls.
                decay=dict(wood=.047,concrete=.088,tile=.105,metal=.137)[surface]
                rng=np.random.default_rng(133+i)
                t=np.arange(length)/rate
                ir=rng.standard_normal(length)*np.exp(-t/decay)*np.clip((t-.012)*100,0,1)
                ir=shape(ir,130,4200)
                ir*=.26/np.linalg.norm(ir)
                mix+=np.fft.irfft(np.fft.rfft(mix,2*length)*np.fft.rfft(ir,2*length))[:length]
            # Preserve dynamics within each impact while matching energy between takes.
            mix[:32]*=np.linspace(0,1,32)
            mix[-4500:]*=np.linspace(1,0,4500)**2
            mix*=.094/max(.001,np.sqrt(np.mean(mix[:6400]**2)))
            mix=np.tanh(1.48*mix)*.94
            yield mix
with wave.open(str(here.parents[1]/'web/assets/boots.wav'),'wb') as wav:
    wav.setparams((1,2,rate,0,'NONE',''))
    for take in export():wav.writeframes((take*32767).astype('<i2').tobytes())
