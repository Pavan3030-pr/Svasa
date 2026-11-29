import json, pathlib, subprocess, textwrap, math, wave
out=pathlib.Path('demo-output')
n=json.loads((out/'narration.json').read_text());c=json.loads((out/'capture.json').read_text())
def run(args): subprocess.run(args,check=True)
def probe(path):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(path)]))
def stamp(sec):
    ms=round(sec*1000); h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
# Keep the actual capture, with narration aligned to recorded chapter starts.
duration=float(probe(c['file'])['format']['duration'])
trim=max(0,c['clips'][0]['startMs']/1000-0.5)
audio=[];srt=[];idx=0
for clip in c['clips']:
    i=clip['i']; scene=n['scenes'][i];start=max(0,clip['startMs']/1000-trim)
    audio.append(f'[{i+1}:a]aresample=48000,adelay={round(start*1000)}:all=1[a{i}]')
    # Short, readable caption phrases, timed proportionally to spoken words.
    words=scene['script'].split(); chunks=[words[j:j+14] for j in range(0,len(words),14)];offset=0
    for words_ in chunks:
        idx+=1; a=start+scene['seconds']*offset/len(words);offset+=len(words_);b=start+scene['seconds']*offset/len(words)
        srt += [str(idx),stamp(a)+' --> '+stamp(b),'\n'.join(textwrap.wrap(' '.join(words_),82)),'']
(out/'captions.srt').write_text('\n'.join(srt))
# Neutral dark caption band only; actual app footage is untouched.
vf="[0:v]trim=start="+str(trim)+",setpts=PTS-STARTPTS,scale=1728:972:flags=lanczos,pad=1920:1080:96:0:color=0x14252B,subtitles=demo-output/captions.srt:force_style='FontName=DejaVu Sans,FontSize=19,PrimaryColour=&H00FFFFFF,OutlineColour=&H0014252B,BorderStyle=1,Outline=1,Shadow=0,Alignment=2,MarginV=10,MarginL=30,MarginR=30'[v]"
mix=''.join(f'[a{i}]' for i in range(len(audio)))+f'amix=inputs={len(audio)}:normalize=0:duration=longest,apad,alimiter=limit=0.9[a]'
args=['ffmpeg','-hide_banner','-loglevel','error','-y','-i',c['file']]
for i in range(len(audio)): args+=['-i',str(out/f'voice-{i}.wav')]
args+=['-filter_complex',';'.join([vf]+audio+[mix]),'-map','[v]','-map','[a]','-t',str(duration-trim),'-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-r','25','-c:a','aac','-b:a','128k','-movflags','+faststart',str(out/'SVASA-Submission.mp4')]
run(args)
meta=probe(out/'SVASA-Submission.mp4');assert any(x['codec_name']=='h264' for x in meta['streams']);assert any(x['codec_name']=='aac' for x in meta['streams'])
assert len(c['checks'])==len(n['scenes'])
(out/'evidence.json').write_text(json.dumps({'source':c['origin'],'productionBuild':c['build'],'voice':n['engine'],'checks':c['checks'],'durationSeconds':float(meta['format']['duration']),'sizeBytes':int(meta['format']['size']),'note':'Actual live browser actions; no user accounts or private data. Captions generated from narration; no claim of clinical validation.'},indent=2))
print((out/'evidence.json').read_text())
