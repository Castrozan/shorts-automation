import numpy as np
import soundfile as sf
from scipy import signal

MEASURE_RATE = 16000
HOP = 320
WINDOW = 800
CLEAN_START_DECIBELS = -45
AUDIBLE_DECIBELS = -62


def levels(audio, rate):
    size = int(0.005 * rate)
    frames = audio[: len(audio) // size * size].reshape(-1, size)
    return 20 * np.log10(np.sqrt((frames**2).mean(axis=1)) + 1e-7), size


def starts_clean(audio, rate):
    return bool(levels(audio, rate)[0][:2].max() < CLEAN_START_DECIBELS)


def softened(audio, rate):
    level, size = levels(audio, rate)
    audible = np.flatnonzero(level > AUDIBLE_DECIBELS)
    begin = max(0, (audible[0] - 4) * size)
    end = min(len(audio), (audible[-1] + 12) * size)
    piece = audio[begin:end].copy()
    rise, fall = int(0.01 * rate), int(0.05 * rate)
    piece[:rise] *= np.sin(np.linspace(0, np.pi / 2, rise)) ** 2
    piece[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall)) ** 2
    return piece


def pitch_track(audio, rate):
    mono = signal.resample_poly(audio, MEASURE_RATE, rate)
    count = max(1, 1 + (len(mono) - WINDOW) // HOP)
    index = np.arange(WINDOW)[None, :] + HOP * np.arange(count)[:, None]
    blocks = np.pad(mono, (0, WINDOW))[index]
    loud = 10 * np.log10((blocks**2).mean(1) + 1e-9)
    centred = blocks * np.hanning(WINDOW)
    centred -= centred.mean(1, keepdims=True)
    correlation = np.fft.irfft(np.abs(np.fft.rfft(centred, 2048)) ** 2)
    low, high = MEASURE_RATE // 320, MEASURE_RATE // 65
    peak = correlation[:, low:high].argmax(1) + low
    strength = correlation[np.arange(count), peak] / (correlation[:, 0] + 1e-9)
    voiced = (strength > 0.4) & (loud > loud.max() - 32)
    if not voiced.any():
        return np.zeros(0)
    pitch = 12 * np.log2(MEASURE_RATE / peak[voiced] / 100)
    pitch -= np.median(pitch)
    return pitch[np.abs(pitch) <= 11]


def pitch_range(audio, rate):
    pitch = pitch_track(audio, rate)
    if not len(pitch):
        return 0.0
    return float(np.percentile(pitch, 90) - np.percentile(pitch, 10))


def pitch_curve(audio, rate, points=40):
    pitch = pitch_track(audio, rate)
    if not len(pitch):
        return [0.0] * points
    positions = np.linspace(0, len(pitch) - 1, points)
    curve = np.interp(positions, np.arange(len(pitch)), pitch)
    return [round(float(value), 2) for value in curve]


def longest_gap(audio, rate):
    level, size = levels(audio, rate)
    audible = np.flatnonzero(level > AUDIBLE_DECIBELS + 20)
    if len(audible) < 2:
        return 0.0
    return float((np.diff(audible).max() - 1) * size / rate)


def write_clip(path, audio, rate):
    sf.write(path, audio, rate, subtype="PCM_16")
