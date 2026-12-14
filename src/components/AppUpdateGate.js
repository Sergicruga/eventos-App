import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export default function AppUpdateGate() {
  useEffect(() => {
    if (__DEV__ || Platform.OS !== 'android') return;
    const play = requireOptionalNativeModule('GoPlanUpdates');
    if (!play) return;

    // Let startup permission dialogs finish before opening Google Play.
    let timer;
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (AppState.currentState === 'active') play.check();
      }, 2000);
    }
    const focus = AppState.addEventListener('focus', schedule);
    const change = AppState.addEventListener('change', state => {
      if (state === 'active') schedule();
      else clearTimeout(timer);
    });
    schedule();
    return () => {
      clearTimeout(timer);
      focus.remove();
      change.remove();
    };
  }, []);
  return null;
}
