import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import appConfig from '../../app.json';
import { API_URL } from '../config';
import { buildCode, getUpdateDecision, shouldPrompt } from '../../backend/shared/appUpdatePolicy.cjs';
import { createUpdateChecker, readUpdatePolicy, openUpdateStore } from '../utils/updateChecker';

const PROMPT_KEY = 'goplan_update_prompt_v1';
const EXPECTED_PACKAGE = appConfig?.expo?.android?.package || 'com.sergicruga.eventoapp';

export default function AppUpdateGate() {
  const [requiredUpdate, setRequiredUpdate] = useState(null);
  const [storeError, setStoreError] = useState('');
  const [checking, setChecking] = useState(false);
  const checkerRef = useRef(null);
  const requiredRef = useRef(null);
  const mountedRef = useRef(false);
  const shownRef = useRef(new Set());
  // These come from the installed binary, including EAS remote autoIncrement.
  const installedCode = buildCode(Application.nativeBuildVersion);
  const applicationId = Application.applicationId;

  const openStore = async (decision) => {
    try {
      setStoreError('');
      await openUpdateStore(applicationId, decision.storeUrl, Linking);
    } catch {
      const message = 'No se ha podido abrir Google Play. Ábrelo y busca GoPlan para actualizar.';
      if (mountedRef.current && decision.required) setStoreError(message);
      else if (mountedRef.current) Alert.alert('Abrir Google Play', message);
    }
  };

  useEffect(() => {
    // Expo Go, development, iOS and web are not the Android store application.
    if (__DEV__ || Platform.OS !== 'android' || applicationId !== EXPECTED_PACKAGE || !installedCode) return;
    mountedRef.current = true;
    let active = true;
    const checker = createUpdateChecker({
      readPolicy: (signal) => readUpdatePolicy(API_URL, installedCode, signal),
      onError: (error) => console.warn('[app-update]', error?.message || 'No se pudo consultar la actualización.'),
      onPolicy: async (policy) => {
        const decision = getUpdateDecision(installedCode, applicationId, policy);
        if (!active) return;
        requiredRef.current = decision?.required ? decision : null;
        setRequiredUpdate(requiredRef.current);
        if (!decision || decision.required || shownRef.current.has(decision.latestVersionCode)) return;
        let previous = null;
        try { previous = JSON.parse(await AsyncStorage.getItem(PROMPT_KEY)); } catch {}
        if (!active || !shouldPrompt(previous, installedCode, decision.latestVersionCode)) return;
        shownRef.current.add(decision.latestVersionCode);
        AsyncStorage.setItem(PROMPT_KEY, JSON.stringify({ installedCode, latestCode: decision.latestVersionCode, at: Date.now() })).catch(() => {});
        Alert.alert('Nueva versión disponible', 'Hay una nueva versión de GoPlan disponible en Google Play.', [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Actualizar', onPress: () => openStore(decision) },
        ]);
      },
    });
    checkerRef.current = checker;
    checker.check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checker.check({ force: Boolean(requiredRef.current) });
    });
    return () => {
      active = false;
      mountedRef.current = false;
      checker.dispose();
      subscription.remove();
      if (checkerRef.current === checker) checkerRef.current = null;
    };
  }, [applicationId, installedCode]);

  return (
    <Modal visible={Boolean(requiredUpdate)} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>Actualización necesaria</Text>
            <Text style={styles.message}>Actualiza GoPlan desde Google Play para seguir usando esta versión del servicio.</Text>
            <Text style={styles.detail}>Instalada: {Application.nativeApplicationVersion || 'GoPlan'} · compilación {installedCode}</Text>
            <Text style={styles.detail}>Disponible: compilación {requiredUpdate?.latestVersionCode}</Text>
            {!!storeError && <Text accessibilityRole="alert" style={styles.error}>{storeError}</Text>}
            <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => requiredUpdate && openStore(requiredUpdate)}>
              <Text style={styles.buttonText}>Actualizar en Google Play</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.retry} disabled={checking} onPress={async () => {
              setChecking(true);
              try { await checkerRef.current?.check({ force: true }); }
              finally { if (mountedRef.current) setChecking(false); }
            }}><Text style={styles.retryText}>{checking ? 'Comprobando…' : 'Volver a comprobar'}</Text></TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.55)' },
  card: { backgroundColor: '#fff', borderRadius: 20, maxHeight: '85%', overflow: 'hidden' },
  content: { padding: 24 },
  title: { color: '#234567', fontSize: 23, fontWeight: '700', marginBottom: 12 },
  message: { color: '#42536b', fontSize: 16, lineHeight: 24, marginBottom: 16 },
  detail: { color: '#58687c', fontSize: 13, marginBottom: 6 },
  error: { color: '#b3261e', marginVertical: 12 },
  button: { backgroundColor: '#1976d2', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontWeight: '700' },
  retry: { padding: 16, alignItems: 'center' },
  retryText: { color: '#1976d2' },
});
