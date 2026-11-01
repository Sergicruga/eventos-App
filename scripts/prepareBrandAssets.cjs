// Deterministic app-icon packaging. The supplied artwork is never redrawn.
const fs = require('node:fs/promises');
const path = require('node:path');
const { PNG } = require('pngjs');
const { generateImageAsync, generateImageBackgroundAsync, compositeImagesAsync } = require('@expo/image-utils');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'assets/goplan-neon-source.png');
async function resize(size) {
  return (await generateImageAsync({ projectRoot: root }, {
    src: source, width: size, height: size, resizeMode: 'contain', backgroundColor: '#000000', removeTransparency: true,
  })).source;
}
async function main() {
  const icon = await resize(1024);
  const foreground = await resize(640);
  const canvas = await generateImageBackgroundAsync({ width: 1024, height: 1024, resizeMode: 'contain', backgroundColor: 'transparent' });
  const adaptive = await compositeImagesAsync({ foreground, background: canvas, x: 192, y: 192 });
  await fs.writeFile(path.join(root, 'assets/goplan-neon-icon.png'), icon);
  await fs.writeFile(path.join(root, 'assets/goplan-neon-adaptive.png'), adaptive);
  await fs.writeFile(path.join(root, 'assets/goplan-neon-favicon.png'), await resize(96));
  const playIcon = PNG.sync.write(PNG.sync.read(await resize(512)), { colorType: 6 });
  await fs.writeFile(path.join(root, 'assets/goplan-neon-play-store.png'), playIcon);
  console.log('GoPlan: icon 1024, adaptive 1024 with safe inset, favicon 96, Play listing 512.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
