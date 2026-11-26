# Original 120 BPM soundtrack for the NOVA STUDIO promo, synced to the video's impacts.
import numpy as np
from scipy import signal
import wave

SR = 48000
DUR = 34.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N); SEND = np.zeros(N)  # reverb send (mono)

def at(t): return int(round(t * SR))
def add(sig, t, gain=1.0, pan=0.0, rev=0.0):
    i = at(t)
    if i >= N: return
    sig = sig[: N - i] * gain
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * l * 1.414
    R[i:i + len(sig)] += sig * r * 1.414
    SEND[i:i + len(sig)] += sig * rev

def tt(d): return np.arange(int(d * SR)) / SR
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, min(f, SR / 2.2), 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def sweep_lp(x, f0, f1, curve=2.0):
    out = np.zeros_like(x); B = 512; zi = None
    for k in range(0, len(x), B):
        f = f0 + (f1 - f0) * (k / len(x)) ** curve
        sos = signal.butter(2, min(f, SR / 2.2), 'low', fs=SR, output='sos')
        if zi is None: zi = signal.sosfilt_zi(sos) * 0
        out[k:k + B], zi = signal.sosfilt(sos, x[k:k + B], zi=zi)
    return out
def env(d, a=.005, rel=.2):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / rel); return e
def saw(f, d, det=0.0):
    t = tt(d); return signal.sawtooth(2 * np.pi * f * (1 + det) * t + rng.random() * 6)
def noise(d): return rng.standard_normal(int(d * SR))

# ---------------- instruments ----------------
def kick(big=False):
    d = .55; t = tt(d)
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * (6 if big else 8))
    s += hp(noise(d), 2000) * np.exp(-t * 90) * .25
    return np.tanh(s * 1.6) * .9

def clap():
    d = .35; t = tt(d); n = bp(noise(d), 900, 4000)
    e = np.zeros_like(t)
    for o in (0, .011, .022):
        e += (t >= o) * np.exp(-np.maximum(t - o, 0) * 60) * .6
    e += np.exp(-t * 14) * .5
    return n * e

def hat(open_=False):
    d = .25 if open_ else .06; t = tt(d)
    return hp(noise(d), 7000) * np.exp(-t * (14 if open_ else 70))

def boom():
    d = 2.2; t = tt(d)
    f = 30 + 70 * np.exp(-t * 6)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    s += lp(noise(d), 300) * np.exp(-t * 5) * .5
    return np.tanh(s * 2) * .9

def crash():
    d = 2.5; t = tt(d)
    return hp(noise(d), 3500) * np.exp(-t * 2.2) * .35

def riser(d, f0=400, f1=9000):
    return sweep_lp(hp(noise(d), 200), f0, f1, 1.5) * np.linspace(0, 1, int(d * SR)) ** 2

def whoosh(d=.5):
    return sweep_lp(noise(d), 300, 6000, 2) * np.linspace(0, 1, int(d * SR)) ** 3

def glitch(d=.3, seed=0):
    r = np.random.default_rng(seed); out = np.zeros(int(d * SR)); k = 0
    while k < len(out):
        seg = int(SR * r.choice([.012, .02, .03, .045]))
        f = r.choice([220, 440, 880, 1760, 3520]) * r.uniform(.9, 1.1)
        tseg = np.arange(seg) / SR
        kind = r.integers(3)
        if kind == 0: s = np.sign(np.sin(2 * np.pi * f * tseg))
        elif kind == 1: s = np.round(r.standard_normal(seg) * 3) / 3
        else: s = np.zeros(seg)
        out[k:k + seg] = s[: len(out) - k] * .5; k += seg
    return out * np.linspace(1, .2, len(out))

def bleeps(d=.4, seed=1):
    r = np.random.default_rng(seed); out = np.zeros(int(d * SR)); step = int(SR * .035)
    for k in range(0, len(out), step):
        f = r.choice([1046, 1318, 1568, 2093, 2637]); tseg = np.arange(min(step, len(out) - k)) / SR
        out[k:k + len(tseg)] = np.sign(np.sin(2 * np.pi * f * tseg)) * np.exp(-tseg * 40) * .25
    return out

def pluck(m, d=.28, bright=3000):
    s = saw(mtof(m), d) + saw(mtof(m), d, .004) * .6
    return lp(s, bright) * env(d, .002, .09)

def padnote(m, d, cutoff=1800):
    s = sum(saw(mtof(m), d, det) for det in (-.006, 0, .005)) / 3
    s += saw(mtof(m - 12), d) * .3
    a = np.minimum(1, tt(d) / .25) * np.minimum(1, (d - tt(d)) / .35)
    return lp(s, cutoff) * a

def bassnote(m, d):
    t = tt(d)
    s = saw(mtof(m), d) * .6 + np.sin(2 * np.pi * mtof(m) * t)
    return np.tanh(lp(s, 420) * 1.5) * np.minimum(1, t / .004) * np.exp(-t * 3)

def bell(f=1760, d=1.6):
    t = tt(d)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.76 * t) + .3 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * 3) * .3

def ticks(n=7, gap=.022):
    out = np.zeros(int(SR * (n * gap + .05)))
    for i in range(n):
        k = int(i * gap * SR); c = hp(noise(.006), 3000) * np.exp(-tt(.006) * 600)
        out[k:k + len(c)] += c
    return out * .6

# ---------------- arrangement ----------------
CH = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]]       # Am F C G
ROOT = [45, 41, 48, 43]
def chord(t): return int(t // 2) % 4

# intro pad + count-in
for b in range(2):
    add(sum(padnote(m, 2.05, 600 + b * 900) for m in CH[b]), b * 2, .13, rev=.5)
add(riser(2.0, 300, 10000), 2.0, .35, rev=.3)
for i, b in enumerate([2.0, 2.5, 3.0, 3.5]):
    add(bell(1318 if i < 3 else 2637, .4) * .6, b, .5, pan=(-.3 if i % 2 else .3), rev=.4)
add(np.sin(2 * np.pi * 55 * tt(1.0)) * np.linspace(0, 1, SR) ** 2 * .4, 3.0, .6)  # sub swell

MAIN = {4: 'shock', 8: 'tear', 12: 'zoom', 16: 'mosaic', 20: 'shock', 24: 'tear', 28: 'zoom', 30: 'shock'}
for t0, kind in MAIN.items():
    add(boom(), t0, .85 if t0 != 30 else 1.0)
    add(crash(), t0, .42, rev=.3)
    if t0 not in (4, 28, 30): add(riser(.5, 600, 12000), t0 - .5, .16)
    if kind == 'tear': add(glitch(.35, t0), t0, .35, pan=.2)
    if kind == 'mosaic': add(bleeps(.45, t0), t0, .45, pan=-.2, rev=.3)
    if kind == 'zoom': add(whoosh(.6), t0 - .6, .45)

# drums & bass, 4 → 27.75
SC = np.ones(N)
def kick_at(t, g=1.0, big=False):
    add(kick(big), t, .9 * g)
    i = at(t); d = int(.25 * SR); seg = SC[i:i + d]
    seg *= 1 - .65 * np.exp(-np.arange(len(seg)) / SR / .09)
for k in range(48):
    t = 4 + k * .5
    if t >= 27.75: break
    kick_at(t, big=(t in MAIN))
    if k % 2 == 1: add(clap(), t, .45, rev=.25)
    add(hat(open_=(k % 4 == 3)), t + .25, .22 if k % 4 != 3 else .18, pan=.25)
    if t >= 12:
        for s16 in (.125, .375): add(hat(), t + s16, .07, pan=-.3)
    # bass: 8ths, octave pump
    c = chord(t)
    for j, o in enumerate((0, .25)):
        if t + o < 27.75: add(bassnote(ROOT[c] + (12 if j else 0), .24), t + o, .55)
# pads under the groove
for b in range(2, 14):
    t = b * 2
    if t >= 27.5: break
    add(sum(padnote(m + 12, 2.05, 1400) for m in CH[b % 4]), t, .1, rev=.6)
# arp 16ths, 8 → 27.75
pat = [0, 1, 2, 1, 2, 0, 1, 2]
for k in range(int((27.75 - 8) / .125)):
    t = 8 + k * .125
    c = CH[chord(t)]; m = c[pat[k % 8]] + 12 + (12 if k % 16 >= 12 else 0)
    add(pluck(m, .24, 2200 + 1800 * ((t - 8) / 20)), t, .13, pan=(.35 if k % 2 else -.35), rev=.35)
# hook lead on the packages / quote sections
hook = [(16, 76), (16.75, 74), (17.0, 72), (17.5, 69), (18.0, 72), (18.5, 74), (19.0, 76), (19.5, 79),
        (20, 76), (20.75, 74), (21.0, 72), (21.5, 69), (22.0, 67), (22.5, 69), (23.0, 72), (23.5, 76)]
for t, m in hook:
    s = (saw(mtof(m), .45) + saw(mtof(m), .45, .007)) * .5
    add(lp(s, 3200) * env(.45, .01, .25), t, .12, rev=.5)

# mini moments
for t in (8.5, 9.5, 10.5):                               # strike-throughs
    add(hp(noise(.18), 2500) * np.linspace(1, 0, int(.18 * SR)) ** 2, t, .3, pan=-.3, rev=.2)
for t in (20.75, 21.25, 21.75, 22.25):                   # receipt printing
    add(ticks(), t, .5, pan=.4); add(bell(2093, .3) * .5, t + .16, .35, pan=.4, rev=.3)
add(boom()[: int(.6 * SR)], 23.0, .6); add(bell(1568, 2.0), 23.0, .7, rev=.5); add(bell(2349, 2.0), 23.0, .4, rev=.5)
add(bell(2637, 1.5) * .6, 18.0, .5, rev=.6)               # most-picked shimmer
for b in range(1, 7):                                      # montage beat hits
    t = 24 + b * .5
    add(glitch(.12, 100 + b), t, .3, pan=(.4 if b % 2 else -.4))
    add(np.sin(2 * np.pi * (180 - b * 12) * tt(.2)) * np.exp(-tt(.2) * 18), t, .5)
# build: snare roll 26 → 27.5, riser, then the drop-out
for k in range(int(1.5 / .0625)):
    t = 26 + k * .0625
    add(clap()[: int(.08 * SR)], t, .12 + .3 * (k / 24), rev=.2)
add(riser(1.75, 400, 14000), 26.0, .45)

# 28 → 30: half-time groove
for t in (28, 29): kick_at(t, big=(t == 28))
add(clap(), 29.0, .5, rev=.4)
add(sum(padnote(m + 12, 2.05, 2200) for m in CH[1]), 28, .16, rev=.6)
for k in range(8): add(pluck(CH[1][pat[k]] + 24, .3, 3000), 28 + k * .25, .1, pan=(.4 if k % 2 else -.4), rev=.5)
add(riser(.5, 800, 12000), 29.5, .3)

# 30: final chord, ring out
for m in (45, 57, 60, 64, 71, 76):
    add(padnote(m, 4.0, 2600), 30.0, .12, rev=.8)
add(kick(True), 30.0, 1.0)
add(bell(1760, 3.0), 30.0, .45, rev=.8); add(bell(2637, 3.0), 30.25, .25, rev=.8)
for k, m in enumerate([76, 72, 69, 64, 69, 72, 76, 81]):
    add(pluck(m, .5, 2600), 30.5 + k * .25, .07 * (1 - k / 10), pan=(.5 if k % 2 else -.5), rev=.8)

# ---------------- mix ----------------
SC_s = signal.sosfilt(signal.butter(1, 30, fs=SR, output='sos'), SC)
# sidechain everything except the transient layer: approximate by ducking the whole bed lightly
L *= .55 + .45 * SC_s; R *= .55 + .45 * SC_s
# reverb: exponentially decaying stereo noise IR
ir_t = tt(2.6)
irL = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.4); irR = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.4)
irL = lp(irL, 6000); irR = lp(irR, 6000)
sendf = hp(SEND, 250)
wl = signal.fftconvolve(sendf, irL)[:N] * .06; wr = signal.fftconvolve(sendf, irR)[:N] * .06
L += wl; R += wr
# master: gentle glue + soft clip + fade
fade = np.ones(N); fs_ = at(32.6); fade[fs_:] = np.linspace(1, 0, N - fs_) ** 1.5
L *= fade; R *= fade
for X in (L, R): X[:] = np.tanh(X * 1.1)
peak = max(np.abs(L).max(), np.abs(R).max()); L *= .89 / peak; R *= .89 / peak
out = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open('nova.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print('wrote nova.wav', DUR, 's')
