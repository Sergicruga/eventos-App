import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AuthContext } from './AuthContext';
import { API_URL } from '../config';
import { createFriendRequestsStore } from '../utils/friendRequestsStore.cjs';

export const FriendRequestsContext = createContext({ requests: [], loading: false, error: '', refresh: async () => {} });

export function FriendRequestsProvider({ children }) {
  const { user, token } = useContext(AuthContext);
  const [state, setState] = useState({ requests: [], loading: false, error: '' });
  const store = useRef(null);
  const owner = `${user?.id ?? ''}:${token ?? ''}`;
  const refresh = useCallback(async (afterMutation = false) => {
    const current = store.current;
    if (!current) return;
    await current.refresh();
    if (afterMutation && store.current === current) await current.refresh();
  }, []);
  useEffect(() => {
    setState({ requests: [], loading: false, error: '' });
    if (!user?.id || !token) return;
    const current = createFriendRequestsStore({ fetchImpl: fetch, baseUrl: API_URL,
      userId: user.id, token, onChange: (value) => setState({ ...value, owner }) });
    store.current = current;
    let active = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    if (active) current.refresh();
    // Poll only while the app is visible. No dependency on having opened Amigos.
    const timer = setInterval(() => { if (active) current.refresh(); }, 30000);
    const appState = AppState.addEventListener('change', (status) => {
      active = status === 'active';
      if (active) current.refresh();
    });
    const received = Notifications.addNotificationReceivedListener((n) => {
      if (n.request?.content?.data?.type === 'friend_request') current.refresh();
    });
    const response = Notifications.addNotificationResponseReceivedListener(() => current.refresh());
    return () => {
      current.stop(); if (store.current === current) store.current = null;
      clearInterval(timer); appState.remove(); received.remove(); response.remove();
    };
  }, [user?.id, token]);
  // Never show another account's count during the render before effect cleanup.
  const visible = state.owner === owner ? state : { requests: [], loading: false, error: '' };
  return <FriendRequestsContext.Provider value={{ ...visible, refresh }}>{children}</FriendRequestsContext.Provider>;
}
