from pathlib import Path
import json, math, subprocess, wave
import numpy as np

run=Path(__file__).resolve().parent.parent
composition=run/'composition'
evidence=run/'evidence'
receipt=json.loads((evidence/'speech-receipt.json').read_text())
rate=48000
start_trim=1.73
insert_at=19.25
pause=.55
end_trim=22.43
voice_offset=.04

def decibels(signal):
    return float(20*np.log10(max(np.sqrt(np.mean(signal**2)),1e-10)))

def write_wave(path,signal):
    assert np.max(np.abs(signal))<1
    with wave.open(str(path),'wb') as stream:
        stream.setparams((1,2,rate,0,'NONE','not compressed'))
        stream.writeframes(np.rint(signal*32767).astype('<i2').tobytes())

filtered=evidence/'voice-filtered.wav'
subprocess.run(['ffmpeg','-v','error','-y','-i',receipt['audio']['path'],'-af','highpass=f=65,acompressor=threshold=0.075:ratio=2.4:attack=3:release=65:makeup=2.2,volume=5dB,alimiter=limit=0.70:attack=3:release=50:level=false:latency=true','-ar',str(rate),'-ac','1','-c:a','pcm_s16le',str(filtered)],check=True)
with wave.open(str(filtered),'rb') as stream:
    raw=np.frombuffer(stream.readframes(stream.getnframes()),dtype='<i2').astype(float)/32768

def samples(seconds):return round(seconds*rate)

voice=np.concatenate((raw[samples(start_trim):samples(insert_at)],np.zeros(samples(pause)),raw[samples(insert_at):samples(end_trim)]))
voice*=min(1.5,10**(-3.2/20)/np.max(np.abs(voice)))
voice[:144]*=np.linspace(0,1,144)
voice[-144:]*=np.linspace(1,0,144)
voice=np.rint(voice*32767).astype('<i2').astype(float)/32768
window=rate//100
active=[index for index in range(0,len(voice),window) if decibels(voice[index:index+window])>-45]
first=active[0]/rate+voice_offset
last=min((active[-1]+window)/rate,len(voice)/rate)+voice_offset
frames=math.ceil((last+.30)*30)
duration=frames/30
sample_count=samples(duration)
voice=voice[:sample_count-samples(voice_offset)]
write_wave(run/'edited-narration.wav',voice)
voice_bus=np.zeros(sample_count)
voice_bus[samples(voice_offset):samples(voice_offset)+len(voice)]=voice

def timeline(raw_time):
    return max(0,raw_time-start_trim+(pause if raw_time>=insert_at else 0)+voice_offset)

phrases=[(1.90,2.89,'These metronomes'),(2.89,3.99,'are about to find'),(4.00,4.43,'one beat.'),(4.96,5.94,'Same tempo setting,'),(6.12,7.37,'but on a fixed table,'),(7.75,9.23,'their ticks drift apart.'),(9.51,10.57,'Put two rolling cans'),(10.58,11.63,'under the board.'),(11.99,12.89,'Every swinging arm'),(12.95,14.40,'nudges it sideways.'),(14.72,15.50,'That motion nudges'),(15.69,17.03,'the other arms back.'),(17.32,18.20,'Their timing starts'),(18.23,18.85,'to line up.'),(19.48,19.92,'Hear that?'),(20.28,21.27,'Three metronomes.'),(21.51,22.28,'One beat.')]
entries=[]
for index,(a,b,caption) in enumerate(phrases):
    start=timeline(a)-.045
    next_start=timeline(phrases[index+1][0])-.045 if index+1<len(phrases) else duration
    end=min(max(timeline(b)+.12,start+.18),next_start,duration)
    entries.append((max(0,start),end,caption))
entries[0]=(0,entries[0][1],entries[0][2])
entries[-1]=(entries[-1][0],duration,entries[-1][2])
cuts=[0.0]+[entries[index][0] for index in (3,5,6,8,10,12,14,15)]
(composition/'captions.tsv').write_text(''.join(f'{a:.3f}\t{b:.3f}\t{c}\n' for a,b,c in entries))
(composition/'cuts.txt').write_text(''.join(f'{cut:.3f}\n' for cut in cuts))
(composition/'frames.txt').write_text(str(frames)+'\n')

phase=np.array([-1.57,.31,2.09],dtype=float)
frequency=np.array([6.57,6.66,6.75])
step=1/240
model_times=np.arange(0,duration+step,step)
model=np.empty((len(model_times),3))
model[0]=phase
clicks=[]
for index,time in enumerate(model_times[1:],1):
    previous=phase.copy()
    coupling=.12 if time<cuts[1] else .85*np.clip((time-cuts[3]-1.45)/1.0,0,1)
    phase+=step*(frequency+coupling*np.mean(np.sin(phase[None,:]-phase[:,None]),axis=1))
    for device in range(3):
        if math.floor(previous[device]/math.pi)!=math.floor(phase[device]/math.pi):
            crossing=math.ceil(previous[device]/math.pi)*math.pi
            when=time-step+step*(crossing-previous[device])/(phase[device]-previous[device])
            clicks.append((when,device))
    model[index]=phase
frame_times=np.arange(frames)/30
frame_phase=np.column_stack([np.interp(frame_times,model_times,model[:,index]) for index in range(3)])
np.savetxt(composition/'phases.tsv',frame_phase,fmt='%.7f',delimiter='\t')
coherence=np.abs(np.mean(np.exp(1j*frame_phase),axis=1))

music=np.zeros(sample_count)
accents=np.zeros(sample_count)
random=np.random.default_rng(2100)

def note(start,frequency,level,length,decay,bus):
    index=max(0,samples(start)); count=min(samples(length),sample_count-index)
    if count<=0:return
    t=np.arange(count)/rate
    tone=np.sin(2*np.pi*frequency*t)+.20*np.sin(2*np.pi*frequency*2.01*t)*np.exp(-t*6)+.10*np.sin(2*np.pi*frequency*3*t)*np.exp(-t*8)
    envelope=np.minimum(t/.014,1)*np.exp(-t*decay)*np.clip((count/rate-t)/.055,0,1)
    bus[index:index+count]+=level*tone*envelope

chords=[(48,55,60,64),(50,57,62,65),(45,52,57,60),(43,50,55,59)]
beat=.46
for measure,start in enumerate(np.arange(0,duration,beat*4)):
    chord=chords[measure%4]
    for position,degree,level in [(0,0,.036),(1.5,2,.025),(2.25,1,.026),(3.0,3,.022)]:
        note(start+beat*position,440*2**((chord[degree]-69)/12),level,.84,5.5,music)

click_track=np.zeros(sample_count)
for start,device in clicks:
    index=samples(start)
    count=min(samples(.045),sample_count-index)
    if count<=0:continue
    t=np.arange(count)/rate
    attack=np.minimum(t/.0015,1)
    frequency=1950+device*180
    impulse=(.66*np.sin(2*np.pi*frequency*t)*np.exp(-t*135)+.28*np.sin(2*np.pi*(720+device*70)*t)*np.exp(-t*85)+.17*random.standard_normal(count)*np.exp(-t*225))*attack
    click_track[index:index+count]+=.082*impulse

for start,frequency in [(cuts[3]+.35,330),(cuts[3]+.75,440),(cuts[4],196),(cuts[5],247)]:
    note(start,frequency,.031,.45,8,accents)
size=samples(.08)
padded=np.pad(voice_bus**2,(size//2,size//2))
sum_sq=np.cumsum(np.concatenate(([0],padded)))
power=np.sqrt(np.maximum((sum_sq[size:size+sample_count]-sum_sq[:sample_count])/size,0))
voice_duck=.91-.67*np.clip(power/.055,0,1)
click_duck=.95-.35*np.clip(power/.055,0,1)
time=np.arange(sample_count)/rate
music_duck=1-.70*np.clip((time-cuts[6])/(cuts[7]-cuts[6]),0,1)
background=2.2*music*voice_duck*music_duck + accents*voice_duck + click_track*click_duck
fade=samples(.26)
background[-fade:]*=np.linspace(1,0,fade)
mix=voice_bus+background
assert max(abs(mix))<1
write_wave(composition/'media/soundtrack.wav',mix)
voice_active=power>.035
report={'trim_start_seconds':start_trim,'removed_duplicate_opening':True,'inserted_pause':{'raw_seconds':insert_at,'duration_seconds':pause},'trim_end_seconds':end_trim,'narration_offset_seconds':voice_offset,'duration_seconds':duration,'frames':frames,'last_audible_speech_seconds':last,'first_audible_speech_seconds':first,'tail_seconds':duration-last,'narration_dbfs':decibels(voice),'speech_active_dbfs':decibels(voice_bus[voice_active]),'music_and_foley_speech_active_dbfs':decibels(background[voice_active]),'mix_dbfs':decibels(mix),'mix_peak_dbfs':float(20*np.log10(max(abs(mix)))),'cuts_seconds':cuts,'caption_intervals':entries,'phase_model':'Reduced illustrative phase oscillator integration, not calibrated lab data. Coupling strength increases after cans; board displacement proportional to negative mean arm displacement. Time compressed. Both click and arm motion derived from same numerical phase.','phase_coherence_at_cuts':[float(coherence[min(round(c*30),frames-1)]) for c in cuts],'phase_coherence_final':float(coherence[-1]),'click_count':len(clicks),'tick_events':clicks}
(evidence/'mix-timing.json').write_text(json.dumps(report,indent=2)+'\n')
