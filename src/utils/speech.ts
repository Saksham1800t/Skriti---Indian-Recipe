/**
 * Safe facade over expo-speech-recognition (a native module). In Expo Go or on a simulator without the
 * module the app must not crash - voice simply reports "unavailable" and typed entry takes over.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports */
let nativeModule: any = null;
let useNativeEvent: (name: string, cb: (e: any) => void) => void = () => undefined;

try {
  const m = require('expo-speech-recognition');
  nativeModule = m.ExpoSpeechRecognitionModule ?? null;
  useNativeEvent = m.useSpeechRecognitionEvent ?? useNativeEvent;
} catch {
  nativeModule = null;
}

export const speechAvailable: boolean = (() => {
  try {
    return !!nativeModule && !!nativeModule.isRecognitionAvailable();
  } catch {
    return false;
  }
})();

export const useSpeechEvent = useNativeEvent;

export interface StartOptions {
  contextualStrings?: string[];
}

export async function startListening(opts: StartOptions = {}): Promise<{ ok: boolean; reason?: string }> {
  if (!nativeModule) return { ok: false, reason: 'Voice input needs a development build (not Expo Go).' };
  try {
    const perm = await nativeModule.requestPermissionsAsync();
    if (!perm.granted) return { ok: false, reason: 'Microphone / speech permission was denied.' };
    let onDevice = false;
    try {
      onDevice = !!nativeModule.supportsOnDeviceRecognition();
    } catch {
      onDevice = false;
    }
    nativeModule.start({
      lang: 'en-IN',
      interimResults: true,
      continuous: false,
      // Offline-first: use on-device recognition whenever the OS has a language pack for it.
      requiresOnDeviceRecognition: onDevice,
      addsPunctuation: false,
      contextualStrings: opts.contextualStrings,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 90 },
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'Could not start voice input.' };
  }
}

export function stopListening(): void {
  try {
    nativeModule?.stop();
  } catch {
    /* ignore */
  }
}

export function abortListening(): void {
  try {
    nativeModule?.abort();
  } catch {
    /* ignore */
  }
}
