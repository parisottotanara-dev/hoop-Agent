import subprocess
def run(a): subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y']+a, check=True)
def ass(name, lines):
    h="""[Script Info]
PlayResX: 1080
PlayResY: 1920
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: C,Barlow Condensed ExtraBold,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,1,0,0,100,100,0,0,1,9,0,8,60,60,260,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    for s,e,t in lines:
        f=lambda x: f"0:00:{x:05.2f}"
        h+=f"Dialogue: 0,{f(s)},{f(e)},C,,0,0,0,,{{\\fad(80,0)\\t(0,120,\\fscx112\\fscy112)\\t(120,220,\\fscx100\\fscy100)}}{t}\n"
    open(name,'w').write(h)
Y='{\\1c&H32E6FF&}'; W='{\\1c&HFFFFFF&}'
FPS60="minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
segs=[]
def ai(src, ss, t, caps, name):
    ass(f'{name}.ass', caps)
    run(['-ss',str(ss),'-t',str(t),'-i',src,'-vf',f"scale=1080:1920,{FPS60},ass={name}.ass:fontsdir=fonts,format=yuv420p",'-r','60','-an','-c:v','libx264','-crf','18','-preset','fast',f'seg/{name}.mp4']); segs.append(f'seg/{name}.mp4')
def game(ss,t,name):
    run(['-ss',str(ss),'-t',str(t),'-i','/tmp/leone-gioco.mp4','-vf','scale=1080:1920,fps=60,format=yuv420p','-an','-c:v','libx264','-crf','18','-preset','fast',f'seg/{name}.mp4']); segs.append(f'seg/{name}.mp4')
ai('ride.mp4',0,1.6,[(0,1.6,'Sto giocando a\\N'+Y+'Hoop Agent'+W+'...')],'a')
game(0,4.9,'b')
ai('leone.mp4',0,2.3,[(0,2.3,'Il suo '+Y+'"gatto"'+W+':')],'c')
ai('leone.mp4',3.9,1.14,[(0,1.14,Y+'MIAO?')],'d')
ai('ride.mp4',2.2,2.84,[(0.3,2.84,'Tu cosa avresti\\N'+Y+'scelto?')],'e')
game(5.0,2.4,'f')
open('list.txt','w').write(''.join(f"file '{s}'\n" for s in segs))
run(['-f','concat','-safe','0','-i','list.txt','-c','copy','seg/v.mp4'])
# a=1.6, b=4.9 -> c starts 6.5, d at 8.8, e at 9.94, f at 12.78
run(['-i','seg/v.mp4','-i','sfx_leone.mp3','-i','sfx_ride.mp3','-filter_complex',
 '[1:a]adelay=8700|8700,volume=1.2[l];[2:a]adelay=10100|10100[r];[l][r]amix=inputs=2:normalize=0,apad,loudnorm=I=-16:TP=-1.5[a]',
 '-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart','leone-imprevisto.mp4'])
