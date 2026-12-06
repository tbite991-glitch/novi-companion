import numpy as np
import wave, subprocess
from pathlib import Path
rate=24000
tracks=Path(__file__).resolve().parent
def render(name,bpm,dance):
 beat=60/bpm; total=int(rate*beat*16); data=np.zeros(total)
 def note(start,pitch,length,level):
  t=np.arange(int(length*rate))/rate; f=440*2**((pitch-69)/12)
  env=np.minimum(t/.025,1)*np.exp(-t/(length*.42))*np.minimum((length-t)/.12,1)
  signal=level*env*(np.sin(t*f*2*np.pi)+.24*np.sin(t*f*4*np.pi))
  idx=(np.arange(len(t))+int(start*rate))%total
  data[idx]+=signal
 for bar,chord in enumerate([[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,67]]):
  start=bar*4*beat
  for i in range(8 if dance else 4):
   note(start+i*beat*(.5 if dance else 1),chord[[0,2,1,3,2,1,3,2][i]]+(12 if dance else 0),beat*(.62 if dance else 2.4),.12 if dance else .073)
  if dance:
   for i in range(4):note(start+i*beat,chord[0]-24,.23,.16)
  else:
   for key in chord:note(start,key-12,4.2*beat,.035)
 path='/tmp/novi-'+name+'.wav'
 with wave.open(path,'wb') as f:
  f.setparams((1,2,rate,0,'NONE','not compressed'));f.writeframes((np.clip(data,-.85,.85)*32767).astype('<i2').tobytes())
 subprocess.run(['ffmpeg','-y','-v','error','-i',path,'-c:a','libopus','-b:a','32k',str(tracks/(name+'.ogg'))],check=True)
render('dance',112,True)
render('relax',64,False)
