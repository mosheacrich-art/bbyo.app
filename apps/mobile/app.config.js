// La configuración está en app.json. Esto solo añade, al compilar la versión de navegador que sirve la API,
// la carpeta en la que va a vivir (EXPO_WEB_BASE=/app): en el móvil no hace falta y no se pone.
module.exports = ({ config }) => {
  const base = process.env.EXPO_WEB_BASE;
  return base ? { ...config, experiments: { ...config.experiments, baseUrl: base } } : config;
};
