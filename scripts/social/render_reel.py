"""Render an original, silent educational quiz reel. No network or publishing."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
NAVY, YELLOW, WHITE, MUTED = '#101D3A', '#F5C542', '#FFFFFF', '#BFCBE0'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, size)

def wrapped(draw, text, y, size, color=WHITE, bold=False, width=880):
    f = font(size, bold)
    lines, line = [], ''
    for word in text.split():
        trial = (line + ' ' + word).strip()
        if draw.textlength(trial, font=f) > width and line:
            lines.append(line); line = word
        else:
            line = trial
    if line: lines.append(line)
    for line in lines:
        if draw.textlength(line, font=f) > width: raise ValueError('Word too wide')
        draw.text((100, y), line, font=f, fill=color)
        y += int(size * 1.36)
    return y

def validate(q):
    for key, limit in [('topic', 35), ('question', 150), ('explanation', 220)]:
        if not isinstance(q.get(key), str) or not 1 <= len(q[key]) <= limit: raise ValueError(key)
    opts = q.get('options')
    if not isinstance(opts, list) or len(opts) != 4 or any(not isinstance(s, str) or not 1 <= len(s) <= 40 for s in opts): raise ValueError('options')
    if type(q.get('answer')) is not int or not 0 <= q['answer'] < 4: raise ValueError('answer')

def slide(q, phase):
    im = Image.new('RGB', (W,H), NAVY); d = ImageDraw.Draw(im)
    d.rectangle((0,0,W,18),fill=YELLOW)
    d.text((100,240),'TAIYARI',font=font(64,True),fill=YELLOW)
    d.text((100,330),'RAILWAY EXAM PRACTICE',font=font(34,True),fill=MUTED)
    d.rounded_rectangle((100,430,980,530),radius=24,fill='#233454')
    d.text((130,456),q['topic'].upper(),font=font(36,True),fill=WHITE)
    if phase == 0:
        y=wrapped(d,q['question'],595,66,bold=True)+50
        for i, option in enumerate(q['options']):
            d.rounded_rectangle((100,y,980,y+115),radius=22,outline='#61718C',width=3)
            d.text((135,y+33),f'{"ABCD"[i]}. {option}',font=font(42),fill=WHITE)
            if d.textlength(f'{"ABCD"[i]}. {option}',font=font(42))>810: raise ValueError('Option too wide')
            y+=138
        if y>1510: raise ValueError('Question too tall')
    else:
        d.text((100,595),'CORRECT ANSWER',font=font(40,True),fill=MUTED)
        y=wrapped(d,f'{"ABCD"[q["answer"]]}. {q["options"][q["answer"]]}',690,78,YELLOW,True)+65
        d.line((100,y,980,y),fill='#61718C',width=3)
        y=wrapped(d,q['explanation'],y+65,54)
        if y>1510: raise ValueError('Explanation too tall')
    d.text((100,1580),'Think. Learn. Repeat.',font=font(40,True),fill=WHITE)
    d.text((100,1650),'taiyari.onrender.com',font=font(32),fill=MUTED)
    return im

def render(q, output):
    validate(q)
    output=Path(output).resolve(); output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(2): slide(q,i).save(Path(tmp)/f'{i}.png')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-framerate','30','-t','8','-i',f'{tmp}/0.png','-loop','1','-framerate','30','-t','10','-i',f'{tmp}/1.png','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[v]','-map','[v]','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart','-threads','2',str(output)],check=True)

if __name__ == '__main__':
    p=argparse.ArgumentParser(); p.add_argument('question_json'); p.add_argument('output'); a=p.parse_args()
    render(json.loads(Path(a.question_json).read_text()),a.output)
