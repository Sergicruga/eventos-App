const fs = require('node:fs');
const path = require('node:path');

// EAS file variable or the public Android Firebase client config (NOT a private service-account key).
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || config.android?.googleServicesFile || './google-services.json';
  if (!fs.existsSync(path.resolve(__dirname, file))) {
    if (process.env.GOOGLE_SERVICES_JSON || config.android?.googleServicesFile) {
      throw new Error('No se encuentra el archivo de Firebase indicado en GOOGLE_SERVICES_JSON / android.googleServicesFile.');
    }
    return config;
  }
  const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, file), 'utf8'));
  const expected = config.android?.package;
  if (!data.client?.some((c) => c.client_info?.android_client_info?.package_name === expected)) {
    throw new Error(`google-services.json no contiene la aplicación Android ${expected}. No uses una clave privada de cuenta de servicio.`);
  }
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
