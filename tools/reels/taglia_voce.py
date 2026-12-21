# Voce dei reel in una sola registrazione per video (più fluida): scarica in /tmp/voce/<nome>.full.mp3
# la frase intera di Gigi, copia qui i tempi delle parole ("words" di creative_get_flow_run_status)
# e gli indici delle parole dove comincia ogni scena; poi python3 tools/reels/taglia_voce.py.
# Taglia le pause troppo lunghe usando i tempi delle parole e divide la frase nelle scene.
import subprocess, sys
V='/home/user/hoop-Agent/tools/reels/voce'
takes = {
 'milioni': (1.22, [(0.202,1.04),(1.14,1.84),(1.893,2),(2.08,3.24),(3.34,3.44),(3.493,3.6),(3.64,3.76),(3.82,4),(4.096,4.64),(4.84,5.04),(5.18,5.68),
   (6.107,7.28),(7.36,7.44),(7.497,7.92),(7.947,8),(8.053,8.4),(8.48,8.96),
   (9.12,9.841),(10.08,10.32),(10.4,10.84),(10.88,11.44),
   (11.72,12),(12.064,12.48),(12.52,12.56),(12.624,13.04),(13.133,13.76),
   (14.24,14.72),(14.827,15.12),(15.28,15.76),(15.84,16.64),(16.68,16.8),(16.88,17.44),
   (17.733,18.56),(18.667,19.8),(19.886,20.68),(20.75,20.96),(21.04,21.76)], [11,17,21,26,32]),
 'finale': (1.15, [(0.28,0.64),(0.693,0.8),(0.912,2.16),(2.218,3.6),
   (3.72,3.84),(3.92,4.08),(4.14,4.32),(4.4,4.96),(5.067,5.36),(5.413,5.52),(5.616,6.44),
   (6.54,6.64),(6.747,7.2),(7.26,7.44),(7.497,8.16),(8.187,8.24),(8.32,8.96),
   (9.2,9.76),(9.853,10.321),(10.48,11.56),(11.59,11.68),(11.769,12.48)], [4,11,17]),
 'sedicenne': (1.15, [(0.23,0.56),(0.704,1.6),(1.68,2.56),(2.72,4.16),
   (4.32,4.96),(5.013,5.28),(5.307,5.44),(5.52,5.92),(6,6.08),(6.12,6.32),(6.384,7.12),
   (7.3,7.84),(7.904,8.4),(8.48,8.96),(9.16,10.32),
   (10.88,11.44),(11.573,12.24),(12.32,12.48),(12.533,12.88),(12.96,13.6),
   (13.947,14.8),(14.933,15.6),(15.726,16.72),(16.78,16.96),(17.022,17.68)], [4,11,15,20]),
 # eleven_v4, ritmo del narratore della storia di Luca (scelta dell'utente del 21/12/2026)
 'spiegazione': (1.08, [(0.08,0.24),(0.32,0.4),(0.48,0.64),(0.72,0.96),(1,1.04),(1.12,2),(2.08,2.16),(2.24,2.64),(2.72,2.88),(2.92,3.6),
   (3.68,3.84),(3.92,4.16),(4.24,4.56),(4.64,5.2),(5.24,5.28),(5.44,5.6),(5.76,5.92),(6,6.08),(6.16,7.2),(7.32,7.52),(7.56,8.16),(8.24,8.32),(8.4,9.04),(9.12,9.44),(9.52,9.68),(9.787,10),(10.08,10.4),(10.533,11.12),
   (11.2,11.68),(11.76,12.24),(12.32,12.4),(12.56,12.88),(13.04,13.68),
   (13.76,14.24),(14.28,14.32),(14.44,14.72),(14.8,14.96),(15.04,15.52),
   (15.6,16.08),(16.16,16.24),(16.32,16.96),(17.04,17.52),(17.68,17.84),(17.88,17.92),(18,18.32),(18.36,18.4),(18.48,19.28),
   (19.4,19.52),(19.6,20),(20.04,20.08),(20.16,20.56),(20.6,21.36),
   (21.4,21.68),(21.76,22.56),(22.8,23.2),(23.253,23.36),(23.64,24.16),(24.28,24.88)], [10,28,33,38,47,52]),
}
GAP, LEAD, TAIL = 0.22, 0.04, 0.12   # pausa massima tra due parole, margini
for name, (T, W, cuts) in takes.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    src = f'/tmp/voce/{name}.full.mp3'
    bounds = [0] + cuts + [len(W)]
    for k in range(len(bounds) - 1):
        ws = W[bounds[k]:bounds[k+1]]
        # pezzi da tenere: ogni parola, con le pause accorciate
        segs = []
        for i, (s, e) in enumerate(ws):
            a = s - LEAD if i == 0 else s - min(GAP / 2, (s - ws[i-1][1]) / 2)
            b = e + TAIL if i == len(ws) - 1 else e + min(GAP / 2, (ws[i+1][0] - e) / 2)
            segs.append((max(0, a), b))
        f = ''.join(f'[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[s{i}];' for i, (a, b) in enumerate(segs))
        f += ''.join(f'[s{i}]' for i in range(len(segs))) + f'concat=n={len(segs)}:v=0:a=1,silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.08,areverse,atempo={T},loudnorm=I=-14:TP=-1.5:LRA=7,afade=t=in:d=0.01,areverse,afade=t=in:d=0.03,areverse[o]'
        out = f'{V}/{name}-{k+1}.mp3'
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', src, '-filter_complex', f, '-map', '[o]', '-ac', '1', '-ar', '44100', '-b:a', '96k', out], check=True)
        d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout.strip()
        print(f'{name}-{k+1} {float(d):.2f}', end='  ')
    print()
