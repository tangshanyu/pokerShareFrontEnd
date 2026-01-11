import { Player, CalculationResult, GameLog } from '../types';

const STORAGE_KEYS = {
  KNOWN_PLAYERS: 'poker_known_players',
  GAME_RESULTS: 'poker_game_results_log',
  PENDING_UPLOADS: 'poker_pending_uploads'
};

// --- Player Registry (Name Suggestions) ---

export const getKnownPlayers = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KNOWN_PLAYERS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const addKnownPlayers = (names: string[]) => {
  try {
    const current = new Set(getKnownPlayers());
    let hasChanges = false;

    names.forEach(n => {
      if (n && n.trim()) {
        const cleanName = n.trim();
        if (!current.has(cleanName)) {
          current.add(cleanName);
          hasChanges = true;
        }
      }
    });

    if (hasChanges) {
      localStorage.setItem(STORAGE_KEYS.KNOWN_PLAYERS, JSON.stringify(Array.from(current).sort()));
    }
  } catch (e) {
    console.error("Failed to save players", e);
  }
};

export const removeKnownPlayer = (nameToRemove: string) => {
  try {
    let current = getKnownPlayers();
    const initialLen = current.length;
    current = current.filter(n => n !== nameToRemove);

    if (current.length !== initialLen) {
      localStorage.setItem(STORAGE_KEYS.KNOWN_PLAYERS, JSON.stringify(current));
    }
  } catch (e) {
    console.error("Failed to remove player", e);
  }
};

// --- Local History & Pending Uploads ---

export const getGameLogs = (): GameLog[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GAME_RESULTS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const getPendingUploads = (): GameLog[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_UPLOADS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const clearPendingUploads = () => {
  localStorage.removeItem(STORAGE_KEYS.PENDING_UPLOADS);
};

export const saveGameLog = (roomId: string, result: CalculationResult, hostName: string) => {
  try {
    const newEntry: GameLog = {
      roomId,
      timestamp: Date.now(),
      hostName,
      players: result.players.map(p => ({
        name: p.name,
        net: p.netAmount || 0
      }))
    };

    // 1. Save to Local View History
    const logs = getGameLogs();
    const existingIndex = logs.findIndex(l => l.roomId === roomId);
    if (existingIndex !== -1) {
      logs[existingIndex] = newEntry;
    } else {
      logs.unshift(newEntry);
    }
    localStorage.setItem(STORAGE_KEYS.GAME_RESULTS, JSON.stringify(logs));

    // 2. Dual Write: Try to save to Backend immediately
    import('../api/backend').then(({ backendApi }) => {
      backendApi.saveGameLog(newEntry).then(success => {
        if (success) {
          // If successful, we don't need to pending upload it (or remove it if it was there)
          const pending = getPendingUploads();
          const filtered = pending.filter(p => p.roomId !== roomId);
          if (filtered.length !== pending.length) {
            localStorage.setItem(STORAGE_KEYS.PENDING_UPLOADS, JSON.stringify(filtered));
          }
        } else {
          // Fallback to Pending Queue if failed
          addToPending(newEntry);
        }
      });
    }).catch(() => {
      // If import fails (shouldn't happen), fallback
      addToPending(newEntry);
    });

    // Update known players
    addKnownPlayers(result.players.map(p => p.name));

  } catch (e) {
    console.error("Failed to save game log", e);
  }
};

const addToPending = (log: GameLog) => {
  try {
    const pending = getPendingUploads();
    const filtered = pending.filter(p => p.roomId !== log.roomId);
    filtered.push(log);
    localStorage.setItem(STORAGE_KEYS.PENDING_UPLOADS, JSON.stringify(filtered));
  } catch (e) { }
};

export const syncPendingUploads = async () => {
  const pending = getPendingUploads();
  if (pending.length === 0) return;

  const { backendApi } = await import('../api/backend');

  // Process one by one or Promise.all. 
  // We'll do one by one to be safe with rate limits/errors
  const remaining: GameLog[] = [];

  for (const log of pending) {
    const success = await backendApi.saveGameLog(log);
    if (!success) {
      remaining.push(log);
    }
  }

  localStorage.setItem(STORAGE_KEYS.PENDING_UPLOADS, JSON.stringify(remaining));
};

export const clearGameLogs = () => {
  localStorage.removeItem(STORAGE_KEYS.GAME_RESULTS);
};