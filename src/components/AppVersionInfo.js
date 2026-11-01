import React from 'react';
import { Text } from 'react-native';
import * as Application from 'expo-application';
import appConfig from '../../app.json';

export default function AppVersionInfo() {
  if (Application.applicationId !== appConfig.expo.android.package) return null;
  return (
    <Text selectable style={{ color: '#58687c', fontSize: 12, textAlign: 'center', marginVertical: 16 }}>
      GoPlan {Application.nativeApplicationVersion || ''} · compilación {Application.nativeBuildVersion || 'no disponible'}
    </Text>
  );
}
