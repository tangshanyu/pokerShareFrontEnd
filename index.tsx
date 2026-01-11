import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { RoomManager } from './components/RoomManager';
import { ReportsScreen } from './components/ReportsScreen';
import { getKnownPlayers, addKnownPlayers } from './utils/storage';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);

// --- State Management for Lobby/User ---

interface UserState {
  id: string;
  name: string;
  isHost: boolean;
  initialSettings?: { chip: number; cash: number; gameTitle?: string };
}

// Helper: Generate or retrieve a persistent User ID
const getUserId = () => {
  let id = localStorage.getItem('poker_user_id');
  if (!id) {
    id = Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    localStorage.setItem('poker_user_id', id);
  }
  return id;
};

// Helper: Save Room to History
const saveRoomToHistory = (roomId: string, hostName?: string) => {
  try {
    const key = 'poker_room_history';
    const raw = localStorage.getItem(key);
    let history = raw ? JSON.parse(raw) : [];

    // Remove if exists (to move to top)
    history = history.filter((r: any) => r.roomId !== roomId);

    // Add to top
    history.unshift({
      roomId,
      timestamp: Date.now(),
      hostName: hostName || 'Unknown'
    });

    // Keep last 10
    if (history.length > 10) history.pop();

    localStorage.setItem(key, JSON.stringify(history));
  } catch (e) {
    console.error("Failed to save history", e);
  }
};

const getLocalHistory = () => {
  try {
    const raw = localStorage.getItem('poker_room_history');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

// Helper: Generate Date String YYYYMMDD
const getTodayString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
};

const getDefaultGameTitle = () => {
  const d = new Date();
  return `${d.getMonth() + 1}/${d.getDate()} Poker Night`;
}

// --- User Selector Component (Local Only) ---

interface UserSelectorProps {
  name: string;
  setName: (n: string) => void;
}

const UserSelector = ({ name, setName }: UserSelectorProps) => {
  // Local only version
  const [directoryList, setDirectoryList] = useState<string[]>([]);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newNameInput, setNewNameInput] = useState('');

  useEffect(() => {
    setDirectoryList(getKnownPlayers().sort());
  }, []);

  const handleConfirmNewUser = () => {
    const trimmed = newNameInput.trim();
    if (!trimmed) return;

    // 1. Write to Local Store
    addKnownPlayers([trimmed]);
    setDirectoryList(getKnownPlayers().sort());

    // 2. Select it locally
    setName(trimmed);

    // 3. Switch back to dropdown mode
    setIsCreatingNew(false);
    setNewNameInput('');
  };

  return (
    <div className="space-y-3 transition-all duration-500 ease-out opacity-100 translate-y-0">
      <div className="flex justify-between items-center mb-1">
        <label className={`block text-xs font-bold uppercase transition-colors ${isCreatingNew ? 'text-blue-400' : 'text-poker-green'}`}>
          {isCreatingNew ? '建立新檔案 (Create New)' : '選擇玩家 (Select Player)'}
        </label>

        {!isCreatingNew && (
          <button
            onClick={() => {
              setIsCreatingNew(true);
              setNewNameInput('');
            }}
            className="text-[10px] text-gray-400 hover:text-white underline decoration-dotted underline-offset-2 transition-colors flex items-center"
          >
            <span className="mr-1">+</span> 我是新玩家 (New User)
          </button>
        )}
      </div>

      {isCreatingNew ? (
        <div className="animate-fade-in bg-black/20 p-3 rounded-xl border border-blue-500/30">
          <input
            type="text"
            value={newNameInput}
            onChange={e => setNewNameInput(e.target.value)}
            placeholder="輸入您的名字..."
            className="glass-input w-full rounded-lg py-2 px-3 text-white outline-none focus:border-blue-400 transition-colors mb-3"
            autoFocus
            autoComplete="off"
          />
          <div className="flex space-x-2">
            <button
              onClick={() => setIsCreatingNew(false)}
              className="flex-1 py-2 text-xs text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
            >
              取消 (Cancel)
            </button>
            <button
              onClick={handleConfirmNewUser}
              disabled={!newNameInput.trim()}
              className={`flex-1 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors shadow-lg ${!newNameInput.trim() ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              新增並選取 (Add & Select)
            </button>
          </div>
        </div>
      ) : (
        <div className="relative">
          <select
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`glass-input w-full rounded-xl py-3 px-4 outline-none focus:border-poker-green transition-colors appearance-none cursor-pointer ${!name ? 'text-gray-400' : 'text-white font-bold'}`}
          >
            <option value="" disabled>-- 請選擇您的名字 --</option>
            {directoryList.map((p) => (
              <option key={p} value={p} className="bg-[#1a1a20] text-gray-200">
                {p}
              </option>
            ))}
          </select>

          <div className="absolute right-4 top-1/2 transform -translate-y-1/2 pointer-events-none text-gray-500">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </div>

          {directoryList.length === 0 && (
            <div className="mt-2 text-[10px] text-orange-400">
              ⚠️ 名冊是空的，請點擊上方「我是新玩家」來建立檔案。
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Component: Lobby Screen (The New Home)
const LobbyScreen = ({
  onCreateClick,
  onReportsClick,
  openManager
}: {
  onCreateClick: () => void,
  onReportsClick: () => void,
  openManager: () => void
}) => {
  const [history, setHistory] = useState<any[]>([]);
  const [selectedHistory, setSelectedHistory] = useState("");

  useEffect(() => {
    setHistory(getLocalHistory());
  }, []);

  const handleHistoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const roomId = e.target.value;
    if (roomId) {
      window.location.href = `?room=${roomId}`;
    }
  };

  return (
    <div className="flex flex-col items-center w-full max-w-4xl mx-auto px-4">
      {/* Logo Section */}
      <div onClick={openManager} className="mb-10 text-center cursor-pointer select-none">
        <h1 className="text-5xl md:text-6xl font-bold tracking-tight mb-2">
          Poker<span className="text-poker-green">Pro</span>
        </h1>
        <p className="text-gray-400 text-sm md:text-base tracking-widest uppercase opacity-70">
          Professional Settlement Tool
        </p>
        <span className="text-[10px] text-poker-gold bg-black/40 px-2 py-1 rounded border border-poker-gold/20">Backend Powered</span>
      </div>

      {/* Split Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full mb-10">

        {/* Left: Create Game */}
        <button
          onClick={onCreateClick}
          className="group relative h-48 md:h-64 glass-panel rounded-3xl p-8 flex flex-col justify-between overflow-hidden hover:border-poker-green/50 transition-all duration-300 hover:scale-[1.02]"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-poker-green/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="relative z-10 text-left">
            <div className="w-12 h-12 rounded-full bg-poker-green text-black flex items-center justify-center mb-4 text-2xl font-bold shadow-lg shadow-poker-green/20">
              +
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">開新牌局</h2>
            <p className="text-gray-400 text-sm">Create New Game</p>
          </div>
          <div className="relative z-10 self-end">
            <span className="text-poker-green text-sm font-bold uppercase tracking-wider flex items-center group-hover:translate-x-2 transition-transform">
              Get Started <span className="ml-2">→</span>
            </span>
          </div>
        </button>

        {/* Right: View Records */}
        <button
          onClick={onReportsClick}
          className="group relative h-48 md:h-64 glass-panel rounded-3xl p-8 flex flex-col justify-between overflow-hidden hover:border-poker-gold/50 transition-all duration-300 hover:scale-[1.02]"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-poker-gold/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="relative z-10 text-left">
            <div className="w-12 h-12 rounded-full bg-poker-gold text-black flex items-center justify-center mb-4 text-2xl font-bold shadow-lg shadow-poker-gold/20">
              📊
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">查看戰績</h2>
            <p className="text-gray-400 text-sm">View Analytics</p>
          </div>
          <div className="relative z-10 self-end">
            <span className="text-poker-gold text-sm font-bold uppercase tracking-wider flex items-center group-hover:translate-x-2 transition-transform">
              History <span className="ml-2">→</span>
            </span>
          </div>
        </button>
      </div>

      {/* Bottom: History Dropdown */}
      <div className="w-full max-w-md">
        <div className="relative">
          <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 pointer-events-none">
            🕒
          </div>
          <select
            value={selectedHistory}
            onChange={handleHistoryChange}
            className="w-full bg-black/30 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-gray-300 focus:outline-none focus:border-white/30 appearance-none cursor-pointer hover:bg-black/40 transition-colors"
          >
            <option value="" disabled>快速進入歷史房間 (Recent Rooms)...</option>
            {history.length === 0 ? (
              <option value="" disabled>無歷史紀錄 (No History)</option>
            ) : (
              history.map(r => (
                <option key={r.roomId} value={r.roomId}>
                  {r.roomId} - {new Date(r.timestamp).toLocaleDateString()} ({r.hostName})
                </option>
              ))
            )}
          </select>
          <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 pointer-events-none text-xs">
            ▼
          </div>
        </div>
      </div>
    </div>
  );
}

// Component: Create Room Form (Modified to use Time-based ID)
const CreateRoomForm = ({
  onJoin,
  onBack
}: {
  onJoin: (state: UserState, roomId: string) => void,
  onBack: () => void
}) => {
  const [name, setName] = useState(localStorage.getItem('poker_user_name') || '');
  const [gameTitle, setGameTitle] = useState(getDefaultGameTitle());
  const [chipRatio, setChipRatio] = useState(1000);
  const [cashRatio, setCashRatio] = useState(500);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateSequentialRoomId = () => {
    const datePrefix = getTodayString();
    const now = new Date();
    const timeSuffix = String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0') +
      String(now.getSeconds()).padStart(2, '0');
    return `${datePrefix}${timeSuffix}`;
  };

  const handleCreate = async () => {
    if (!name.trim()) return alert("請先選擇一位玩家 (Please select a player)");

    setIsGenerating(true);

    try {
      localStorage.setItem('poker_user_name', name);

      const newRoomId = generateSequentialRoomId();
      const userId = getUserId();

      localStorage.setItem(`poker_is_host_${newRoomId}`, 'true');
      saveRoomToHistory(newRoomId, name);

      onJoin({
        id: userId,
        name: name,
        isHost: true,
        initialSettings: {
          chip: chipRatio,
          cash: cashRatio,
          gameTitle: gameTitle.trim() || getDefaultGameTitle()
        }
      }, newRoomId);
    } catch (e) {
      alert("建立房間失敗，請稍後再試");
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-panel p-8 md:p-10 rounded-3xl w-full max-w-md mx-4 border border-white/10 shadow-2xl relative overflow-hidden animate-fade-in-up">
      {/* Back Button */}
      <button onClick={onBack} className="absolute top-6 left-6 text-gray-500 hover:text-white transition-colors">
        ← Back
      </button>

      <div className="relative z-10 pt-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-1 tracking-tight">建立新牌局</h1>
          <p className="text-gray-400 text-sm">Configure your game</p>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Game Title (Optional)</label>
            <input
              type="text"
              value={gameTitle}
              onChange={e => setGameTitle(e.target.value)}
              placeholder="e.g. Friday Night Poker"
              className="glass-input w-full rounded-xl py-3 px-4 text-white outline-none focus:border-poker-green"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Chips</label>
              <input
                type="number"
                value={chipRatio}
                onChange={e => setChipRatio(Number(e.target.value))}
                className="glass-input w-full rounded-xl py-3 px-4 text-white outline-none text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Cash ($)</label>
              <input
                type="number"
                value={cashRatio}
                onChange={e => setCashRatio(Number(e.target.value))}
                className="glass-input w-full rounded-xl py-3 px-4 text-white outline-none text-center"
              />
            </div>
          </div>

          <hr className="border-white/5" />

          <UserSelector
            name={name}
            setName={setName}
          />

          <button
            onClick={handleCreate}
            disabled={isGenerating || !name.trim()}
            className={`w-full bg-gradient-to-r from-poker-green to-emerald-600 hover:from-emerald-400 hover:to-poker-green text-black font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(0,220,130,0.3)] transform hover:scale-[1.02] active:scale-[0.98] transition-all mt-4 flex justify-center items-center ${isGenerating || !name.trim() ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isGenerating ? (
              '產生房間 ID...'
            ) : (
              '🚀 開始 (Start)'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// Component: Join Room Form (Inner)
const JoinRoomForm = ({ onJoin, openManager }: { onJoin: (state: UserState) => void, openManager: () => void }) => {
  const [name, setName] = useState(localStorage.getItem('poker_user_name') || '');
  const roomId = new URLSearchParams(window.location.search).get("room");
  const isPreviouslyHost = localStorage.getItem(`poker_is_host_${roomId}`) === 'true';
  const [clickCount, setClickCount] = useState(0);

  const handleJoin = () => {
    if (!name.trim()) return alert("請先選擇一位玩家 (Please select a player)");

    // 1. Local Logic
    localStorage.setItem('poker_user_name', name);
    if (roomId) saveRoomToHistory(roomId, 'Visited');

    const userId = getUserId();

    onJoin({
      id: userId,
      name: name,
      isHost: isPreviouslyHost // Restore host status if they created it
    });
  };

  const handleLogoClick = () => {
    const next = clickCount + 1;
    setClickCount(next);
    if (next >= 5) {
      openManager();
      setClickCount(0);
    }
  };

  return (
    <div className="glass-panel p-8 md:p-10 rounded-3xl w-full max-w-md mx-4 border border-white/10 shadow-2xl relative overflow-hidden">
      <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-gradient-to-br from-blue-500/10 to-transparent animate-spin-slow pointer-events-none"></div>

      <div className="relative z-10">
        <div onClick={handleLogoClick} className="cursor-pointer select-none">
          <h1 className="text-3xl font-bold mb-2 tracking-tight text-center">加入房間</h1>
          <p className="text-gray-400 mb-8 text-center text-sm font-mono tracking-wider bg-white/5 py-2 rounded-lg border border-white/5">{roomId}</p>
        </div>

        <div className="space-y-6">

          <UserSelector
            name={name}
            setName={setName}
          />

          <button
            onClick={handleJoin}
            disabled={!name.trim()}
            className={`w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold text-lg py-4 rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.3)] transform hover:scale-[1.02] active:scale-[0.98] transition-all ${!name.trim() ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            👋 加入遊戲 (Join)
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Main Root Component ---

const Root = () => {
  const [userState, setUserState] = useState<UserState | null>(null);
  const [roomId, setRoomId] = useState<string | null>(new URLSearchParams(window.location.search).get("room"));
  const [isLobbyManagerOpen, setIsLobbyManagerOpen] = useState(false);

  // Navigation State for Home
  const [homeView, setHomeView] = useState<'lobby' | 'create' | 'reports'>('lobby');

  // 0. Reports View
  if (homeView === 'reports') {
    return <ReportsScreen onBack={() => setHomeView('lobby')} />;
  }

  // 1. If no room ID in URL, show Main Menu (Lobby or Create)
  if (!roomId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f13] text-white font-sans relative">
        {homeView === 'create' ? (
          <CreateRoomForm
            onJoin={(user, newRoomId) => {
              setRoomId(newRoomId);
              setUserState(user);
              window.history.pushState({}, '', `?room=${newRoomId}`);
            }}
            onBack={() => setHomeView('lobby')}
          />
        ) : (
          <LobbyScreen
            onCreateClick={() => setHomeView('create')}
            onReportsClick={() => setHomeView('reports')}
            openManager={() => setIsLobbyManagerOpen(true)}
          />
        )}
        <RoomManager
          isOpen={isLobbyManagerOpen}
          onClose={() => setIsLobbyManagerOpen(false)}
        />
      </div>
    );
  }

  // 2. If room ID exists but user hasn't input name yet, show Join Screen
  if (!userState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f13] text-white font-sans relative">
        <JoinRoomForm
          onJoin={(user) => setUserState(user)}
          openManager={() => setIsLobbyManagerOpen(true)}
        />
        <RoomManager
          isOpen={isLobbyManagerOpen}
          onClose={() => setIsLobbyManagerOpen(false)}
        />
      </div>
    );
  }

  // 3. User authenticated, render Room
  return <App currentUser={userState} />;
};

root.render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);