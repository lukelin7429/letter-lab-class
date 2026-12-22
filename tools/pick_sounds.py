# Generate candidates per letter across voices/variants, score acoustically, keep best into audio/.
import subprocess, os, array, math, json, itertools, shutil, sys
env={}
for line in open(os.path.expanduser('~/Developer/margaux-mandarin/worker/.dev.vars')):
    if '=' in line: k,v=line.strip().split('=',1); env[k]=v.strip().strip('"')
KEY, REG = env['AZURE_SPEECH_KEY'], env['AZURE_SPEECH_REGION']
VOICES=['en-US-JennyNeural','en-US-AvaMultilingualNeural','en-US-AriaNeural']
SPEC={ # letter: (kind, [ipa variants])
 'a':('V',['æ']),'e':('V',['ɛ']),'i':('V',['ɪ']),'o':('V',['ɑ']),'u':('V',['ʌ']),
 'f':('F',['f','ff','fff']),'s':('F',['s','ss','sss']),'h':('S',['hə','hʌ']),
 'v':('Z',['v','vv','vvv']),'z':('Z',['z','zz','zzz']),
 'm':('N',['m','mm','mmm']),'n':('N',['n','nn','nnn']),'l':('N',['l','ll']),'r':('N',['ɹ','ɹɹ']),
 'b':('S',['bə','bʌ']),'c':('S',['kə','kʌ']),'d':('S',['də','dʌ']),'g':('S',['ɡə','ɡʌ']),'j':('S',['dʒə','dʒʌ']),
 'k':('S',['kə','kʌ']),'p':('S',['pə','pʌ']),'q':('S',['kwə','kwʌ']),'t':('S',['tə','tʌ']),'w':('S',['wə','wʌ']),
 'y':('S',['jə','jʌ']),'x':('X',['ks','kss']),
}
RATE={'V':'-30%','F':'-30%','Z':'-30%','N':'-30%','S':'-10%','X':'-20%'}
def syn(path, voice, ph, rate):
    ssml=f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="{voice}"><prosody rate="{rate}"><phoneme alphabet="ipa" ph="{ph}">x</phoneme></prosody></voice></speak>'
    for _ in range(3):
        r=subprocess.run(['curl','-s','-o',path,'-w','%{http_code}',f'https://{REG}.tts.speech.microsoft.com/cognitiveservices/v1','-H',f'Ocp-Apim-Subscription-Key: {KEY}','-H','Content-Type: application/ssml+xml','-H','X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3','-H','User-Agent: letter-lab','--data-binary',ssml],capture_output=True,text=True)
        if r.stdout=='200' and os.path.getsize(path)>1000: return True
    return False
def pcm(path):
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',path,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    return array.array('h',raw)
def bands(seg):
    # crude band energies via simple DFT on 512-sample frames
    lo=hi=tot=0.0; N=512
    for s in range(0,len(seg)-N,N):
        fr=seg[s:s+N]
        for kk in range(1,N//2,4):
            re_=sum(fr[n]*math.cos(2*math.pi*kk*n/N) for n in range(0,N,2)); im=sum(fr[n]*math.sin(2*math.pi*kk*n/N) for n in range(0,N,2))
            e=re_*re_+im*im; f=kk*16000/N; tot+=e
            if f<900: lo+=e
            if f>3000: hi+=e
    return lo/max(tot,1), hi/max(tot,1)
def analyze(path):
    a=pcm(path); fr=320
    env=[20*math.log10(max(1,math.sqrt(sum(x*x for x in a[i:i+fr])/fr))) for i in range(0,len(a)-fr,fr)]
    mx=max(env); act=[i for i,e in enumerate(env) if e>mx-25]
    seg=a[act[0]*fr:(act[-1]+1)*fr]; dur=len(seg)/16000
    gaps=sum(1 for e in env[act[0]:act[-1]+1] if e<mx-25)
    lo,hi=bands(seg)
    return dict(peak=round(mx-90.3,1),dur=round(dur,2),gaps=gaps,lo=round(lo,2),hi=round(hi,2))
def score(kind,m):
    if m['gaps']>1: return -99
    s=0
    s-= max(0,-22-m['peak'])*2           # too quiet
    if kind=='V': s+= -abs(m['dur']-.42)*20 + m['lo']*5
    if kind=='F': s+= m['hi']*10 - m['lo']*10 - abs(m['dur']-.45)*10
    if kind=='Z': s+= m['hi']*3 + m['lo']*2 - abs(m['dur']-.42)*10
    if kind=='N': s+= m['lo']*8 - m['hi']*5 - abs(m['dur']-.42)*10
    if kind in 'SX': s+= -abs(m['dur']-.3)*10 - (m['dur']>.45)*5
    return round(s,2)
os.makedirs('test/cand',exist_ok=True)
letters=sys.argv[1:] or sorted(SPEC)
report={}
for l in letters:
    kind,vars_=SPEC[l]; best=None; rows=[]
    for v,ph in itertools.product(VOICES,vars_):
        p=f'test/cand/{l}_{v.split("-")[2]}_{ph}.mp3'
        if not os.path.exists(p) and not syn(p,v,ph,RATE[kind]): continue
        m=analyze(p); sc=score(kind,m); rows.append((sc,p,m))
    rows.sort(key=lambda r:-r[0]); report[l]=[(r[0],os.path.basename(r[1]),r[2]) for r in rows[:3]]
    print(l, report[l][0])
json.dump(report,open('test/cand/report.json','w'),ensure_ascii=False,indent=1)
