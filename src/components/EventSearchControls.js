import React, { useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventContext } from '../EventContext';
import { API_URL } from '../config';
import { formatDateDMY } from '../utils/dateHelpers';
import { localToday, validateDateRange, validCoordinates } from '../../backend/shared/eventSearch.cjs';

const SOURCE_URL = 'https://www.scne.es/productos.html#CartoCiudad';
const toDate = (key) => new Date(`${key || localToday()}T12:00:00`);

export default function EventSearchControls() {
  const context = useContext(EventContext);
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [destination, setDestination] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [picker, setPicker] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef({ serial: 0, controller: null });
  const cancelRequest = () => {
    request.current.serial += 1;
    request.current.controller?.abort();
    setBusy(false);
  };
  useEffect(() => () => { request.current.controller?.abort(); request.current.serial += 1; }, []);
  const open = () => {
    setDestination(context.destination);
    setQuery(context.destination?.city || '');
    setStartDate(context.startDate || '');
    setEndDate(context.endDate || '');
    setResults([]); setError(''); setPicker(null); setVisible(true);
  };
  const close = () => { cancelRequest(); setVisible(false); setPicker(null); };
  async function lookup(path) {
    cancelRequest();
    const serial = request.current.serial;
    const controller = new AbortController();
    request.current.controller = controller;
    setBusy(true); setError('');
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`${API_URL}/locations/${path}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se ha podido buscar el destino.');
      return serial === request.current.serial ? data : null;
    } catch (e) {
      if (serial === request.current.serial) setError(e.name === 'AbortError' ? 'La búsqueda ha tardado demasiado. Inténtalo de nuevo.' : e.message);
      return null;
    } finally {
      clearTimeout(timer);
      if (serial === request.current.serial) setBusy(false);
    }
  }
  const search = async () => {
    if (query.trim().length < 3) { setError('Escribe al menos 3 letras de una ciudad o municipio.'); return; }
    const data = await lookup(`search?q=${encodeURIComponent(query.trim())}`);
    if (data) { setResults(data); if (!data.length) setError('No se han encontrado destinos. Prueba el nombre completo o añade la provincia.'); }
  };
  const choose = async (place) => {
    const data = await lookup(`resolve?id=${encodeURIComponent(place.id)}&type=${encodeURIComponent(place.type)}`);
    if (data) { setDestination(data); setQuery(data.city); setResults([]); }
  };
  const apply = () => {
    if (!destination && (query.trim() || !validCoordinates(context.coords))) { setError('Busca y selecciona un destino de la lista.'); return; }
    if (!validateDateRange(startDate, endDate)) { setError('Selecciona la fecha de llegada y de salida.'); return; }
    try { context.setSearchPreferences({ destination, startDate, endDate }); close(); setExpanded(false); }
    catch (e) { setError(e.message); }
  };
  const onDateChange = (event, date) => {
    const field = picker;
    if (Platform.OS !== 'ios') setPicker(null);
    if (event.type === 'dismissed' || !date) return;
    const key = localToday(date);
    if (field === 'start') {
      setStartDate(key);
      if (!endDate || endDate < key) setEndDate(key);
    } else {
      setEndDate(key);
      if (!startDate) setStartDate(key);
    }
  };
  const minimumKey = picker === 'end' && startDate > localToday() ? startDate : localToday();
  const pickerKey = (picker === 'end' ? endDate : startDate) || minimumKey;
  const pickerValue = toDate(pickerKey < minimumKey ? minimumKey : pickerKey);
  return (
    <View style={s.summary}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityLabel={`Filtros de búsqueda. ${context.destination?.label || context.city || 'Cerca de mí'}. Radio ${context.searchRadius} kilómetros. ${context.startDate ? `${formatDateDMY(context.startDate)} a ${formatDateDMY(context.endDate)}` : 'Próximos eventos'}`}
        accessibilityHint={expanded ? 'Toca para ocultar las opciones' : 'Toca para cambiar ubicación, fechas o radio'}
        style={s.summaryToggle} onPress={() => setExpanded((value) => !value)}>
        <Ionicons name="location-outline" size={22} color="#1976d2" />
        <View style={s.summaryText}>
          <Text style={s.summaryPlace} numberOfLines={1}>{context.destination?.label || context.city || (context.locLoading ? 'Detectando ubicación…' : 'Elegir ubicación')}</Text>
          <Text style={s.summaryDetail} numberOfLines={1}>
            {context.searchRadius} km · {context.startDate ? `${formatDateDMY(context.startDate)} – ${formatDateDMY(context.endDate)}` : 'Próximos eventos'}
          </Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color="#1976d2" />
      </TouchableOpacity>
      {expanded && <View style={s.options}>
      <View style={s.row}>
        <TouchableOpacity accessibilityRole="button" style={[s.mode, !context.destination && s.selected]} onPress={() => { context.useCurrentLocation(); setExpanded(false); }}>
          <Text style={s.modeText}>⌖ Cerca de mí</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={[s.mode, context.destination && s.selected]} onPress={open}>
          <Text style={s.modeText}>Elegir destino</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cambiar destino y fechas" onPress={open}>
        <Text style={s.link}>{context.startDate ? `${formatDateDMY(context.startDate)} – ${formatDateDMY(context.endDate)} · Cambiar fechas` : 'Elegir fechas del viaje'}</Text>
      </TouchableOpacity>
      <Text style={s.help}>Radio de búsqueda</Text>
      <View style={s.row}>
        {[5, 10, 15, 25, 50, 100].map((radius) => (
          <TouchableOpacity key={radius} accessibilityRole="button" accessibilityLabel={`Radio de ${radius} kilómetros`} style={[s.radius, context.searchRadius === radius && s.selected]} onPress={() => { context.setSearchRadius(radius); setExpanded(false); }}>
            <Text style={s.modeText}>{radius} km</Text>
          </TouchableOpacity>
        ))}
      </View>
      </View>}
      <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
        <View style={[s.backdrop, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
          <View style={s.sheet}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
              <Text style={s.title}>¿Dónde quieres hacer planes?</Text>
              <Text style={s.help}>Busca una ciudad o municipio de España. No cambia tu ubicación real ni tu perfil.</Text>
              <TextInput style={s.input} placeholder="Por ejemplo, Málaga o Lloret de Mar" value={query} maxLength={100} returnKeyType="search" autoCorrect={false}
                onChangeText={(text) => { cancelRequest(); setQuery(text); setDestination(null); setResults([]); setError(''); }} onSubmitEditing={search} accessibilityLabel="Ciudad o municipio de destino" />
              <TouchableOpacity accessibilityRole="button" style={s.primary} disabled={busy} onPress={search}><Text style={s.primaryText}>Buscar destino</Text></TouchableOpacity>
              {busy && <ActivityIndicator style={{ margin: 12 }} color="#1976d2" />}
              {results.map((place) => (
                <TouchableOpacity key={`${place.type}:${place.id}`} accessibilityRole="button" style={s.result} disabled={busy} onPress={() => choose(place)}>
                  <Text style={s.place}>{place.label}</Text>
                </TouchableOpacity>
              ))}
              {destination && <Text style={s.chosen}>✓ {destination.label}</Text>}
              {validCoordinates(context.coords) && <TouchableOpacity accessibilityRole="button" onPress={() => { cancelRequest(); setDestination(null); setQuery(''); setResults([]); setError(''); }}><Text style={s.link}>Usar mi ubicación actual</Text></TouchableOpacity>}
              <Text style={s.section}>Fechas del viaje (opcional)</Text>
              <View style={s.row}>
                <TouchableOpacity accessibilityRole="button" style={s.mode} onPress={() => setPicker('start')}><Text style={s.modeText}>Desde: {startDate ? formatDateDMY(startDate) : 'Elegir'}</Text></TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" style={s.mode} onPress={() => setPicker('end')}><Text style={s.modeText}>Hasta: {endDate ? formatDateDMY(endDate) : 'Elegir'}</Text></TouchableOpacity>
              </View>
              {picker && <DateTimePicker mode="date" value={pickerValue} minimumDate={toDate(minimumKey)} onChange={onDateChange} />}
              {picker && Platform.OS === 'ios' && <TouchableOpacity accessibilityRole="button" onPress={() => { onDateChange({ type: 'set' }, pickerValue); setPicker(null); }}><Text style={s.link}>Aceptar fecha</Text></TouchableOpacity>}
              {!!startDate && <TouchableOpacity accessibilityRole="button" onPress={() => { setStartDate(''); setEndDate(''); }}><Text style={s.link}>Quitar fechas</Text></TouchableOpacity>}
              <Text style={s.help}>Se mostrarán los eventos disponibles en nuestras fuentes dentro del radio elegido.</Text>
              {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
              <TouchableOpacity accessibilityRole="link" onPress={() => Linking.openURL(SOURCE_URL).catch(() => {})}><Text style={s.credit}>CartoCiudad · IGN · CC BY 4.0{ '\n' }www.scne.es/productos.html#CartoCiudad</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={s.primary} disabled={busy} onPress={apply}><Text style={s.primaryText}>Aplicar filtros</Text></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={s.cancel} onPress={close}><Text style={s.modeText}>Cancelar</Text></TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  summary: { marginHorizontal: 12, marginBottom: 10, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e9f3', overflow: 'hidden' },
  summaryToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 60 },
  summaryText: { flex: 1, minWidth: 0 },
  summaryPlace: { color: '#234567', fontSize: 15, fontWeight: '600' },
  summaryDetail: { color: '#58687c', fontSize: 12, marginTop: 3 },
  options: { paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: '#e2e9f3' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  mode: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: '#f0f3fa' },
  selected: { backgroundColor: '#dceaff', borderColor: '#1976d2', borderWidth: 1 },
  modeText: { color: '#234567', fontWeight: '600', fontSize: 13 },
  radius: { padding: 7, borderRadius: 12, backgroundColor: '#f0f3fa' },
  place: { color: '#234567', fontSize: 16, fontWeight: '600', marginVertical: 4 },
  help: { color: '#58687c', fontSize: 13, marginVertical: 6, lineHeight: 19 },
  backdrop: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '95%', backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden' },
  content: { padding: 20, paddingBottom: 24 },
  title: { color: '#234567', fontWeight: '700', fontSize: 23, marginBottom: 8 },
  section: { color: '#234567', fontWeight: '700', marginTop: 18 },
  input: { borderWidth: 1, borderColor: '#bbc8da', borderRadius: 12, padding: 14, color: '#234567', marginVertical: 12 },
  primary: { backgroundColor: '#1976d2', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 8 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  result: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#e5eaf1' },
  chosen: { color: '#237342', fontWeight: '600', marginTop: 12 },
  link: { color: '#1976d2', paddingVertical: 12 },
  credit: { color: '#58687c', fontSize: 11, marginVertical: 12 },
  error: { color: '#b3261e', marginVertical: 12 },
  cancel: { padding: 16, alignItems: 'center' },
});
