#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""chatmap · mappa a grafo delle chat con Claude Code, sul modello di graphify.

Legge le trascrizioni delle sessioni di Claude Code (~/.claude/projects/*/*.jsonl) e per ogni
richiesta dell'utente ricava cosa ha chiesto, cosa è stato risposto, i commit, i file e le funzioni
toccate. Con le note scritte da Claude (passo semantico) aggiunge temi, decisioni e cose da fare.
Il risultato vive nel progetto (.claude/chatmap/) e sopravvive alla fine della sessione:
le sessioni future leggono la mappa invece di rileggere tutta la chat.

  chatmap.py update                  aggiorna la mappa (CHAT_MAP.md, graph.json, graph.html)
  chatmap.py query "playoff gara 7"  cerca e stampa solo il pezzo che serve, entro un budget
  chatmap.py explain R045            un nodo con tutti i suoi collegamenti
  chatmap.py path R012 playoff       il percorso più corto tra due nodi
  chatmap.py digest                  richieste ancora senza note, per il passo semantico
  chatmap.py annotate note.json      unisce le note scritte da Claude in notes.json
  chatmap.py stats                   numeri e confronto in token tra chat e mappa
  chatmap.py hook pre-compact|session-start   per gli hook di Claude Code

Solo libreria standard: nessuna installazione.
"""
import argparse
import bisect
import collections
import datetime as dt
import glob
import hashlib
import json
import math
import os
import random
import re
import subprocess
import sys
import unicodedata

VERSION = 1
COMMIT_SCHEMA = 2  # cambia quando cambia il modo di leggere i commit: quelli in cache vengono rifatti
HOME = os.path.expanduser('~')
SCRIPT = os.path.abspath(__file__)
SKILL_DIR = os.path.dirname(os.path.dirname(SCRIPT))
OUT_REL = os.path.join('.claude', 'chatmap')

# ------------------------------------------------------------------ utilità


def die(msg, code=1):
    print(msg, file=sys.stderr)
    sys.exit(code)


def tok(s):
    """Stima dei token: circa 4 caratteri l'uno."""
    return max(1, round(len(s or '') / 4))


def short(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'


def dmy(ts):
    return f'{ts[8:10]}/{ts[5:7]}/{ts[0:4]}' if ts and len(ts) >= 10 else '?'


def dm(ts):
    return f'{ts[8:10]}/{ts[5:7]}' if ts and len(ts) >= 10 else '?'


def epoch(s):
    try:
        return dt.datetime.fromisoformat((s or '').replace('Z', '+00:00')).timestamp()
    except ValueError:
        return None


def norm(s):
    s = unicodedata.normalize('NFKD', (s or '').lower())
    return ''.join(ch for ch in s if not unicodedata.combining(ch))


WORD = re.compile(r'[a-z0-9_$]+')
CAMEL = re.compile(r'(?<=[a-z0-9])(?=[A-Z])')
STOP = set('''il lo la i gli le un uno una di a da in con su per tra fra e ed o od che chi cui come cosa cose
quando dove perche mi ti ci vi si se non piu del dello della dei degli delle al allo alla ai agli alle dal dalla
nel nello nella nei negli nelle sul sulla sui sulle col coi questo questa questi queste quello quella quelli
quelle sono ho hai ha abbiamo avete hanno avevamo aveva avevo era erano essere stato stata fare fatto fatta
fai fa anche ancora poi gia solo tutto tutti tutta tutte ogni molto poco qui li la mio mia tuo tua suo sua
nostro the an of to and or on for with is are was were what how why when where which that this it its do
does did be been chat utente user claude mappa ricordami ricorda detto chiesto cosa'''.split())


def stem(w):
    return w[:6] if len(w) > 6 else w


def terms(s):
    s = CAMEL.sub(' ', s or '')
    return [stem(w) for w in WORD.findall(norm(s)) if w not in STOP and len(w) > 1]


# ------------------------------------------------------------- riservatezza
EMAIL = re.compile(r'(?<![\w.+-])[\w.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+')
SECRET = re.compile(r'\b(?:sk-(?:ant-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}'
                    r'|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,})\b')
PHONE = re.compile(r'\+\d{1,3}[\s.-]?\d{2,4}(?:[\s.-]?\d{2,4}){2,3}')


def redact(s):
    """La mappa finisce nel repository: via email, telefoni e chiavi."""
    if not s:
        return s
    s = EMAIL.sub('[email]', s)
    s = SECRET.sub('[chiave]', s)
    return PHONE.sub('[telefono]', s)


# ------------------------------------------------------------------ percorsi


def git_run(root, args, timeout=60):
    try:
        r = subprocess.run(['git', '-C', root] + args, capture_output=True, text=True,
                           timeout=timeout, errors='replace')
        return r.stdout if r.returncode == 0 else None
    except (OSError, subprocess.SubprocessError):
        return None


def find_root(arg=None):
    if arg:
        return os.path.abspath(arg)
    env = os.environ.get('CHATMAP_ROOT')
    if env and os.path.isdir(env):
        return os.path.abspath(env)
    # la skill dentro un progetto (<progetto>/.claude/skills/chatmap/...) lavora su quel progetto
    marker = os.sep + os.path.join('.claude', 'skills') + os.sep
    if marker in SCRIPT:
        cand = SCRIPT.split(marker)[0]
        if os.path.isdir(os.path.join(cand, '.git')):
            return cand
    top = git_run(os.getcwd(), ['rev-parse', '--show-toplevel'])
    if top and top.strip():
        return top.strip()
    env = os.environ.get('CLAUDE_PROJECT_DIR')
    if env and os.path.isdir(env):
        return env
    return os.getcwd()


def out_dir(root, arg=None):
    return os.path.abspath(arg) if arg else os.path.join(root, OUT_REL)


CFG_REL = os.path.join('.claude', 'chatmap.json')


def load_cfg(root):
    """Impostazioni del progetto in .claude/chatmap.json: "nome" da mostrare e, se la mappa è privata,
    {"privata": {"artifact": "<indirizzo>"}}. Il file va nel repository; la mappa no."""
    try:
        with open(os.path.join(root, CFG_REL), encoding='utf-8') as fh:
            cfg = json.load(fh)
        return cfg if isinstance(cfg, dict) else {}
    except (OSError, ValueError):
        return {}


def private_url(root):
    p = load_cfg(root).get('privata')
    return (p.get('artifact') or 'indirizzo non scritto') if isinstance(p, dict) else None


CM_REL = os.path.join('.claude', 'skills', 'chatmap', 'scripts', 'chatmap.py')
PRIV_MISSING = ("La mappa delle chat è privata e su questo computer non c'è ancora. Prima di tutto scaricala: "
                "con lo strumento per gli artifact che hai (il nome cambia da una sessione all'altra), url {url}, file mappa.json; poi "
                "`python3 {cm} privata --importa <file scaricato>`. "
                "Solo per ricominciare da zero, perdendo la storia, usa --fresh.")


def transcript_cwd(path):
    """La cartella di lavoro registrata nella trascrizione."""
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            for i, line in enumerate(fh):
                if '"cwd"' in line:
                    try:
                        c = json.loads(line).get('cwd')
                    except ValueError:
                        c = None
                    if c:
                        return c
                if i > 400:
                    break
    except OSError:
        pass
    return None


def find_transcripts(root, explicit=None, everything=False):
    """Trascrizioni del progetto: quelle avviate nella cartella del progetto, in una sua sottocartella
    o in una cartella che lo contiene (una sessione aperta in /home/user che lavora su /home/user/progetto)."""
    if explicit:
        return [p for p in explicit if os.path.isfile(p)]
    base = os.path.join(HOME, '.claude', 'projects')
    files = glob.glob(os.path.join(base, '*', '*.jsonl'))
    keep = []
    for f in files:
        if everything:
            keep.append(f)
            continue
        c = transcript_cwd(f)
        if not c:
            continue
        c = c.rstrip(os.sep)
        r = root.rstrip(os.sep)
        if c == r or r.startswith(c + os.sep) or c.startswith(r + os.sep):
            keep.append(f)
    return sorted(keep, key=lambda p: os.path.getmtime(p))


def repo_files(root):
    out = git_run(root, ['ls-files'])
    if out is not None:
        return set(l for l in out.splitlines() if l)
    found = set()
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if not d.startswith('.') and d != 'node_modules']
        for f in fn:
            found.add(os.path.relpath(os.path.join(dp, f), root))
    return found


def to_rel(path, root, files):
    if not path:
        return None
    path = os.path.normpath(path)
    if path.startswith(root + os.sep):
        rel = os.path.relpath(path, root)
        return rel if not files or rel in files else None
    best = None
    for f in files:
        if path == f or path.endswith(os.sep + f):
            if best is None or len(f) > len(best):
                best = f
    return best


# -------------------------------------------------- lettura delle trascrizioni
TAGBLOCK = re.compile(r'<(system-reminder|local-command-caveat|local-command-stdout|local-command-stderr|command-name|'
                      r'command-message|command-args|user-prompt-submit-hook|bash-input|bash-stdout|bash-stderr)\b[^>]*>'
                      r'.*?</\1>', re.S)
PASTE = re.compile(r'</?pasted_content[^>]*>')
UPLOAD = re.compile(r'@"?(/\S*?/uploads/[^"\s]+)"?')
CONFIRM = re.compile(r"^(s[i]|ok(ay)?|va bene|perfetto|ottimo|bene|fallo|procedi|continua|vai|pubblica(lo)?|confermo|"
                     r"d'accordo|esatto|grazie|yes|go ahead|do it)\b")


def user_content(c):
    if isinstance(c, str):
        return c, [], False
    txt, att, tool = [], [], False
    for b in c or []:
        ty = b.get('type')
        if ty == 'tool_result':
            tool = True
        elif ty == 'text':
            txt.append(b.get('text', ''))
        elif ty == 'image':
            att.append('immagine')
        elif ty == 'document':
            att.append('documento')
    return '\n'.join(txt), att, tool


def clean_user(text):
    raw = text or ''
    is_cmd = bool(re.search(r'<command-name>|<local-command-stdout>', raw))
    t = TAGBLOCK.sub(' ', raw)
    t = PASTE.sub('', t)
    att = []

    def up(m):
        name = os.path.basename(m.group(1))
        ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
        kind = ('video' if ext in ('mp4', 'mov', 'm4v', 'webm') else
                'immagine' if ext in ('png', 'jpg', 'jpeg', 'heic', 'gif', 'webp') else 'file')
        att.append(kind)
        return f'[{kind}]'

    t = UPLOAD.sub(up, t)
    t = re.sub(r'\[Image: [^\]]*\]', '', t)
    t = re.sub(r'[ \t]+\n', '\n', t)
    t = re.sub(r'\n{3,}', '\n\n', t).strip()
    return t, att, is_cmd


def is_confirm(t):
    s = norm(t).strip(' .!?\n')
    return len(s) <= 40 and bool(CONFIRM.match(s))


def load_rows(paths):
    seen, rows = set(), []
    for order, p in enumerate(paths):
        try:
            fh = open(p, encoding='utf-8', errors='replace')
        except OSError:
            continue
        with fh:
            for i, line in enumerate(fh):
                if '"user"' not in line and '"assistant"' not in line:
                    continue
                try:
                    o = json.loads(line)
                except ValueError:
                    continue
                if o.get('type') not in ('user', 'assistant') or o.get('isSidechain'):
                    continue
                u = o.get('uuid')
                if u:
                    if u in seen:
                        continue
                    seen.add(u)
                rows.append((o.get('timestamp') or '', order, i, o))
    rows.sort(key=lambda r: (r[0], r[1], r[2]))
    return [r[3] for r in rows]


def build_turns(rows):
    turns, cur = [], None
    for o in rows:
        msg = o.get('message') or {}
        if o['type'] == 'user':
            if o.get('isMeta') or o.get('isCompactSummary') or o.get('isVisibleInTranscriptOnly'):
                continue
            text, att, tool = user_content(msg.get('content'))
            if tool:
                continue
            t, att2, is_cmd = clean_user(text)
            if is_cmd and not t:
                continue
            if not t and not (att + att2):
                continue
            if t.startswith('[Request interrupted'):
                if cur:
                    cur['interrupted'] = True
                continue
            cur = {'uuid': o.get('uuid') or hashlib.sha1(t.encode()).hexdigest(), 'ts': o.get('timestamp', ''),
                   'session': (o.get('sessionId') or '')[:8], 'text': redact(t),
                   'attach': sorted(set(att + att2)), 'events': []}
            turns.append(cur)
        elif cur is not None:
            for b in msg.get('content') or []:
                ty = b.get('type')
                if ty == 'text' and (b.get('text') or '').strip():
                    cur['events'].append(('text', b['text']))
                elif ty == 'tool_use':
                    cur['events'].append(('tool', b.get('name', ''), b.get('input') or {}))
    return turns


COMMIT_RE = re.compile(r'\bcommit\b(?:(?!\n\s*\n).)*?\s-m\s+(["\'])(.+?)\1', re.S)
RUN_RE = re.compile(r'(?:^|[\s"\'(=])((?:tools|tests?|scripts|spec|bin)/[\w./-]+\.(?:js|mjs|cjs|ts|py|sh))')
WRITE_RES = [re.compile(r"open\(\s*['\"]([^'\"]+)['\"]\s*,\s*['\"][wa]"),
             re.compile(r"(?<![<>&\d])>>?\s*['\"]?([\w./-]+\.\w{1,12})\b"),
             re.compile(r"\bsed\s+-i\b[^\n;|&]*?((?:\s+[\w./-]+\.\w{1,12})+)\s*(?:$|[;&|\n])", re.M)]


def bash_writes(cmd, root, files):
    found = set()
    for rx in WRITE_RES:
        for m in rx.finditer(cmd):
            for piece in m.group(1).split():
                rel = to_rel(piece, root, files)
                if rel:
                    found.add(rel)
    return found


def summarize(turn, root, files):
    ev = turn.pop('events', [])
    texts = [e[1] for e in ev if e[0] == 'text']
    last_tool = max([i for i, e in enumerate(ev) if e[0] == 'tool'], default=-1)
    final = [e[1] for e in ev[last_tool + 1:] if e[0] == 'text'] or texts[-1:]
    turn['reply'] = redact('\n\n'.join(final).strip())[:6000]
    turn['chars'] = len(turn['text']) + sum(len(t) for t in texts)
    tools = collections.Counter(e[1] for e in ev if e[0] == 'tool')
    commits, runs, skills, writes = [], [], [], set()
    for e in ev:
        if e[0] != 'tool':
            continue
        name, inp = e[1], e[2]
        if name == 'Bash':
            cmd = inp.get('command', '') or ''
            for m in COMMIT_RE.finditer(cmd):
                subj = m.group(2).strip().split('\n')[0].strip()
                if subj and subj not in commits:
                    commits.append(redact(subj))
            for m in RUN_RE.finditer(cmd):
                p = m.group(1)
                if (not files or p in files) and p not in runs:
                    runs.append(p)
            writes |= bash_writes(cmd, root, files)
        elif name in ('Write', 'Edit', 'MultiEdit', 'NotebookEdit'):
            rel = to_rel(inp.get('file_path') or inp.get('notebook_path') or '', root, files)
            if rel:
                writes.add(rel)
        elif name == 'Skill':
            s = inp.get('skill')
            if s and s not in skills:
                skills.append(s)
    turn.update({'kind': 'conferma' if is_confirm(turn['text']) else 'richiesta',
                 'commits': commits, 'runs': runs, 'skills': skills, 'writes': sorted(writes),
                 'tools': dict(tools.most_common()), 'n_tools': sum(tools.values()),
                 'published': tools.get('Artifact', 0), 'sent_files': tools.get('SendUserFile', 0)})
    return turn


# ---------------------------------------------------------------- git e codice
HUNK = re.compile(r'^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@')
CODE_EXT = ('.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.rb', '.go', '.java', '.kt', '.swift',
            '.c', '.cc', '.cpp', '.h', '.cs', '.php', '.rs')
JS_TOP = [re.compile(r'^(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\('),
          re.compile(r'^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*='),
          re.compile(r'^(?:export\s+(?:default\s+)?)?class\s+([A-Za-z_$][\w$]*)'),
          re.compile(r'^(?:pub\s+)?(?:fn|func|def)\s+([A-Za-z_]\w*)')]
JS_OWNER = re.compile(r'^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\{\s*$'
                      r'|^Object\.assign\(\s*([A-Za-z_$][\w$.]*)\s*,\s*\{\s*$'
                      r'|^(?:export\s+)?class\s+([A-Za-z_$][\w$]*)')
JS_METHOD = re.compile(r'^ {2}(?:async\s+|static\s+|get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*\{')
PY_DEF = re.compile(r'^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(|^(\s*)class\s+([A-Za-z_]\w*)')
NOT_NAMES = {'if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'else', 'do', 'try', 'with'}


def find_defs(lines, path):
    """Righe dove inizia una funzione, un metodo o una costante. None segna codice libero."""
    defs = []
    if path.endswith('.py'):
        cls = None
        for i, l in enumerate(lines, 1):
            m = PY_DEF.match(l)
            if not m:
                if l and l[0] not in ' \t#' and l.strip():
                    cls = None
                    defs.append((i, None))
                continue
            if m.group(4):
                if not (m.group(3) or ''):
                    cls = m.group(4)
                    defs.append((i, cls))
            else:
                ind = len(m.group(1) or '')
                if ind == 0:
                    cls = None
                    defs.append((i, m.group(2)))
                elif ind == 4 and cls:
                    defs.append((i, f'{cls}.{m.group(2)}'))
        return defs
    owner = None
    for i, l in enumerate(lines, 1):
        if not l.strip():
            continue
        if l[0] in ' \t':
            if owner:
                m = JS_METHOD.match(l)
                if m and m.group(1) not in NOT_NAMES:
                    defs.append((i, f'{owner}.{m.group(1)}'))
            continue
        mo = JS_OWNER.match(l)
        if mo:
            owner = mo.group(1) or mo.group(2) or mo.group(3)
            defs.append((i, owner))
            continue
        owner = None
        if l.startswith(('}', ')', ']', '//', '/*', '*', '#')):
            continue
        for rx in JS_TOP:
            m = rx.match(l)
            if m:
                defs.append((i, m.group(1)))
                break
        else:
            defs.append((i, None))
    return defs


def enclosing(defs, keys, line):
    i = bisect.bisect_right(keys, line) - 1
    return defs[i][1] if i >= 0 else None


def analyze_commit(root, h):
    out = git_run(root, ['show', '--format=%cI%x09%s', '-U0', '--no-color', '--no-renames', h], timeout=120)
    if out is None:
        return None
    lines = out.splitlines()
    head = lines[0].split('\t', 1) if lines else ['', '']
    info = {'hash': h[:7], 'date': head[0], 'subject': redact(head[1] if len(head) > 1 else ''),
            'files': {}, 'symbols': {}, 'schema': COMMIT_SCHEMA}
    cur, in_header, ranges, created = None, False, collections.defaultdict(list), set()
    for ln in lines[1:]:
        if ln.startswith('diff --git '):
            in_header, cur = True, None
            continue
        if in_header:
            if ln.startswith('--- '):
                p = ln[4:].strip()
                if p == '/dev/null':
                    created.add('?')
                else:
                    info['files'].setdefault(p[2:] if p.startswith('a/') else p, 0)
            elif ln.startswith('+++ '):
                p = ln[4:].strip()
                cur = None if p == '/dev/null' else (p[2:] if p.startswith('b/') else p)
                if cur:
                    info['files'].setdefault(cur, 0)
                    if '?' in created:
                        created.discard('?')
                        created.add(cur)
            elif ln.startswith('@@'):
                in_header = False
        if not in_header:
            if ln.startswith('@@'):
                m = HUNK.match(ln)
                if m and cur:
                    ranges[cur].append((int(m.group(1)), int(m.group(2)) if m.group(2) is not None else 1))
            elif cur and ln[:1] in ('+', '-'):
                info['files'][cur] = info['files'].get(cur, 0) + 1
    info['created'] = sorted(created)
    for path, rs in ranges.items():
        if not path.endswith(CODE_EXT) or path in created:  # un file nuovo non "modifica" ogni sua funzione
            continue
        content = git_run(root, ['show', f'{h}:{path}'], timeout=60)
        if content is None:
            continue
        defs = [d for d in find_defs(content.splitlines(), path)]
        keys = [d[0] for d in defs]
        counts = collections.Counter()
        for start, cnt in rs:
            span = range(start, start + cnt) if cnt else [max(start, 1)]
            for line in span:
                name = enclosing(defs, keys, line)
                if name:
                    counts[name] += 1
        for name, n in counts.items():
            info['symbols'][f'{path}#{name}'] = n
    return info


def commit_index(root):
    out = git_run(root, ['log', '--all', '--format=%H%x09%cI%x09%s'])
    idx = collections.defaultdict(list)
    for line in (out or '').splitlines():
        parts = line.split('\t', 2)
        if len(parts) == 3:
            idx[redact(parts[2].strip())].append((parts[0], parts[1]))
    return idx


def pick_commit(cands, ts, ts_next):
    a = epoch(ts) or 0
    b = epoch(ts_next) if ts_next else None
    best, bd = None, None
    for h, iso in cands:
        e = epoch(iso)
        if e is None:
            continue
        inside = e >= a - 600 and (b is None or e <= b + 6 * 3600)
        d = abs(e - a) if inside else 1e12 + abs(e - a)
        if bd is None or d < bd:
            best, bd = h, d
    if bd is not None and bd < 1e12:
        return best
    return cands[0][0] if len(cands) == 1 else None


# ------------------------------------------------------------------ note
def load_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, encoding='utf-8') as fh:
            return json.load(fh)
    except ValueError as e:
        die(f'{path} non è un JSON valido: {e}')


def load_notes(out):
    n = load_json(os.path.join(out, 'notes.json'), {})
    for k, v in (('temi', {}), ('richieste', {}), ('decisioni', []), ('aperti', [])):
        n.setdefault(k, v)
    return n


def merge_notes(n, frag, known_ids=None):
    warn = []
    for tid, t in (frag.get('temi') or {}).items():
        n['temi'].setdefault(tid, {}).update({k: v for k, v in (t or {}).items() if v is not None})
    for rid, r in (frag.get('richieste') or {}).items():
        if known_ids is not None and rid not in known_ids:
            warn.append(f'richiesta sconosciuta: {rid}')
        n['richieste'].setdefault(rid, {}).update({k: v for k, v in (r or {}).items() if v is not None})
    for key, prefix in (('decisioni', 'D'), ('aperti', 'A')):
        items = n[key]
        by_id = {x.get('id'): x for x in items if x.get('id')}
        nums = [int(re.sub(r'\D', '', x['id']) or 0) for x in items if x.get('id')]
        nxt = max(nums or [0])
        same = lambda t: ' '.join((t or '').lower().split()).rstrip('.')
        texts = {same(x.get('testo')): x['id'] for x in items if x.get('id') and x.get('testo')}
        for x in frag.get(key) or []:
            x = dict(x)
            # stesse note unite due volte: la regola c'è già, non se ne crea un'altra
            if x.get('id') not in by_id and same(x.get('testo')) in texts:
                warn.append(f"già presente, non aggiunta: {texts[same(x['testo'])]}")
                continue
            if x.get('id') in by_id:
                by_id[x['id']].update({k: v for k, v in x.items() if v is not None})
            else:
                nxt += 1
                x['id'] = x.get('id') or f'{prefix}{nxt:02d}'
                items.append(x)
                by_id[x['id']] = x
                if x.get('testo'):
                    texts[same(x['testo'])] = x['id']
    for tid in {t for r in n['richieste'].values() for t in r.get('temi', [])} - set(n['temi']):
        warn.append(f'tema senza definizione: {tid}')
    return warn


# ------------------------------------------------------------------ grafo
class Graph:
    def __init__(self):
        self.nodes, self.edges, self._ek = {}, [], set()

    def node(self, nid, ntype, label, **kw):
        if nid not in self.nodes:
            self.nodes[nid] = {'id': nid, 'type': ntype, 'label': label, **kw}
        return self.nodes[nid]

    def edge(self, s, t, rel, tag='EXTRACTED', conf=1.0, **kw):
        if s not in self.nodes or t not in self.nodes or s == t:
            return
        k = (s, t, rel)
        if k in self._ek:
            return
        self._ek.add(k)
        self.edges.append({'source': s, 'target': t, 'relation': rel, 'tag': tag, 'confidence': round(conf, 2), **kw})

    def adjacency(self, skip_types=()):
        adj = collections.defaultdict(list)
        for e in self.edges:
            s, t = e['source'], e['target']
            if self.nodes[s]['type'] in skip_types or self.nodes[t]['type'] in skip_types:
                continue
            adj[s].append((t, e))
            adj[t].append((s, e))
        return adj


def auto_title(text):
    t = re.sub(r'\[(immagine|video|file)\]', '', text or '').strip()
    first = re.split(r'(?<=[.!?])\s|\n', t, maxsplit=1)[0] if t else ''
    return short(first or t or '(senza testo)', 80)


def plain(md):
    s = re.sub(r'`([^`]*)`', r'\1', md or '')
    s = re.sub(r'\*\*([^*]+)\*\*', r'\1', s)
    s = re.sub(r'^\s*(#+|[-*]|\d+\.)\s*', '', s, flags=re.M)
    s = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', s)
    return re.sub(r'\s+', ' ', s).strip()


def first_sentences(md, n=220):
    s = plain(md)
    out = ''
    for part in re.split(r'(?<=[.!?])\s', s):
        if len(out) + len(part) > n and out:
            break
        out = (out + ' ' + part).strip()
    return short(out, n)


def kw_pattern(kws):
    parts = [re.escape(norm(k).strip()) for k in kws if norm(k).strip()]
    return re.compile(r'\b(?:' + '|'.join(parts) + ')') if parts else None


def theme_scores(req, temi):
    """Temi riconosciuti dalle parole chiave (passo deterministico)."""
    fields = [(norm(req.get('text', '')), 2), (norm(' '.join(req.get('commits_subj', []))), 2),
              (norm(req.get('reply', '')[:1500]), 1)]
    out = {}
    for tid, t in temi.items():
        rx = t.get('_rx')
        if rx is None:
            continue
        s = sum(len(rx.findall(txt)) * w for txt, w in fields)
        if s:
            out[tid] = s
    return out


def louvain(nodes, wedges, seed=7):
    """Comunità per modularità (Louvain), in Python puro."""
    rnd = random.Random(seed)
    graph = {n: {} for n in nodes}
    for (a, b), w in wedges.items():
        if a not in graph or b not in graph or w <= 0:
            continue
        graph[a][b] = graph[a].get(b, 0) + w
        graph[b][a] = graph[b].get(a, 0) + w
    members = {n: [n] for n in nodes}
    for _ in range(10):
        m2 = sum(w for n in graph for w in graph[n].values())
        if m2 == 0:
            break
        k = {n: sum(graph[n].values()) for n in graph}
        comm = {n: n for n in graph}
        tot = dict(k)
        order = sorted(graph)
        improved, moved, passes = False, True, 0
        while moved and passes < 30:
            moved, passes = False, passes + 1
            rnd.shuffle(order)
            for n in order:
                cn = comm[n]
                wc = collections.defaultdict(float)
                for m, w in graph[n].items():
                    if m != n:
                        wc[comm[m]] += w
                tot[cn] -= k[n]
                best, best_gain = cn, wc.get(cn, 0) - tot[cn] * k[n] / m2
                for c, w in wc.items():
                    gain = w - tot[c] * k[n] / m2
                    if gain > best_gain + 1e-12:
                        best, best_gain = c, gain
                tot[best] += k[n]
                if best != cn:
                    comm[n], moved, improved = best, True, True
        if not improved:
            break
        new_members = collections.defaultdict(list)
        for n, c in comm.items():
            new_members[c].extend(members[n])
        new_graph = {c: collections.defaultdict(float) for c in new_members}
        for n, nb in graph.items():
            for m, w in nb.items():
                new_graph[comm[n]][comm[m]] += w
        graph, members = {c: dict(v) for c, v in new_graph.items()}, dict(new_members)
    res = {}
    for c, mem in members.items():
        for n in mem:
            res[n] = c
    return res


def build_graph(reqs, commits, notes):
    G = Graph()
    temi = notes['temi']
    for tid, t in temi.items():
        t['_rx'] = kw_pattern(t.get('kw') or [t.get('label', tid)])
    rnotes = notes['richieste']
    n_req = max(1, sum(1 for r in reqs if r['kind'] == 'richiesta'))

    for tid, t in temi.items():
        G.node(f'T:{tid}', 'tema', t.get('label', tid), desc=t.get('desc', ''), kw=t.get('kw', []))

    # ogni richiesta con le conferme che la seguono ("Sì fallo", "Continua", "Pubblica"): spesso il lavoro
    # finisce lì, per esempio dopo un'interruzione
    groups, owner = [], {}
    for r in reqs:
        if r['kind'] == 'conferma' and groups:
            groups[-1][1].append(r)
            owner[r['id']] = groups[-1][0]['id']
        else:
            groups.append([r, []])
    eff = {}
    for main, confs in groups:
        allr = [main] + confs
        hashes = [h for x in allr for h in x.get('commit_hashes', [])]
        syms = collections.Counter()
        for x in allr:
            for k, v in (x.get('symbols') or {}).items():
                syms[k] += v
        replies = [x.get('reply', '') for x in allr if (x.get('reply') or '').strip()]
        eff[main['id']] = {'commit_hashes': list(dict.fromkeys(hashes)), 'symbols': dict(syms),
                           'writes': sorted({w for x in allr for w in x.get('writes', [])}),
                           'runs': list(dict.fromkeys(p for x in allr for p in x.get('runs', []))),
                           'commits': list(dict.fromkeys(c for x in allr for c in x.get('commits', []))),
                           'reply': replies[-1] if replies else ''}
    prev_main = None
    for r0 in reqs:
        r = {**r0, **eff[r0['id']]} if r0['id'] in eff else {**r0, 'commit_hashes': [], 'symbols': {}, 'writes': [], 'runs': []}
        rn = rnotes.get(r['id'], {})
        title = rn.get('titolo') or auto_title(r['text'])
        node = G.node(r['id'], r['kind'], title, ts=r['ts'], date=r['ts'][:10], session=r.get('session', ''),
                      text=r['text'], reply=r.get('reply', ''), esito=rn.get('esito') or first_sentences(r.get('reply', ''), 260),
                      stato=rn.get('stato') or ('fatto' if r.get('commit_hashes') else 'discusso'),
                      attach=r.get('attach', []), interrupted=r.get('interrupted', False),
                      commits=[commits[h]['hash'] + ' ' + commits[h]['subject'] for h in r.get('commit_hashes', []) if h in commits]
                      or r.get('commits', []), runs=r.get('runs', []), skills=r.get('skills', []),
                      annotated=bool(rn.get('titolo')))
        if r['id'] in owner:
            G.edge(r['id'], owner[r['id']], 'conferma', 'EXTRACTED', 1.0)
            continue
        prev_main = r['id']
        # commit, file e funzioni (dalla storia git: EXTRACTED)
        files = collections.Counter()
        for h in r.get('commit_hashes', []):
            c = commits.get(h)
            if not c:
                continue
            cid = 'C:' + c['hash']
            G.node(cid, 'commit', c['subject'], date=c['date'][:10], files=list(c['files']))
            G.edge(r['id'], cid, 'commit', 'EXTRACTED', 1.0)
            for f, n in c['files'].items():
                files[f] += n
                G.node('F:' + f, 'file', f)
                G.edge(cid, 'F:' + f, 'cambia', 'EXTRACTED', 1.0)
        for f in r.get('writes', []):
            files.setdefault(f, 0)
        for f, n in files.items():
            G.node('F:' + f, 'file', f)
            G.edge(r['id'], 'F:' + f, 'modifica', 'EXTRACTED', 1.0, lines=n)
        syms = sorted(r.get('symbols', {}).items(), key=lambda kv: -kv[1])
        node['n_symbols'] = len(syms)
        for sid, n in syms[:30]:
            path, name = sid.split('#', 1)
            G.node('S:' + sid, 'funzione', name, file=path)
            G.node('F:' + path, 'file', path)
            G.edge('S:' + sid, 'F:' + path, 'sta_in', 'EXTRACTED', 1.0)
            G.edge(r['id'], 'S:' + sid, 'modifica', 'EXTRACTED', 1.0, lines=n)
        for p in r.get('runs', []):
            G.node('F:' + p, 'file', p)
            G.edge(r['id'], 'F:' + p, 'verificata_con', 'EXTRACTED', 1.0)
        # temi: dalle note (semantico) o dalle parole chiave
        explicit = [t for t in rn.get('temi', []) if f'T:{t}' in G.nodes]
        for t in explicit:
            G.edge(r['id'], f'T:{t}', 'riguarda', 'INFERRED', 0.9, via='note')
        r['commits_subj'] = [commits[h]['subject'] for h in r.get('commit_hashes', []) if h in commits] or r.get('commits', [])
        for t, s in sorted(theme_scores(r, temi).items(), key=lambda kv: -kv[1]):
            if t in explicit or (explicit and s < 6):
                continue
            if s >= 3:
                G.edge(r['id'], f'T:{t}', 'riguarda', 'INFERRED', min(0.85, 0.35 + 0.08 * s), via='parole chiave')
            elif not explicit:
                G.edge(r['id'], f'T:{t}', 'riguarda', 'AMBIGUOUS', 0.3, via='parole chiave')
        for other in rn.get('corregge', []) or []:
            G.edge(r['id'], other, 'corregge', 'INFERRED', 0.9, via='note')
        for other in rn.get('riprende', []) or []:
            G.edge(r['id'], other, 'riprende', 'INFERRED', 0.8, via='note')

    for d in notes['decisioni']:
        did = 'D:' + d['id']
        G.node(did, 'decisione', d.get('testo', ''), stato=d.get('stato', 'attiva'), da=d.get('da'),
               perche=d.get('perche', ''))
        if d.get('da'):
            G.edge(did, d['da'], 'decisa_in', 'INFERRED', 0.95, via='note')
        for t in d.get('temi', []):
            G.edge(did, f'T:{t}', 'riguarda', 'INFERRED', 0.9, via='note')
    for d in notes['decisioni']:
        if d.get('sostituisce'):
            G.edge('D:' + d['id'], 'D:' + d['sostituisce'], 'sostituisce', 'INFERRED', 0.9, via='note')
    for a in notes['aperti']:
        aid = 'A:' + a['id']
        G.node(aid, 'da_fare', a.get('testo', ''), stato=a.get('stato', 'aperto'), da=a.get('da'))
        if a.get('da'):
            G.edge(aid, a['da'], 'nata_da', 'INFERRED', 0.9, via='note')
        for t in a.get('temi', []):
            G.edge(aid, f'T:{t}', 'riguarda', 'INFERRED', 0.9, via='note')

    # nodi centrali che legano tutto (file usati ovunque, funzioni toccate sempre): fuori dalle comunità
    req_touch = collections.Counter()
    for e in G.edges:
        if G.nodes[e['source']]['type'] in ('richiesta', 'conferma') and G.nodes[e['target']]['type'] in ('file', 'funzione'):
            req_touch[e['target']] += 1
    hubs = {n for n, c in req_touch.items() if n_req >= 8 and c > 0.3 * n_req}
    for n in hubs:
        G.nodes[n]['hub'] = True
    for t in temi.values():
        t.pop('_rx', None)

    # comunità
    weights = collections.defaultdict(float)
    for e in G.edges:
        s, t = e['source'], e['target']
        ts_, tt = G.nodes[s]['type'], G.nodes[t]['type']
        if s in hubs or t in hubs or 'commit' in (ts_, tt) or 'file' in (ts_, tt):
            continue
        w = e['confidence'] * (2.0 if e['relation'] in ('riguarda', 'corregge', 'decisa_in', 'conferma', 'riprende') else 1.0)
        if 'funzione' in (ts_, tt):
            w = 1.0 / math.log(2 + req_touch.get(t if tt == 'funzione' else s, 1))
        weights[tuple(sorted((s, t)))] += w
    cnodes = sorted({n for k in weights for n in k})
    comm = louvain(cnodes, weights)
    groups = collections.defaultdict(list)
    for n, c in comm.items():
        groups[c].append(n)
    ranked = sorted(groups.values(), key=lambda m: (-sum(1 for x in m if G.nodes[x]['type'] == 'richiesta'), min(m)))
    for i, mem in enumerate(ranked, 1):
        for n in mem:
            G.nodes[n]['community'] = i
    adj = G.adjacency()
    for n, node in G.nodes.items():
        if 'community' not in node:
            votes = collections.Counter(G.nodes[m].get('community') for m, _ in adj.get(n, []) if G.nodes[m].get('community'))
            if votes:
                node['community'] = votes.most_common(1)[0][0]
    for n, node in G.nodes.items():
        node['degree'] = len(adj.get(n, []))
        node['n_req'] = len({m for m, _ in adj.get(n, []) if G.nodes[m]['type'] in ('richiesta', 'conferma')})
    return G, hubs


def community_info(G):
    groups = collections.defaultdict(list)
    for n, node in G.nodes.items():
        if node.get('community'):
            groups[node['community']].append(n)
    info = []
    for cid, mem in sorted(groups.items()):
        reqs = sorted([m for m in mem if G.nodes[m]['type'] == 'richiesta'], key=lambda x: G.nodes[x].get('ts', ''))
        if not reqs:
            continue
        theme_votes = collections.Counter()
        for e in G.edges:
            if e['relation'] == 'riguarda' and e['source'] in reqs and e['tag'] != 'AMBIGUOUS':
                theme_votes[e['target']] += e['confidence']
        themes = [t for t, _ in theme_votes.most_common(3)]
        syms = collections.Counter()
        for e in G.edges:
            if e['source'] in reqs and G.nodes[e['target']]['type'] == 'funzione' and not G.nodes[e['target']].get('hub'):
                syms[e['target']] += 1
        if themes:
            name = ' · '.join(G.nodes[t]['label'] for t in themes[:2])
        elif syms:
            name = ', '.join(G.nodes[s]['label'] for s, _ in syms.most_common(2))
        else:
            name = G.nodes[reqs[0]]['label']
        info.append({'id': cid, 'name': name, 'requests': reqs, 'themes': themes,
                     'symbols': [s for s, _ in syms.most_common(6)]})
    info.sort(key=lambda c: -len(c['requests']))
    return info


def god_nodes(G, k=8):
    cand = [n for n, d in G.nodes.items() if d['type'] in ('tema', 'funzione', 'file', 'decisione')]
    cand.sort(key=lambda n: (-G.nodes[n]['n_req'], -G.nodes[n]['degree'], n))
    return cand[:k]


def surprising(G, k=5):
    adj = G.adjacency()
    out = []
    for n, d in G.nodes.items():
        if d['type'] not in ('funzione', 'tema', 'decisione') or d.get('hub'):
            continue
        rq = [m for m, _ in adj.get(n, []) if G.nodes[m]['type'] == 'richiesta']
        comms = collections.defaultdict(list)
        for m in rq:
            if G.nodes[m].get('community'):
                comms[G.nodes[m]['community']].append(m)
        if len(comms) < 2:
            continue
        times = sorted(G.nodes[m]['ts'] for m in rq)
        span = ((epoch(times[-1]) or 0) - (epoch(times[0]) or 0)) / 86400
        score = (len(comms) - 1) * (1 + span / 10) / math.log2(2 + len(rq))
        out.append((score, n, dict(comms)))
    out.sort(key=lambda x: -x[0])
    return out[:k]


# ------------------------------------------------------------------ uscite
def report(G, hubs, notes, meta, comms):
    rq = sorted([n for n, d in G.nodes.items() if d['type'] in ('richiesta', 'conferma')], key=lambda n: G.nodes[n]['ts'])
    main = [n for n in rq if G.nodes[n]['type'] == 'richiesta']
    first, last = (G.nodes[rq[0]]['ts'], G.nodes[rq[-1]]['ts']) if rq else ('', '')
    L = []
    L.append(f"# Mappa della chat · {meta.get('nome') or meta['project']}")
    L.append('')
    L.append(f"Aggiornata il {dmy(meta['updated'])} · {len(main)} richieste (+{len(rq) - len(main)} conferme) in "
             f"{len(meta['sessions'])} sessioni, dal {dmy(first)} al {dmy(last)} · {meta['n_commits']} commit.")
    if meta.get('chat_tokens'):
        L.append(f"La chat originale pesa circa {meta['chat_tokens']:,} token di solo testo "
                 f"({meta['transcript_tokens']:,} con gli strumenti); questa pagina circa __MAPTOK__.".replace(',', '.'))
    L.append('')
    L.append('Come usarla: leggi questa pagina all\'inizio, poi cerca solo quello che serve:')
    L.append('`python3 .claude/skills/chatmap/scripts/chatmap.py query "parole"` · `explain R012` · `path R012 R040`.')
    L.append('Etichette: EXTRACTED = scritto nella chat o nella storia git · INFERRED = dedotto (con fiducia) · AMBIGUOUS = incerto.')
    unannotated = [n for n in main if not G.nodes[n].get('annotated')]
    if unannotated:
        L.append(f'Da annotare: {len(unannotated)} richieste senza titolo né temi (`chatmap.py digest`).')
    # regole
    dec = [d for d in notes['decisioni'] if d.get('stato', 'attiva') == 'attiva']
    L.append('')
    L.append('## Regole e decisioni dell\'utente (valgono ancora)')
    if dec:
        for d in dec:
            src = G.nodes.get(d.get('da'), {})
            L.append(f"- **{d['id']}** {d.get('testo', '')}" + (f" ({d['da']}, {dm(src.get('ts', ''))})" if src else ''))
    else:
        L.append('- Nessuna registrata: fai il passo semantico (vedi SKILL.md).')
    old = [d for d in notes['decisioni'] if d.get('stato', 'attiva') != 'attiva']
    if old:
        L.append('- Superate: ' + '; '.join(f"{d['id']} {short(d.get('testo', ''), 60)}" for d in old))
    todo = [a for a in notes['aperti'] if a.get('stato', 'aperto') == 'aperto']
    L.append('')
    L.append('## Cose rimaste da fare')
    L.extend([f"- **{a['id']}** {a.get('testo', '')}" + (f" (da {a['da']})" if a.get('da') else '') for a in todo] or ['- Nessuna registrata.'])
    # temi
    L.append('')
    L.append('## Temi (comunità del grafo)')
    for c in comms[:14]:
        reqs = [r for r in c['requests']]
        L.append(f"### {c['id']}. {c['name']} · {len(reqs)} richieste")
        for r in reqs[-8:]:
            d = G.nodes[r]
            L.append(f"- {r} {dm(d['ts'])} {short(d['label'], 90)} [{d['stato']}]")
        if len(reqs) > 8:
            L.append(f"- … e altre {len(reqs) - 8}: " + ', '.join(reqs[:-8]))
        if c['symbols']:
            L.append('  Codice: ' + ', '.join(G.nodes[s]['label'] for s in c['symbols']))
    # nodi centrali
    L.append('')
    L.append('## Nodi centrali')
    gods = god_nodes(G, 16)
    for n in [x for x in gods if not G.nodes[x].get('hub')][:8]:
        d = G.nodes[n]
        L.append(f"- {d['type']} **{short(d['label'], 60)}** · {d['n_req']} richieste")
    hub_list = [G.nodes[x]['label'] for x in sorted(hubs, key=lambda x: -G.nodes[x]['n_req'])]
    if hub_list:
        L.append('- Toccati quasi sempre (fuori dalle comunità): ' + ', '.join(hub_list[:8]))
    sur = surprising(G)
    if sur:
        L.append('')
        L.append('## Collegamenti sorprendenti')
        cname = {c['id']: c['name'] for c in comms}
        for score, n, cm in sur:
            d = G.nodes[n]
            parts = [f"«{cname.get(c, c)}» ({', '.join(sorted(v)[:3])})" for c, v in list(cm.items())[:3]]
            L.append(f"- {d['type']} **{short(d['label'], 50)}** unisce " + ' e '.join(parts))
    # ultime richieste
    L.append('')
    L.append('## Ultime richieste')
    for r in rq[-15:]:
        d = G.nodes[r]
        if d['type'] == 'conferma':
            continue
        L.append(f"- {r} {dm(d['ts'])} {short(d['label'], 80)} → {short(d['esito'], 110)}")
    # domande
    L.append('')
    L.append('## Domande suggerite')
    qs = []
    for c in comms[:3]:
        if c['themes']:
            lab = G.nodes[c['themes'][0]]['label']
            qs.append(f'`query "{lab}"` (com\'è fatto e cosa è cambiato nel tempo)')
    for d in dec[:2]:
        qs.append(f"`explain {d['id']}` (da dove viene questa regola)")
    gods = [n for n in god_nodes(G) if G.nodes[n]['type'] == 'funzione' and not G.nodes[n].get('hub')][:1]
    if gods:
        qs.append(f'`explain "{G.nodes[gods[0]]["label"]}"` (tutte le richieste che hanno toccato questa funzione)')
    if todo:
        qs.append('`query "da fare"` (cosa resta aperto)')
    L.extend('- ' + q for q in qs[:6])
    return '\n'.join(L) + '\n'


def page_title(meta):
    return f"Mappa chat {meta['nome']}" if meta.get('nome') else f"Mappa della chat · {meta['project']}"


def view_data(G, meta, comms):
    nodes = []
    for n, d in G.nodes.items():
        item = {'id': n, 'type': d['type'], 'label': d['label'], 'c': d.get('community', 0), 'deg': d['degree'],
                'hub': bool(d.get('hub'))}
        if d['type'] in ('richiesta', 'conferma'):
            item.update({'date': d.get('date'), 'text': short(d['text'], 700), 'esito': short(d.get('esito', ''), 400),
                         'stato': d.get('stato'), 'commits': d.get('commits', [])[:4]})
        elif d['type'] == 'tema':
            item['text'] = d.get('desc', '')
        elif d['type'] == 'funzione':
            item['text'] = d.get('file', '')
        elif d['type'] in ('decisione', 'da_fare'):
            item['text'] = d.get('perche', '') or ''
            item['stato'] = d.get('stato')
        nodes.append(item)
    edges = [[e['source'], e['target'], e['relation'], e['tag']] for e in G.edges]
    return {'project': meta['project'], 'title': page_title(meta), 'updated': meta['updated'], 'nodes': nodes,
            'edges': edges, 'communities': {c['id']: c['name'] for c in comms}}


def fill_page(data, embed=True):
    tpl_path = os.path.join(SKILL_DIR, 'assets', 'graph_template.html')
    try:
        with open(tpl_path, encoding='utf-8') as fh:
            tpl = fh.read()
    except OSError:
        return None
    page = tpl.replace('__TITLE__', data['title'].replace('&', '&amp;').replace('<', '&lt;'))
    if embed:
        return page.replace('/*__DATA__*/null', json.dumps(data, ensure_ascii=False).replace('</', '<\\/'))
    # pagina per un artifact: i dati stanno accanto (grafo.json), la cornice html/head/body la mette chi pubblica
    page = re.sub(r'(?i)<!doctype[^>]*>|</?html[^>]*>|</?head>|</?body>|<meta charset[^>]*>|<meta name="viewport"[^>]*>', '', page)
    return re.sub(r'\n{2,}', '\n', page).strip() + '\n'


def html_page(G, meta, comms):
    return fill_page(view_data(G, meta, comms))


# ------------------------------------------------------------------ comandi
def signature(paths, out):
    parts = []
    for p in paths + [os.path.join(out, 'notes.json'), SCRIPT]:
        try:
            st = os.stat(p)
            parts.append(f'{p}:{st.st_size}:{int(st.st_mtime)}')
        except OSError:
            parts.append(f'{p}:-')
    return hashlib.sha1('|'.join(parts).encode()).hexdigest()


def cmd_update(a):
    root = find_root(a.root)
    out = out_dir(root, a.out)
    gpath = os.path.join(out, 'graph.json')
    url = private_url(root)
    if url and not a.fresh and not os.path.exists(gpath):
        # mai costruire una mappa parziale che poi, ripubblicata, cancellerebbe quella privata
        if not a.quiet:
            print(PRIV_MISSING.format(url=url, cm=CM_REL), file=sys.stderr)
        return 3
    os.makedirs(out, exist_ok=True)
    paths = find_transcripts(root, a.transcript, a.all_transcripts)
    old = {} if a.fresh else load_json(gpath, {})
    sig = signature(paths, out)
    if not a.force and old.get('meta', {}).get('signature') == sig:
        if not a.quiet:
            print('La mappa è già aggiornata (nessuna novità nelle trascrizioni né nelle note).')
        return 0
    files = repo_files(root)
    turns = [summarize(t, root, files) for t in build_turns(load_rows(paths))]
    # unione con quanto già in mappa: le sessioni vecchie non sono più su disco
    by_uuid = {r['uuid']: r for r in old.get('requests', [])}
    nums = [int(r['id'][1:]) for r in by_uuid.values() if r.get('id', '')[1:].isdigit()]
    nxt = max(nums or [0])
    added, changed = 0, 0
    for t in sorted(turns, key=lambda x: x['ts']):
        prev = by_uuid.get(t['uuid'])
        if prev:
            t['id'] = prev['id']
            t['commit_hashes'] = [h for h in prev.get('commit_hashes', [])]
            t['symbols'] = prev.get('symbols', {})
            if any(prev.get(k) != t.get(k) for k in ('reply', 'commits', 'writes', 'interrupted')):
                changed += 1
            by_uuid[t['uuid']] = {**prev, **t}
        else:
            nxt += 1
            t['id'] = f'R{nxt:03d}'
            by_uuid[t['uuid']] = t
            added += 1
    reqs = sorted(by_uuid.values(), key=lambda r: (r['ts'], r['id']))
    # storia git: hash dei commit, file e funzioni cambiate
    commits = old.get('commits', {})
    if not a.no_git and git_run(root, ['rev-parse', 'HEAD']):
        idx = commit_index(root)
        for i, r in enumerate(reqs):
            nxt_ts = reqs[i + 1]['ts'] if i + 1 < len(reqs) else None
            hashes = list(r.get('commit_hashes') or [])
            for subj in r.get('commits', []):
                h = pick_commit(idx.get(subj, []), r['ts'], nxt_ts)
                if h and h not in hashes:
                    hashes.append(h)
            r['commit_hashes'] = hashes
            for h in hashes:
                if h not in commits or commits[h].get('schema') != COMMIT_SCHEMA:
                    info = analyze_commit(root, h)
                    if info:
                        commits[h] = info
            syms = collections.Counter()
            for h in hashes:
                for s, n in (commits.get(h) or {}).get('symbols', {}).items():
                    syms[s] += n
            r['symbols'] = dict(syms)
    notes = load_notes(out)
    known = {r['id'] for r in reqs}
    for rid in list(notes['richieste']):
        if rid not in known:
            print(f'attenzione: notes.json parla di {rid}, che non è nella mappa', file=sys.stderr)
    G, hubs = build_graph(reqs, commits, notes)
    comms = community_info(G)
    sessions = sorted({r.get('session', '') for r in reqs if r.get('session')})
    chat_chars = sum(r.get('chars') or (len(r.get('text', '')) + len(r.get('reply', ''))) for r in reqs)
    tr_bytes = sum(os.path.getsize(p) for p in paths if os.path.exists(p))
    prev_meta = old.get('meta', {})
    meta = {'version': VERSION, 'project': os.path.basename(root.rstrip(os.sep)),
            'updated': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
            'signature': sig, 'sessions': sessions,
            'sources': sorted(set(prev_meta.get('sources', [])) |
                              {os.path.join(os.path.basename(os.path.dirname(p)), os.path.basename(p)) for p in paths}),
            'n_requests': len(reqs), 'n_commits': len({h for r in reqs for h in r.get('commit_hashes', [])}),
            'chat_tokens': max(prev_meta.get('chat_tokens', 0), round(chat_chars / 4)),
            'transcript_tokens': max(prev_meta.get('transcript_tokens', 0), round(tr_bytes / 4)),
            'hubs': sorted(hubs)}
    if load_cfg(root).get('nome'):
        meta['nome'] = load_cfg(root)['nome']
    rep = report(G, hubs, notes, meta, comms)
    meta['map_tokens'] = tok(rep)
    rep = rep.replace('__MAPTOK__', f"{meta['map_tokens']:,}".replace(',', '.'))
    graph = {'meta': meta, 'requests': reqs, 'commits': commits,
             'nodes': list(G.nodes.values()), 'edges': G.edges,
             'communities': [{k: v for k, v in c.items()} for c in comms]}
    with open(gpath, 'w', encoding='utf-8') as fh:
        json.dump(graph, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(out, 'CHAT_MAP.md'), 'w', encoding='utf-8') as fh:
        fh.write(rep)
    if not a.no_html:
        page = html_page(G, meta, comms)
        if page:
            with open(os.path.join(out, 'graph.html'), 'w', encoding='utf-8') as fh:
                fh.write(page)
    if not a.quiet:
        un = sum(1 for r in reqs if r['kind'] == 'richiesta' and not notes['richieste'].get(r['id'], {}).get('titolo'))
        print(f"Mappa aggiornata in {os.path.relpath(out, os.getcwd())}: {len(reqs)} richieste (+{added} nuove, "
              f"{changed} cambiate), {len(G.nodes)} nodi, {len(G.edges)} collegamenti, {len(comms)} temi.")
        print(f"Chat ~{meta['chat_tokens']:,} token di testo ({meta['transcript_tokens']:,} con gli strumenti) → "
              f"CHAT_MAP.md ~{meta['map_tokens']:,} token.".replace(',', '.'))
        if un:
            print(f'{un} richieste senza note: lancia `digest` e fai il passo semantico.')
    return 0


def load_graph(a):
    root = find_root(a.root)
    out = out_dir(root, a.out)
    g = load_json(os.path.join(out, 'graph.json'), None)
    if not g:
        die('Nessuna mappa ancora: lancia prima `chatmap.py update`.', 2)
    G = Graph()
    for n in g['nodes']:
        G.nodes[n['id']] = n
    for e in g['edges']:
        G.edges.append(e)
    return g, G, out


def cmd_digest(a):
    root = find_root(a.root)
    out = out_dir(root, a.out)
    g = load_json(os.path.join(out, 'graph.json'), None)
    if not g:
        die('Nessuna mappa ancora: lancia prima `chatmap.py update`.', 2)
    notes = load_notes(out)
    reqs = g['requests']
    if a.ids:
        want = set()
        for part in a.ids.split(','):
            part = part.strip()
            if '-' in part:
                x, y = part.split('-', 1)
                want |= {f'R{i:03d}' for i in range(int(x.strip('R')), int(y.strip('R')) + 1)}
            elif part:
                want.add(part)
        sel = [r for r in reqs if r['id'] in want]
    elif a.all:
        sel = list(reqs)
    else:
        sel = [r for r in reqs if not notes['richieste'].get(r['id'], {}).get('titolo')]
    sel = sel[:a.limit]
    if not sel:
        print('Tutte le richieste hanno già le note.')
        return 0
    commits = g.get('commits', {})
    print(f'# Digest per il passo semantico · {len(sel)} richieste')
    print('Temi già definiti: ' + (', '.join(f'{k} ({v.get("label", k)})' for k, v in notes['temi'].items()) or 'nessuno'))
    print('Decisioni già registrate: ' + (', '.join(d['id'] for d in notes['decisioni']) or 'nessuna'))
    print()
    for r in sel:
        subj = [commits[h]['subject'] for h in r.get('commit_hashes', []) if h in commits] or r.get('commits', [])
        files = sorted({f for h in r.get('commit_hashes', []) for f in (commits.get(h) or {}).get('files', {})} | set(r.get('writes', [])))
        syms = [s.split('#', 1)[1] for s, _ in sorted(r.get('symbols', {}).items(), key=lambda kv: -kv[1])[:10]]
        print(f"## {r['id']} · {dmy(r['ts'])} · {r['kind']}" + (' · interrotta' if r.get('interrupted') else ''))
        print('Chiesto: ' + short(r['text'], a.chars))
        if r.get('reply'):
            print('Risposta: ' + short(plain(r['reply']), a.chars))
        if subj:
            print('Commit: ' + ' | '.join(subj))
        if files:
            print('File: ' + ', '.join(files[:12]))
        if syms:
            print('Funzioni: ' + ', '.join(syms))
        print()
    print('Scrivi le note in un file JSON (formato in references/formato.md) e uniscile con `chatmap.py annotate <file>`.')
    return 0


def cmd_annotate(a):
    root = find_root(a.root)
    out = out_dir(root, a.out)
    url = private_url(root)
    if url and not os.path.exists(os.path.join(out, 'graph.json')):
        die(PRIV_MISSING.format(url=url, cm=CM_REL), 3)
    raw = sys.stdin.read() if a.file == '-' else open(a.file, encoding='utf-8').read()
    try:
        frag = json.loads(raw)
    except ValueError as e:
        die(f'JSON non valido: {e}')
    g = load_json(os.path.join(out, 'graph.json'), {})
    known = {r['id'] for r in g.get('requests', [])} or None
    notes = load_notes(out)
    warn = merge_notes(notes, frag, known)
    with open(os.path.join(out, 'notes.json'), 'w', encoding='utf-8') as fh:
        json.dump(notes, fh, ensure_ascii=False, indent=1)
    for w in warn:
        print('attenzione: ' + w, file=sys.stderr)
    print(f"Note unite: {len(frag.get('richieste') or {})} richieste, {len(frag.get('temi') or {})} temi, "
          f"{len(frag.get('decisioni') or [])} decisioni, {len(frag.get('aperti') or [])} cose da fare.")
    if not a.no_update:
        a.force, a.fresh, a.quiet, a.no_git, a.no_html, a.transcript, a.all_transcripts = True, False, False, False, False, None, False
        return cmd_update(a)
    return 0


def node_text(d):
    parts = [d.get('label', '')]
    for k in ('text', 'esito', 'desc', 'perche', 'file'):
        if d.get(k):
            parts.append(str(d[k]))
    if d.get('kw'):
        parts.append(' '.join(d['kw']))
    parts.extend(d.get('commits', []) or [])
    if d.get('reply'):
        parts.append(d['reply'][:1500])
    return ' '.join(parts)


def resolve(G, q):
    """Un nodo da id esatto, id senza prefisso o testo."""
    if q in G.nodes:
        return q
    for pre in ('', 'T:', 'D:', 'A:', 'C:', 'F:', 'S:'):
        if pre + q in G.nodes:
            return pre + q
    ql = norm(q)
    exact = [n for n, d in G.nodes.items() if norm(d.get('label', '')) == ql or norm(d.get('label', '')) == ql + '()']
    if exact:
        return sorted(exact, key=lambda n: -G.nodes[n].get('degree', 0))[0]
    hits = search(G, q, 1)
    return hits[0][0] if hits else None


def search(G, q, k=8):
    qt = set(terms(q))
    if not qt:
        return []
    df = collections.Counter()
    docs = {}
    for n, d in G.nodes.items():
        lab = collections.Counter(terms(d.get('label', '')))
        txt = collections.Counter(terms(node_text(d)))
        docs[n] = (lab, txt)
        for t in set(lab) | set(txt):
            df[t] += 1
    N = max(1, len(G.nodes))
    res = []
    phrase = norm(q).strip()
    codeq = bool(re.search(r'[a-z][A-Z]|[_.(/#]|\.(js|py|css|html)\b', q))
    weight = {'richiesta': 1.2, 'decisione': 1.4, 'tema': 1.2, 'da_fare': 1.2, 'conferma': 0.3,
              'funzione': 1.3 if codeq else 0.45, 'file': 1.0 if codeq else 0.25, 'commit': 0.6 if codeq else 0.2}
    for n, (lab, txt) in docs.items():
        s = 0.0
        for t in qt:
            if t in lab or t in txt:
                idf = math.log(1 + N / (1 + df[t]))
                s += idf * (3 * lab.get(t, 0) + min(3, txt.get(t, 0)))
        if s and phrase and phrase in norm(G.nodes[n].get('label', '')):
            s *= 1.5
        if s:
            s *= weight.get(G.nodes[n]['type'], 0.9)
            res.append((n, s))
    res.sort(key=lambda x: -x[1])
    return res[:k]


def render_node(G, n, adj, depth_note=''):
    d = G.nodes[n]
    t = d['type']
    if t in ('richiesta', 'conferma'):
        lines = [f"[{n}] {dmy(d.get('ts', ''))} · {d['label']} · {d.get('stato', '')}{depth_note}"]
        lines.append('  Chiesto: ' + short(d.get('text', ''), 420))
        if d.get('esito'):
            lines.append('  Fatto: ' + short(d['esito'], 420))
        files, syms, themes, rel = [], [], [], []
        for m, e in adj.get(n, []):
            dm_ = G.nodes[m]
            if e['source'] == n and e['relation'] == 'modifica' and dm_['type'] == 'funzione':
                syms.append((e.get('lines', 0), dm_['label']))
            elif e['source'] == n and e['relation'] == 'modifica' and dm_['type'] == 'file':
                files.append(dm_['label'])
            elif e['relation'] == 'riguarda' and dm_['type'] == 'tema' and e['tag'] != 'AMBIGUOUS':
                themes.append(dm_['label'])
            elif e['relation'] == 'conferma' and e['target'] == n:
                rel.append(f"{m} «{short(dm_.get('text', ''), 30)}» (conferma)")
            elif e['relation'] in ('corregge', 'riprende', 'conferma', 'decisa_in', 'nata_da'):
                out_ = e['source'] == n
                lab = {('corregge', True): 'corregge', ('corregge', False): 'la corregge', ('riprende', True): 'riprende',
                       ('riprende', False): 'la riprende', ('decisa_in', False): 'regola nata qui',
                       ('nata_da', False): 'da fare nato qui'}.get((e['relation'], out_), e['relation'])
                rel.append(f"{m.split(':', 1)[-1]} ({lab})")
        if files or syms:
            s = ', '.join(nm for _, nm in sorted(syms, reverse=True)[:10])
            extra = d.get('n_symbols', 0) - min(10, len(syms))
            lines.append('  Codice: ' + ', '.join(sorted(files)[:8]) + (f' · funzioni: {s}' if s else '') + (f' (+{extra})' if extra > 0 else ''))
        if d.get('commits'):
            lines.append('  Commit: ' + ' | '.join(short(c, 90) for c in d['commits'][:3]))
        if themes or rel:
            lines.append('  Collegati: ' + ', '.join(['tema ' + x for x in themes[:4]] + rel[:6]))
        return '\n'.join(lines)
    if t == 'tema':
        rq = sorted({m for m, e in adj.get(n, []) if G.nodes[m]['type'] == 'richiesta' and e['tag'] != 'AMBIGUOUS'},
                    key=lambda x: G.nodes[x].get('ts', ''))
        dec = [m for m, e in adj.get(n, []) if G.nodes[m]['type'] == 'decisione']
        s = f"[{n}] Tema «{d['label']}» · {len(rq)} richieste: " + ', '.join(f"{r} {short(G.nodes[r]['label'], 40)}" for r in rq[-8:])
        if dec:
            s += '\n  Regole: ' + '; '.join(f"{x} {short(G.nodes[x]['label'], 70)}" for x in dec[:4])
        if d.get('desc'):
            s += '\n  ' + short(d['desc'], 200)
        return s
    if t in ('decisione', 'da_fare'):
        s = f"[{n}] {'Regola' if t == 'decisione' else 'Da fare'} ({d.get('stato', '')}): {d['label']}"
        if d.get('perche'):
            s += '\n  Perché: ' + short(d['perche'], 260)
        links = [f"{m} ({e['relation']})" for m, e in adj.get(n, [])]
        if links:
            s += '\n  Collegati: ' + ', '.join(links[:8])
        return s
    if t in ('funzione', 'file'):
        rq = sorted({m for m, e in adj.get(n, []) if G.nodes[m]['type'] == 'richiesta'}, key=lambda x: G.nodes[x].get('ts', ''))
        where = f" in {d.get('file')}" if d.get('file') else ''
        return (f"[{n}] {t} {d['label']}{where} · toccata da {len(rq)} richieste: "
                + ', '.join(f"{r} {dm(G.nodes[r]['ts'])} {short(G.nodes[r]['label'], 45)}" for r in rq[-10:]))
    if t == 'commit':
        return f"[{n}] commit {d.get('date', '')} · {d['label']} · file: {', '.join(d.get('files', [])[:8])}"
    return f"[{n}] {t} {d['label']}"


def cmd_query(a):
    g, G, out = load_graph(a)
    adj = G.adjacency()
    seeds = search(G, a.question, 10)
    if not seeds:
        print(f'Niente nella mappa per «{a.question}». Prova altre parole o `explain`.')
        return 4
    top = seeds[0][1]
    seeds = [(n, s) for n, s in seeds if s >= 0.3 * top][:6]
    rel = {n: s / top for n, s in seeds}
    seed_ids = set(rel)
    frontier = list(rel)
    for depth in range(1, a.depth + 1):
        nxt = []
        for n in frontier:
            for m, e in adj.get(n, []):
                typ = G.nodes[m]['type']
                if G.nodes[m].get('hub') or typ in ('commit', 'file', 'conferma'):
                    continue
                w = rel[n] * e['confidence'] * (0.5 ** depth)
                if typ == 'funzione' or G.nodes[n]['type'] == 'funzione':
                    w *= 0.5  # le funzioni fanno da ponte tra richieste, non da risultato
                if w > rel.get(m, 0):
                    rel[m] = w
                    nxt.append(m)
        frontier = nxt
    # una conferma ("Continua") porta alla sua richiesta; le funzioni stanno già dentro le richieste
    for n in list(rel):
        if G.nodes[n]['type'] == 'conferma':
            for m, e in adj.get(n, []):
                if e['relation'] == 'conferma' and e['source'] == n:
                    rel[m] = max(rel.get(m, 0), rel[n])
    order = sorted([n for n in rel if G.nodes[n]['type'] != 'conferma'
                    and (G.nodes[n]['type'] != 'funzione' or n in seed_ids)], key=lambda n: (-rel[n], n))
    budget = a.budget * 4
    head = f"Mappa {g['meta']['project']} · «{a.question}»"
    print(head)
    used, shown, skipped = len(head), 0, []
    for n in order:
        block = render_node(G, n, adj)
        if used + len(block) > budget and shown:
            skipped.append(n)
            continue
        print(block)
        used += len(block) + 1
        shown += 1
    if skipped:
        print(f"… altri {len(skipped)} collegati non mostrati per stare nel budget: " + ', '.join(skipped[:12]))
    return 0


def cmd_explain(a):
    g, G, out = load_graph(a)
    n = resolve(G, a.node)
    if not n:
        print(f'Nessun nodo per «{a.node}».')
        return 4
    adj = G.adjacency()
    print(render_node(G, n, adj))
    d = G.nodes[n]
    if d['type'] in ('richiesta', 'conferma') and d.get('reply'):
        print('  Risposta completa (inizio): ' + short(plain(d['reply']), a.chars))
    groups = collections.defaultdict(list)
    for m, e in adj.get(n, []):
        arrow = '→' if e['source'] == n else '←'
        groups[f"{arrow} {e['relation']}"].append(f"{m} {short(G.nodes[m]['label'], 50)} [{e['tag']} {e['confidence']}]")
    for k in sorted(groups):
        print(f'  {k}: ' + '; '.join(groups[k][:12]) + (f' (+{len(groups[k]) - 12})' if len(groups[k]) > 12 else ''))
    return 0


def cmd_path(a):
    g, G, out = load_graph(a)
    s, t = resolve(G, a.a), resolve(G, a.b)
    if not s or not t:
        print('Non trovo uno dei due nodi.')
        return 4
    adj = G.adjacency()
    prev = {s: None}
    q = collections.deque([s])
    while q:
        n = q.popleft()
        if n == t:
            break
        for m, e in sorted(adj.get(n, []), key=lambda x: (G.nodes[x[0]].get('hub', False), -x[1]['confidence'])):
            if m not in prev:
                prev[m] = (n, e)
                q.append(m)
    if t not in prev:
        print(f'Nessun percorso tra {s} e {t}.')
        return 4
    chain, n = [], t
    while prev[n]:
        p, e = prev[n]
        chain.append((p, n, e))
        n = p
    chain.reverse()
    print(f'{s} {short(G.nodes[s]["label"], 50)}')
    for p, n, e in chain:
        arrow = f"—{e['relation']}→" if e['source'] == p else f"←{e['relation']}—"
        print(f"  {arrow} {n} {short(G.nodes[n]['label'], 60)} [{e['tag']} {e['confidence']}]")
    weak = min(chain, key=lambda x: x[2]['confidence'])[2] if chain else None
    if weak:
        print(f"Anello più debole: {weak['relation']} ({weak['tag']} {weak['confidence']}).")
    return 0


def cmd_stats(a):
    g, G, out = load_graph(a)
    m = g['meta']
    types = collections.Counter(d['type'] for d in G.nodes.values())
    tags = collections.Counter(e['tag'] for e in G.edges)
    print(f"Progetto {m['project']} · aggiornata {dmy(m['updated'])} · sessioni {len(m['sessions'])} · fonti {len(m.get('sources', []))}")
    print('Nodi: ' + ', '.join(f'{k} {v}' for k, v in types.most_common()))
    print('Collegamenti: ' + ', '.join(f'{k} {v}' for k, v in tags.most_common()) + f' · totale {len(G.edges)}')
    rep = os.path.join(out, 'CHAT_MAP.md')
    mt = tok(open(rep, encoding='utf-8').read()) if os.path.exists(rep) else 0
    print(f"Token: trascrizioni ~{m.get('transcript_tokens', 0):,} · testo della chat ~{m.get('chat_tokens', 0):,} · "
          f"CHAT_MAP.md ~{mt:,}".replace(',', '.'))
    if mt:
        print(f"Leggere la mappa invece della chat costa circa {max(1, round(m.get('chat_tokens', 0) / mt))} volte meno "
              f"(e {max(1, round(m.get('transcript_tokens', 0) / mt))} volte meno della trascrizione completa).")
    return 0


def cmd_hook(a):
    """Per gli hook di Claude Code. Non deve mai bloccare la sessione: errori in silenzio."""
    try:
        data = json.loads(sys.stdin.read() or '{}') if not sys.stdin.isatty() else {}
    except ValueError:
        data = {}
    root = find_root(a.root)
    out = out_dir(root, a.out)
    if a.event == 'pre-compact':
        try:
            tp = data.get('transcript_path')
            ns = argparse.Namespace(root=root, out=out, transcript=None, all_transcripts=False, fresh=False,
                                    force=False, quiet=True, no_git=False, no_html=False)
            if tp and os.path.isfile(tp):
                ns.transcript = sorted(set(find_transcripts(root) + [tp]))
            cmd_update(ns)
        except Exception as e:  # noqa: BLE001 - un hook non deve mai far fallire la sessione
            print(f'chatmap: aggiornamento saltato ({e})', file=sys.stderr)
        return 0
    g = load_json(os.path.join(out, 'graph.json'), None)
    url = private_url(root)
    if not g:
        if url:
            print('[chatmap] Memoria delle chat precedenti: ' + PRIV_MISSING.format(url=url, cm=CM_REL) +
                  ' Poi leggi .claude/chatmap/CHAT_MAP.md.')
        return 0
    m = g['meta']
    notes = load_notes(out)
    rel = os.path.relpath(out, root)
    dec = sum(1 for d in notes['decisioni'] if d.get('stato', 'attiva') == 'attiva')
    todo = sum(1 for x in notes['aperti'] if x.get('stato', 'aperto') == 'aperto')
    last = max((r['ts'] for r in g['requests']), default='')
    print(f"[chatmap] Memoria delle chat precedenti: {rel}/CHAT_MAP.md ({m['n_requests']} richieste fino al {dmy(last)}, "
          f"{dec} regole attive, {todo} cose da fare). Leggila prima di chiedere all'utente cose già dette; "
          f"per i dettagli: python3 .claude/skills/chatmap/scripts/chatmap.py query \"...\"." +
          (f" È privata: prima di ogni push ripubblicala con `python3 {CM_REL} privata --esporta`, mai nel repository."
           if url else ''))
    return 0


def cmd_privata(a):
    """Mappa privata: scaricata da un artifact all'inizio, ripubblicata lì alla fine, mai nel repository."""
    root = find_root(a.root)
    out = out_dir(root, a.out)
    url = private_url(root)
    gpath = os.path.join(out, 'graph.json')
    if a.importa:
        data = load_json(a.importa, None)
        if not isinstance(data, dict) or data.get('tipo') not in ('chatmap-mappa', 'chatmap-prove'):
            die('Questo file non è un pacchetto della mappa (manca "tipo"): scarica mappa.json dall\'artifact.')
        if data['tipo'] == 'chatmap-prove':
            dest = os.path.join(SKILL_DIR, 'evals')
            n = 0
            for rel, txt in data.get('file', {}).items():
                p = os.path.normpath(os.path.join(dest, rel))
                if p.startswith(dest + os.sep):
                    os.makedirs(os.path.dirname(p), exist_ok=True)
                    with open(p, 'w', encoding='utf-8') as fh:
                        fh.write(txt)
                    n += 1
            print(f'Casi di prova rimessi in {os.path.relpath(dest, os.getcwd())}: {n} file.')
            return 0
        os.makedirs(out, exist_ok=True)
        with open(gpath, 'w', encoding='utf-8') as fh:
            json.dump(data['graph'], fh, ensure_ascii=False, indent=1)
        with open(os.path.join(out, 'notes.json'), 'w', encoding='utf-8') as fh:
            json.dump(data.get('notes') or {}, fh, ensure_ascii=False, indent=1)
        print(f"Mappa privata scaricata: {len(data['graph'].get('requests', []))} richieste, "
              f"esportata il {dmy(data.get('esportata', ''))}. Ora la unisco alle chat di questo computer.")
        ns = argparse.Namespace(root=root, out=a.out, transcript=None, all_transcripts=False, fresh=False,
                                force=True, quiet=False, no_git=False, no_html=False)
        return cmd_update(ns)
    if a.esporta:
        g = load_json(gpath, None)
        if not g:
            die('Qui non c\'è nessuna mappa da pubblicare: prima scaricala o aggiornala.', 2)
        pub = os.path.join(out, 'pubblica')
        os.makedirs(pub, exist_ok=True)
        now = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
        with open(os.path.join(pub, 'mappa.json'), 'w', encoding='utf-8') as fh:
            json.dump({'tipo': 'chatmap-mappa', 'versione': VERSION, 'esportata': now, 'graph': g,
                       'notes': load_notes(out)}, fh, ensure_ascii=False)
        G = Graph()
        for n in g['nodes']:
            G.nodes[n['id']] = n
        G.edges = g['edges']
        meta = dict(g['meta'])
        if load_cfg(root).get('nome'):
            meta['nome'] = load_cfg(root)['nome']
        data = view_data(G, meta, g.get('communities', []))
        rows = [{'k': 'm', 'v': {k: v for k, v in data.items() if k not in ('nodes', 'edges')}}]
        rows += [{'k': 'n', 'v': n} for n in data['nodes']] + [{'k': 'e', 'v': e} for e in data['edges']]
        with open(os.path.join(pub, 'grafo.json'), 'w', encoding='utf-8') as fh:
            fh.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n]\n')
        with open(os.path.join(pub, 'pagina.html'), 'w', encoding='utf-8') as fh:
            fh.write(fill_page(data, embed=False) or '')
        files = {'grafo.json': os.path.join(pub, 'grafo.json'), 'mappa.json': os.path.join(pub, 'mappa.json')}
        ev = os.path.join(SKILL_DIR, 'evals')
        if os.path.isdir(ev):
            prove = {}
            for dp, _, fns in os.walk(ev):
                for fn in fns:
                    with open(os.path.join(dp, fn), encoding='utf-8', errors='replace') as fh:
                        prove[os.path.relpath(os.path.join(dp, fn), ev)] = fh.read()
            with open(os.path.join(pub, 'prove.json'), 'w', encoding='utf-8') as fh:
                json.dump({'tipo': 'chatmap-prove', 'file': prove}, fh, ensure_ascii=False, indent=1)
            files['prove.json'] = os.path.join(pub, 'prove.json')
        print('Pronta da ripubblicare sullo stesso indirizzo, con lo strumento per gli artifact che hai (la pagina come index.html):')
        print(f"  url: {url}" if url and url.startswith('http') else
              '  url: nessuno, è la prima volta (aggiungi icon "map" e una description; poi scrivi l\'indirizzo in .claude/chatmap.json)')
        print(f"  file_path: {os.path.join(pub, 'pagina.html')}")
        print('  files: ' + json.dumps(files, ensure_ascii=False))
        print('Non fare mai il commit di .claude/chatmap/: il repository può essere pubblico.')
        return 0
    if not url:
        print(f'La mappa non è privata: sta in {os.path.relpath(out, root)} e va nel repository con il resto del lavoro.')
        print('Per tenerla privata: pubblicala con `privata --esporta` in un artifact, scrivi in .claude/chatmap.json '
              '{"privata": {"artifact": "<indirizzo>"}} e aggiungi .claude/chatmap/ a .gitignore.')
        return 0
    print(f'La mappa è privata, nell\'artifact {url}; qui è ' +
          ('scaricata.' if os.path.exists(gpath) else 'ancora da scaricare.'))
    print(f'Inizio sessione: con lo strumento per gli artifact che hai scarica mappa.json da {url}; '
          f'poi `python3 {CM_REL} privata --importa <file scaricato>`.')
    print(f'Fine lavoro: `python3 {CM_REL} update`, le note con digest e annotate, poi '
          f'`python3 {CM_REL} privata --esporta` e pubblica come dice.')
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(prog='chatmap', description='Mappa a grafo delle chat con Claude Code.')
    p.add_argument('--root', help='cartella del progetto (di solito la trova da solo)')
    p.add_argument('--out', help='dove scrivere la mappa (predefinito .claude/chatmap)')
    sub = p.add_subparsers(dest='cmd', required=True)

    def upd_args(sp):
        sp.add_argument('--transcript', action='append', help='trascrizione .jsonl da leggere (ripetibile)')
        sp.add_argument('--all-transcripts', action='store_true', help='leggi tutte le trascrizioni in ~/.claude/projects')
        sp.add_argument('--fresh', action='store_true', help='ignora la mappa esistente (perde le sessioni non più su disco)')
        sp.add_argument('--force', action='store_true', help='ricostruisci anche se non è cambiato niente')
        sp.add_argument('--quiet', action='store_true')
        sp.add_argument('--no-git', action='store_true', help='non leggere la storia git')
        sp.add_argument('--no-html', action='store_true')

    for name in ('update', 'build'):
        sp = sub.add_parser(name, help='aggiorna la mappa dalle trascrizioni')
        upd_args(sp)
        sp.set_defaults(func=cmd_update)
    sp = sub.add_parser('digest', help='richieste senza note, per il passo semantico')
    sp.add_argument('--all', action='store_true')
    sp.add_argument('--ids', help='es. R001-R020,R031')
    sp.add_argument('--limit', type=int, default=25)
    sp.add_argument('--chars', type=int, default=500)
    sp.set_defaults(func=cmd_digest)
    sp = sub.add_parser('annotate', help='unisci note JSON in notes.json e aggiorna')
    sp.add_argument('file', help='file JSON o - per leggere da stdin')
    sp.add_argument('--no-update', action='store_true')
    sp.set_defaults(func=cmd_annotate)
    sp = sub.add_parser('query', help='cerca nella mappa')
    sp.add_argument('question')
    sp.add_argument('--budget', type=int, default=1500, help='token massimi della risposta (predefinito 1500)')
    sp.add_argument('--depth', type=int, default=2, help='passi nel grafo dai nodi trovati (1-4)')
    sp.set_defaults(func=cmd_query)
    sp = sub.add_parser('explain', help='un nodo e i suoi collegamenti')
    sp.add_argument('node')
    sp.add_argument('--chars', type=int, default=900)
    sp.set_defaults(func=cmd_explain)
    sp = sub.add_parser('path', help='percorso più corto tra due nodi')
    sp.add_argument('a')
    sp.add_argument('b')
    sp.set_defaults(func=cmd_path)
    sp = sub.add_parser('stats', help='numeri della mappa')
    sp.set_defaults(func=cmd_stats)
    sp = sub.add_parser('privata', help='mappa privata: scaricala, ripubblicala')
    sp.add_argument('--importa', metavar='FILE', help='unisci il pacchetto scaricato (mappa.json o prove.json)')
    sp.add_argument('--esporta', action='store_true', help='prepara i file da ripubblicare nell\'artifact')
    sp.set_defaults(func=cmd_privata)
    sp = sub.add_parser('hook', help='per gli hook di Claude Code')
    sp.add_argument('event', choices=['pre-compact', 'session-start'])
    sp.set_defaults(func=cmd_hook)
    a = p.parse_args(argv)
    if getattr(a, 'depth', 2) is not None and a.cmd == 'query':
        a.depth = max(1, min(4, a.depth))
    return a.func(a) or 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except BrokenPipeError:
        # uscita tagliata da `| head`: non è un errore
        try:
            sys.stdout = open(os.devnull, 'w')
        except Exception:
            pass
        os._exit(0)
