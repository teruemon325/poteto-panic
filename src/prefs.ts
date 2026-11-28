// Small per-device conveniences. Failing to read or write them never affects play.
const NAME_KEY = 'poteto-panic:player-name';
const MUTED_KEY = 'poteto-panic:muted';

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered; nothing else to do.
  }
}

export const loadPlayerName = () => read(NAME_KEY) ?? '';
export const savePlayerName = (name: string) => write(NAME_KEY, name);

export const loadMuted = () => read(MUTED_KEY) === '1';
export const saveMuted = (muted: boolean) => write(MUTED_KEY, muted ? '1' : '0');
