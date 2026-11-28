// src/navigation/TabNavigator.js
import React, { useContext } from 'react';
import { FriendRequestsContext } from '../context/FriendRequestsContext';
import { friendRequestsBadge } from '../utils/friendRequestsStore.cjs';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import FavoritesScreen from '../screens/FavoritesScreen';
import EditEventScreen from '../screens/EditEventScreen';
import FriendsScreen from '../screens/FriendsScreen';


const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const { requests } = useContext(FriendRequestsContext);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = 'home-outline';
          else if (route.name === 'Favorites') iconName = 'star-outline';
          else if (route.name === 'Profile') iconName = 'person-outline';
          else if (route.name === 'Amigos') iconName = 'people-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1976d2',
        tabBarInactiveTintColor: 'gray',
      })}
      >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Inicio' }} />
      <Tab.Screen name="Favorites" component={FavoritesScreen} options={{ title: 'Favoritos' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Perfil' }} />
      <Tab.Screen name="Amigos" component={FriendsScreen} options={{
        tabBarBadge: friendRequestsBadge(requests.length),
        tabBarBadgeStyle: { backgroundColor: '#d32f2f', color: '#fff' },
        tabBarAccessibilityLabel: `Amigos, ${requests.length} solicitudes pendientes`,
      }} />

    </Tab.Navigator>
  );
}
