import json, subprocess, wave, pathlib
scenes=json.loads(pathlib.Path('scripts/demo-scenes.json').read_text())
out=pathlib.Path('demo-output');out.mkdir(exist_ok=True)
try:
    from piper import PiperVoice
    voice=PiperVoice.load('/tmp/voice.onnx')
except Exception:
    voice=None
for i,scene in enumerate(scenes):
    file=out/f'voice-{i}.wav'
    if voice:
        with wave.open(str(file),'wb') as wf: voice.synthesize_wav(scene['script'],wf)
    else:
        subprocess.run(['espeak-ng','-v','en-us','-s','151','-w',str(file),scene['script']],check=True)
    with wave.open(str(file),'rb') as wf: scene['seconds']=wf.getnframes()/wf.getframerate()
(out/'narration.json').write_text(json.dumps({'engine':'Piper neural TTS (Lessac)' if voice else 'eSpeak NG synthesized speech','scenes':scenes},indent=2))
print('Narration duration',sum(s['seconds'] for s in scenes))
