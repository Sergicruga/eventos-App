const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const React = require('react');
const { transformSync } = require('@babel/core');
const root = path.resolve(__dirname, '..');

// Unit-test the real component's callbacks with native primitives mocked.
// This checks its state transitions, not on-device layout or native dialogs.
function controls() {
  const states = [], refs = [];
  let stateCursor = 0, refCursor = 0;
  const context = {
    city: 'Barcelona', coords: { latitude: 41.38, longitude: 2.17 }, searchRadius: 25,
    destination: { city: 'Málaga', label: 'Málaga', latitude: 36.72, longitude: -4.44 },
    startDate: '2099-12-12', endDate: '2099-12-18', applied: [],
    setSearchRadius(value) { this.searchRadius = value; },
    useCurrentLocation() { this.destination = null; },
    setSearchPreferences(value) { this.applied.push(value); },
  };
  const react = { ...React, useContext: () => context, useEffect: () => {},
    useState(initial) { const i = stateCursor++; if (!(i in states)) states[i] = initial; return [states[i], (value) => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
    useRef(initial) { const i = refCursor++; if (!refs[i]) refs[i] = { current: initial }; return refs[i]; },
  };
  const native = { Platform: { OS: 'android' }, Linking: { openURL: async () => {} } };
  for (const name of ['ActivityIndicator', 'Modal', 'ScrollView', 'Text', 'TextInput', 'TouchableOpacity', 'View']) native[name] = name;
  native.StyleSheet = { create: (styles) => styles };
  const source = fs.readFileSync(path.join(root, 'src/components/EventSearchControls.js'), 'utf8');
  const code = transformSync(source, { configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'] }).code;
  const module = { exports: {} };
  const mockRequire = (name) => {
    if (name === 'react') return react;
    if (name === 'react-native') return native;
    if (name.includes('datetimepicker')) return 'DateTimePicker';
    if (name.includes('Ionicons')) return 'Icon';
    if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) };
    if (name.includes('EventContext')) return { EventContext: {} };
    if (name.endsWith('/config')) return { API_URL: 'https://example.invalid' };
    if (name.includes('dateHelpers')) return { formatDateDMY: (date) => date.split('-').reverse().join('-') };
    if (name.endsWith('eventSearch.cjs')) return require('../backend/shared/eventSearch.cjs');
    throw new Error(`Unexpected native dependency: ${name}`);
  };
  new Function('require', 'module', 'exports', code)(mockRequire, module, module.exports);
  return { context, render() { stateCursor = 0; refCursor = 0; return module.exports.default(); } };
}
function find(node, predicate) {
  if (!node) return null;
  if (Array.isArray(node)) return node.map((child) => find(child, predicate)).find(Boolean);
  if (typeof node !== 'object') return null;
  return predicate(node) ? node : find(node.props?.children, predicate);
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  if (node && typeof node === 'object') return text(node.props?.children);
  return node == null || node === false ? '' : String(node);
}

test('search starts collapsed, keeping only the compact summary visible', () => {
  const unit = controls(), tree = unit.render();
  assert.equal(tree.props.children[0].props.accessibilityState.expanded, false);
  assert.equal(tree.props.children[1], false);
  assert.equal(find(tree, (n) => n.type === 'Modal').props.visible, false);
});
test('opening the accordion exposes radii and selection collapses it again', () => {
  const unit = controls();
  unit.render().props.children[0].props.onPress();
  let tree = unit.render();
  assert.equal(tree.props.children[0].props.accessibilityState.expanded, true);
  find(tree, (n) => n.props?.accessibilityLabel === 'Radio de 50 kilómetros').props.onPress();
  tree = unit.render();
  assert.equal(unit.context.searchRadius, 50);
  assert.equal(tree.props.children[1], false);
});
test('canceling destination editing keeps the active filters unchanged', () => {
  const unit = controls();
  unit.render().props.children[0].props.onPress();
  find(unit.render(), (n) => n.type === 'TouchableOpacity' && text(n) === 'Elegir destino').props.onPress();
  let modal = find(unit.render(), (n) => n.type === 'Modal');
  assert.equal(modal.props.visible, true);
  modal.props.onRequestClose();
  assert.equal(find(unit.render(), (n) => n.type === 'Modal').props.visible, false);
  assert.equal(unit.context.applied.length, 0);
});
test('applying destination and dates closes both the modal and the accordion', () => {
  const unit = controls();
  unit.render().props.children[0].props.onPress();
  find(unit.render(), (n) => n.type === 'TouchableOpacity' && text(n) === 'Elegir destino').props.onPress();
  find(unit.render(), (n) => n.type === 'TouchableOpacity' && text(n) === 'Aplicar filtros').props.onPress();
  assert.equal(unit.context.applied.length, 1);
  assert.equal(unit.context.applied[0].destination.city, 'Málaga');
  assert.equal(unit.context.applied[0].endDate, '2099-12-18');
  assert.equal(unit.render().props.children[1], false);
});
test('app, splash, Android and favicon all reference the new brand assets', () => {
  const { expo } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  for (const file of [expo.icon, expo.splash.image, expo.android.adaptiveIcon.foregroundImage, expo.web.favicon]) {
    assert.match(file, /goplan-neon-/);
    const png = PNG.sync.read(fs.readFileSync(path.join(root, file)));
    assert.equal(png.width, png.height);
  }
});
test('adaptive foreground has a transparent safe margin instead of cropping the logo', () => {
  const png = PNG.sync.read(fs.readFileSync(path.join(root, 'assets/goplan-neon-adaptive.png')));
  assert.equal(png.width, 1024);
  assert.equal(png.data[(512 * 1024 + 191) * 4 + 3], 0);
  assert.equal(png.data[(512 * 1024 + 192) * 4 + 3], 255);
});
test('Play listing icon is 512px 32-bit PNG under 1MB', () => {
  const buffer = fs.readFileSync(path.join(root, 'assets/goplan-neon-play-store.png'));
  const png = PNG.sync.read(buffer);
  assert.equal(png.width, 512);
  assert.equal(png.height, 512);
  assert.equal(buffer[25], 6);
  assert.ok(buffer.length <= 1024 * 1024);
});
