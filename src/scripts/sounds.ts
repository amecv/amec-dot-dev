import { load, press, release, setPath, type SoundName } from 'button-sounds';

const STORAGE_KEY = 'amec-sfx-enabled';

type SoundKind = 'key' | 'dot' | 'switch';

const SOUND_MAP: Record<SoundKind, { name: SoundName; volume: number }> = {
  key: { name: 'hi75-soft', volume: 0.38 },
  dot: { name: 'hi75-knob', volume: 0.34 },
  switch: { name: 'kvm-switch', volume: 0.34 },
};

setPath('/sounds');
load('hi75-soft');
load('hi75-knob');
load('kvm-switch');

let enabled = true;
try {
  enabled = localStorage.getItem(STORAGE_KEY) !== 'false';
} catch {
  enabled = true;
}

function playPress(kind: SoundKind = 'key') {
  if (!enabled) return;
  const spec = SOUND_MAP[kind] || SOUND_MAP.key;
  press(spec.name, { volume: spec.volume });
}

function playRelease(kind: SoundKind = 'key') {
  if (!enabled) return;
  const spec = SOUND_MAP[kind] || SOUND_MAP.key;
  release(spec.name, { volume: spec.volume * 0.8 });
}

function setEnabled(next: boolean) {
  enabled = Boolean(next);
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {}
  window.dispatchEvent(new CustomEvent('amec:sfx-change', { detail: { enabled } }));
  if (enabled) {
    playPress('switch');
  }
}

declare global {
  interface Window {
    __amecAudio?: {
      play: (variant?: SoundKind) => void;
      release: (variant?: SoundKind) => void;
      isEnabled: () => boolean;
      toggle: () => void;
      setEnabled: (next: boolean) => void;
    };
  }
}

window.__amecAudio = {
  play: playPress,
  release: playRelease,
  isEnabled: () => enabled,
  toggle: () => setEnabled(!enabled),
  setEnabled,
};

// Authentic multi-sampled press + release on all tactile keycaps & hardware controls
let activeKeycap: Element | null = null;

document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const target = e.target instanceof Element ? e.target.closest('.keycap') : null;
  if (!target || target.hasAttribute('data-sfx-toggle')) return;
  activeKeycap = target;
  playPress('key');
});

document.addEventListener('pointerup', () => {
  if (!activeKeycap) return;
  playRelease('key');
  activeKeycap = null;
});

document.addEventListener('pointercancel', () => {
  activeKeycap = null;
});
