import React, { useContext, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import AppNavigator from './src/navigation/AppNavigator';
import { EventProvider } from './src/EventContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AuthProvider, { AuthContext } from './src/context/AuthContext';
import * as Notifications from 'expo-notifications';
import {
  registerPushTokenForUser,
} from './src/utils/notifications';
import AppUpdateGate from './src/components/AppUpdateGate';
import { AppState } from 'react-native';
import { FriendRequestsProvider } from './src/context/FriendRequestsContext';
import { startPushRegistration } from './src/utils/pushRegistration.cjs';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function NotificationBootstrap() {
  const { user, token } = useContext(AuthContext);

  useEffect(() => {
    if (!user?.id || !token) return;
    let active = true;
    const registration = startPushRegistration({
      register: () => registerPushTokenForUser(user.id, { authToken: token, isActive: () => active }),
      onError: (error) => console.warn('[notifications] registro fallido:', error.message),
    });
    registration.refresh();
    const resume = AppState.addEventListener('change', (state) => {
      if (state === 'active') registration.refresh();
    });
    // Native FCM tokens can rotate; request and save the corresponding Expo token again.
    const rotated = Notifications.addPushTokenListener(() => registration.refresh());
    return () => { active = false; registration.stop(); resume.remove(); rotated.remove(); };
  }, [user?.id, token]);

  return null;
}

export default function App() {

  const linking = {
    prefixes: [Linking.createURL('/'), 'goplan://'],
    config: {
      screens: {
        EventDetail: 'event/:eventId',
      },
    },
  };

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NotificationBootstrap />
        <AppUpdateGate />
        <FriendRequestsProvider>
        <EventProvider>
          <NavigationContainer linking={linking}>
            <AppNavigator />
          </NavigationContainer>
        </EventProvider>
        </FriendRequestsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
