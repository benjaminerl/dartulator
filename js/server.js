// Adresse der Online-Bestenliste. Leer heißt: Es gibt keine, Highscores bleiben auf dem Gerät.
const SERVER = 'https://dartulator.benjaminerl.workers.dev';

// Beim Entwickeln: localhost spricht mit dem lokalen Server, 127.0.0.1 läuft ohne.
const LOCAL = { localhost: 'http://localhost:8787', '127.0.0.1': '' };

export const API = LOCAL[globalThis.location?.hostname] ?? SERVER;
