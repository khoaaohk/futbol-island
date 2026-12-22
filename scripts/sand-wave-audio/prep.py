# Cuts public/audio/sand/waves-1.m4a (SAND-11): one file, a calm bed loop + small swashes + a backwash + one big soft wash.
# python3 -I prep.py <folder with <freesound id>.mp3> <out.m4a>     needs numpy + ffmpeg. Sources: docs/third-party/sand-wave-audio.md
import subprocess,sys,json,os
import numpy as np
SR=24000
src,out=sys.argv[1:3]
def load(i,ss,t):
    b=subprocess.run(['ffmpeg','-v','error','-i',os.path.join(src,'%d.mp3'%i),'-ss',str(ss),'-t',str(t),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).astype(float)
def eq(x,lo,hi,slope=2):
    # zero-phase: wind rumble below `lo` out, the hiss above `hi` rounded off
    p=SR//2;y=np.pad(x,p);F=np.maximum(np.fft.rfftfreq(len(y),1/SR),1)
    H=1/np.sqrt(1+(lo/F)**8)/np.sqrt(1+(F/hi)**(2*slope));return np.fft.irfft(np.fft.rfft(y)*H,len(y))[p:-p]
def env(x,s):
    n=int(SR*s);w=np.hanning(n);w/=w.sum();return np.sqrt(np.maximum(np.convolve(np.pad(x*x,n,mode='reflect'),w,'same')[n:-n],1e-12))
def level(x,k,s):  # evens the loudness out: k=0 as recorded, 1 = flat
    e=env(x,s);return x*(np.median(e)/np.maximum(e,np.median(e)*.15))**k
def round_off(x):  # single drops that stick out: pressed to about 3 x what is around them
    return x*np.minimum(1,1.25*env(x,.25)/env(x,.006))
def clip(i,ss,t,up,down,hi,k=0,peak=.12):
    x=eq(load(i,ss,t),170,hi)
    # splashes shorter than the wave itself are pressed down to the slow curve
    x=x*np.minimum(1,env(x,1.5)/env(x,.12));x=x*np.minimum(1,1.3*env(x,.4)/env(x,.03))
    if k:x=level(x,k,.8)
    x=round_off(x)
    n=len(x);u=int(up*SR);d=int(down*SR);x[:u]*=np.sin(np.linspace(0,np.pi/2,u))**2;x[n-d:]*=np.cos(np.linspace(0,np.pi/2,d))**2
    e=env(x,.3);return x*peak/e.max(),round(float(e.argmax())/SR,2)
def bed():
    L,X=16,2
    def layer(i,ss,k):return round_off(level(eq(load(i,ss,L+X),190,1500),k,1.2))
    x=0
    for i,ss,k in [(376795,28,.35),(376796,5,.35),(376795,74,.35)]:
        y=layer(i,ss,k);x=x+y/np.sqrt((y*y).mean())
    n=L*SR;m=X*SR;q=np.linspace(0,1,m);y=x[:n].copy();y[:m]=x[:m]*np.sqrt(q)+x[n:n+m]*np.sqrt(1-q)
    y*=.06/np.sqrt((y*y).mean());p=SR//4;return np.concatenate([y[-p:],y,y[:p]])
parts=[('bed',bed(),0)]
for name,a in {'s1':(654443,15.6,5.2,.8,1.8,2600),'s2':(654443,28.0,5.2,.8,1.6,2600),'s3':(376795,70.2,5.8,.6,1.2,2400),'s4':(376796,7.8,5.4,.6,1.2,2400),'back':(376796,14.9,4.8,.8,1.6,1900)}.items():parts.append((name,)+clip(*a))
parts.append(('big',)+clip(542120,75.6,7.2,1.2,2.4,1900))
gap=np.zeros(int(.15*SR));all=[];t=0;table={}
for name,x,pk in parts:
    table[name]=[round(t+(.25 if name=='bed' else 0),3),round(len(x)/SR-(.5 if name=='bed' else 0),3),pk];all+=[x,gap];t+=(len(x)+len(gap))/SR
pcm=np.concatenate(all).astype(np.float32)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-map_metadata','-1','-c:a','aac','-b:a','36k','-movflags','+faststart',out],input=pcm.tobytes(),check=True)
print(json.dumps(table),'%.1f s'%t,os.path.getsize(out),'bytes')
