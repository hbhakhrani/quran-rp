/**
 * Optional Media Session controller for Bluetooth remotes / headset media buttons.
 * Standard mobile browsers block hardware volume rocker interception,
 * but playing a tiny silent audio loop allows Media Session next/prev track buttons
 * (e.g. Bluetooth earbuds or media clickers) to advance or rewind lines.
 */

function createSilentWavDataUri(): string {
  // Minimal 1-second 8kHz mono 8-bit silent WAV
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i++) {
    view.setUint8(44 + i, 128); // 128 = silence for 8-bit unsigned PCM
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export class MediaSessionRemoteController {
  private audio: HTMLAudioElement | null = null;
  private active = false;

  async start(onNext: () => void, onPrev: () => void, title: string): Promise<boolean> {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) {
      return false;
    }

    try {
      if (!this.audio) {
        this.audio = new Audio(createSilentWavDataUri());
        this.audio.loop = true;
        this.audio.volume = 0.01;
      }

      await this.audio.play();
      this.active = true;

      this.updateMetadata(title);
      navigator.mediaSession.playbackState = 'playing';

      navigator.mediaSession.setActionHandler('nexttrack', () => {
        onNext();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        onPrev();
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        onNext();
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        onPrev();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        onNext();
        // Keep silent loop alive so subsequent presses still work
        this.audio?.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('play', () => {
        onNext();
        this.audio?.play().catch(() => {});
      });

      return true;
    } catch {
      this.stop();
      return false;
    }
  }

  updateMetadata(title: string): void {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;
    if (!this.active) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: 'Noor Line Quran Reader',
        album: 'Single-Line Reading',
      });
    } catch {
      // Ignore browsers without full MediaMetadata support
    }
  }

  stop(): void {
    this.active = false;
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('nexttrack', null);
        navigator.mediaSession.setActionHandler('previoustrack', null);
        navigator.mediaSession.setActionHandler('seekforward', null);
        navigator.mediaSession.setActionHandler('seekbackward', null);
        navigator.mediaSession.setActionHandler('pause', null);
        navigator.mediaSession.setActionHandler('play', null);
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
