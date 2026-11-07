import React, { useContext, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  AppState,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { EventContext } from '../EventContext';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import styles from './HomeScreen.styles';
import { AuthContext } from '../context/AuthContext';
import { requestNotificationPermission } from '../utils/notifications';
import { EVENT_CATEGORIES, eventMatchesCategory } from '../constants/categories';
import { formatDateDMY } from '../utils/dateHelpers';
import EventSearchControls from '../components/EventSearchControls';
import { selectFeaturedEvents } from '../utils/featuredEvents';
import { getEventImageSource } from '../utils/imageSource';
import { FAMILY_SECTION_NAME, MIN_FAMILY_PLANS, countFamilyPlans } from '../../backend/shared/familyPlans.cjs';

// ✅ AdMob Banner
import { BannerAd, BannerAdSize, TestIds, MobileAds } from 'react-native-google-mobile-ads';

const TICKETMASTER_API_KEY = 'jIIdDB9mZI5gZgJeDdeESohPT4Pl0wdi';

// Category Card Component
function CategoryCard({ category, onPress, eventCount }) {
  return (
    <TouchableOpacity
      style={[styles.categoryCard, { backgroundColor: category.color }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[category.color, `${category.color}cc`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.categoryGradient}
      >
        <View style={styles.categoryIconWrapper}>
          <Ionicons name={category.icon} size={48} color="#fff" />
        </View>
        <Text style={styles.categoryName}>{category.name}</Text>
        <Text style={styles.categoryCount}>{eventCount} eventos</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const eventCtx = useContext(EventContext) || {};
  const locationFilteredEvents = eventCtx.locationFilteredEvents ?? [];
  const { user } = useContext(AuthContext);
  const navigation = useNavigation();
  const [adReady, setAdReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [campaignNow, setCampaignNow] = useState(Date.now());
  const isFocused = useIsFocused();
  const myUserId = user?.id != null ? String(user.id) : null;
  
  const coords = eventCtx.searchCoords ?? null;
  const searchRadius = eventCtx.searchRadius ?? 25;
  const refreshEvents = eventCtx.refreshEvents ?? (() => {});

  useEffect(() => {
    if (isFocused) setCampaignNow(Date.now());
  }, [isFocused]);

  // Expire promotions even when Home is left open or the app resumes from sleep.
  useEffect(() => {
    if (!isFocused) return;
    const updateClock = () => setCampaignNow(Date.now());
    const timer = setInterval(updateClock, 60000);
    const nextBoundary = locationFilteredEvents.flatMap((event) => [
      Date.parse(event.featured_campaign?.startsAt), Date.parse(event.featured_campaign?.endsAt),
    ]).filter((time) => time > Date.now()).sort((a, b) => a - b)[0];
    const boundaryTimer = nextBoundary && nextBoundary - Date.now() < 2147483647
      ? setTimeout(updateClock, nextBoundary - Date.now() + 50) : null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setCampaignNow(Date.now());
    });
    return () => { clearInterval(timer); clearTimeout(boundaryTimer); subscription.remove(); };
  }, [isFocused, locationFilteredEvents, campaignNow]);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await MobileAds().initialize();
        if (mounted) setAdReady(true);
        console.log('✅ MobileAds initialized');
      } catch (e) {
        console.log('❌ MobileAds init error', e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const isCreatedByMe = (ev) => {
    if (!myUserId) return false;
    const createdByRaw = ev.created_by ?? ev.createdById ?? ev.createdBy ?? null;
    return createdByRaw != null && String(createdByRaw) === myUserId;
  };

  // Get upcoming community events in the selected radius.
  const upcomingEvents = useMemo(() => {
    return locationFilteredEvents
      .filter((ev) => !isCreatedByMe(ev));
  }, [locationFilteredEvents, myUserId]);
  const familyCount = useMemo(
    () => countFamilyPlans(upcomingEvents),
    [upcomingEvents]
  );
  const featuredEvents = useMemo(() => selectFeaturedEvents(upcomingEvents, {
    now: campaignNow,
    hasLocation: Boolean(coords && Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)),
    radiusKm: searchRadius,
  }), [upcomingEvents, campaignNow, coords, searchRadius]);
  const normalizeTitleKey = (title = '') => {
    let t = String(title || '').toLowerCase();
    t = t.split('|')[0].trim();
    t = t.replace(/\b(vip|ga|general admission|packages|package|tickets?|presale|early\s?bird)\b/g, '');
    t = t.replace(/[^a-z0-9\s]/g, '');
    t = t.replace(/\s+/g, ' ').trim();
    return t;
  };

  const dedupeEvents = (events = []) => {
    const deduped = [];
    const seenIndexByKey = new Map();
    const hasBuyUrl = (ev) =>
      Boolean(ev?.url || ev?.purchaseUrl || ev?.purchase_url || ev?.buyUrl || ev?.buy_url);

    for (const ev of events) {
      let key;

      if (
        String(ev.type) === 'api' ||
        String(ev.source) === 'ticketmaster' ||
        String(ev.source) === 'atrapalo' ||
        String(ev.source) === 'entradas_awin'
      ) {
        key = normalizeTitleKey(ev.title);
      } else {
        key = `${ev.type}-${ev.id}`;
      }

      if (!seenIndexByKey.has(key)) {
        deduped.push(ev);
        seenIndexByKey.set(key, deduped.length - 1);
      } else {
        const index = seenIndexByKey.get(key);
        if (!hasBuyUrl(deduped[index]) && hasBuyUrl(ev)) {
          deduped[index] = ev;
        }
      }
    }

      return deduped;
    };
  // Count events by category
  const categoryCounts = useMemo(() => {
    const counts = {};

    EVENT_CATEGORIES.forEach((cat) => {
      const eventsInCategory = upcomingEvents.filter((ev) =>
        eventMatchesCategory(ev, cat.slug)
      );

      counts[cat.slug] = dedupeEvents(eventsInCategory).length;
    });

    return counts;
  }, [upcomingEvents]);

  const handleCategoryPress = (category) => {
    navigation.navigate('CategoryEvents', { category: category.slug, categoryName: category.name });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      refreshEvents();
      setTimeout(() => setRefreshing(false), 1200);
    } catch {
      setRefreshing(false);
    }
  };

  const renderCategoryGrid = ({ item }) => (
    <CategoryCard
      category={item}
      eventCount={categoryCounts[item.slug] || 0}
      onPress={() => handleCategoryPress(item)}
    />
  );

  return (
    <View style={styles.container}>
      <EventSearchControls />
      {eventCtx.eventsLoading && <ActivityIndicator color="#1976d2" accessibilityLabel="Buscando eventos en el destino" />}
      {!!eventCtx.eventsError && <Text style={{ color: '#b3261e', marginHorizontal: 20 }}>{eventCtx.eventsError}</Text>}

      <FlatList
        data={EVENT_CATEGORIES}
        keyExtractor={(item) => item.slug}
        renderItem={renderCategoryGrid}
        numColumns={2}
        ListHeaderComponent={
          <View>
            {featuredEvents.length > 0 && (
              <View style={styles.featuredSection}>
                <Text style={styles.featuredHeading}>{eventCtx.destination ? 'Destacados en tu destino' : 'Destacados cerca de ti'}</Text>
                {featuredEvents.map((event) => (
                  <TouchableOpacity
                    key={event.featured_campaign.id}
                    style={styles.featuredCard}
                    accessibilityRole="button"
                    accessibilityLabel={`${event.title}. Promocionado. Ver evento y entradas`}
                    onPress={() => navigation.navigate('EventDetail', { event })}
                  >
                    <Image source={getEventImageSource(event.image)} style={styles.featuredImage} />
                    <View style={styles.featuredBody}>
                      <Text style={styles.featuredBadge}>Promocionado · entradas.com</Text>
                      <Text style={styles.featuredTitle}>{event.title}</Text>
                      <Text style={styles.featuredLocation}>{event.location}</Text>
                      <Text style={styles.featuredLocation}>Próxima función: {formatDateDMY(event.date)}</Text>
                      <Text style={styles.featuredAction}>Ver evento y entradas →</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {familyCount >= MIN_FAMILY_PLANS && (
              <TouchableOpacity
                style={styles.familyCard}
                accessibilityRole="button"
                accessibilityLabel={`${FAMILY_SECTION_NAME}, ${familyCount} planes. Ver planes`}
                onPress={() => navigation.navigate('CategoryEvents', { collection: 'family' })}
              >
                <View style={styles.familyIcon}>
                  <Ionicons name="people-outline" size={24} color="#275b4a" />
                </View>
                <View style={styles.familyBody}>
                  <Text style={styles.familyTitle}>{FAMILY_SECTION_NAME}</Text>
                  <Text style={styles.familySubtitle}>{familyCount} planes para disfrutar juntos</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#275b4a" />
              </TouchableOpacity>
            )}
            <Text style={styles.header}>Explora categorías</Text>
            <Text style={styles.subtitle}>Encuentra eventos que te interesen</Text>
          </View>
        }
        scrollEnabled={true}
        // ✅ sin tocar tu estilo: solo añadimos un paddingBottom para que el banner no tape nada
        contentContainerStyle={[styles.categoriesGridContent, { paddingBottom: 80 }]}
        columnWrapperStyle={{
          justifyContent: 'space-around',
          paddingHorizontal: 12,
          marginBottom: 12,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#1976d2"
            colors={['#1976d2']}
          />
        }
      />

      {/* ✅ BANNER FIJO ABAJO (TEST) */}
      <View style={{ alignItems: 'center' }}>
        <BannerAd
          unitId="ca-app-pub-9396892293971176/3865947873" // Reemplaza con tu ID real
          size={BannerAdSize.BANNER}
          requestOptions={{
            requestNonPersonalizedAdsOnly: true,
          }}
        />
      </View>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('CreateEventScreen')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}
