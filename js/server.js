// Adresse der Online-Bestenliste. Leer heißt: Es gibt noch keine, Highscores bleiben auf dem Gerät.
const SERVER = '';

export const API = globalThis.location?.hostname === 'localhost' ? 'http://localhost:8787' : SERVER;
