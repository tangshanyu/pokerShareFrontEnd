import React, { useEffect, useState, useMemo } from 'react';
import { GameSettings, GameLog, RoomState } from '../types';
import { backendApi } from '../api/backend';

interface RoomManagerProps {
    isOpen: boolean;
    onClose: () => void;
    settings?: GameSettings;
    updateSettings?: (newSettings: Partial<GameSettings>) => void;
    isHost?: boolean;
}

// --- Inner Component that Connects to Global DB ---
const GlobalStatsView = ({ onClose }: { onClose: () => void }) => {
    const [globalGameLogs, setGlobalGameLogs] = useState<GameLog[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Poll for logs every 30s or just once on load
        const fetchLogs = () => {
            backendApi.getGameLogs().then(logs => {
                setGlobalGameLogs(logs);
                setIsLoading(false);
            }).catch(e => {
                console.error(e);
                setIsLoading(false);
            });
        };
        fetchLogs();
    }, []);

    // Calculate Player Stats from GLOBAL Data
    const playerStats = useMemo(() => {
        if (!globalGameLogs) return [];

        const map = new Map<string, { name: string, gamesPlayed: number, totalNet: number, lastPlayed: number }>();

        globalGameLogs.forEach(log => {
            log.players.forEach(p => {
                const name = p.name;
                if (!map.has(name)) {
                    map.set(name, { name, gamesPlayed: 0, totalNet: 0, lastPlayed: 0 });
                }
                const stat = map.get(name)!;
                stat.gamesPlayed += 1;
                stat.totalNet += p.net;
                if (log.timestamp > stat.lastPlayed) {
                    stat.lastPlayed = log.timestamp;
                }
            });
        });

        return Array.from(map.values()).sort((a, b) => b.totalNet - a.totalNet);
    }, [globalGameLogs]);

    return (
        <div className="h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h3 className="text-xs font-bold text-poker-gold uppercase tracking-wider">Global Database (Server)</h3>
                    <p className="text-[10px] text-gray-400 mt-1">Status: <span className="text-poker-green">Connected</span></p>
                </div>
            </div>

            <div className="flex justify-between items-center mb-2 mt-2">
                <h4 className="text-[10px] font-bold text-gray-500 uppercase">Leaderboard Preview</h4>
                <div className="text-[10px] text-gray-600 bg-white/5 px-2 py-1 rounded">
                    {playerStats.length} Players
                </div>
            </div>

            {isLoading ? (
                <div className="text-center py-12 text-gray-500">
                    <div className="animate-spin h-6 w-6 border-2 border-poker-green border-t-transparent rounded-full mx-auto mb-2"></div>
                    Loading Data...
                </div>
            ) : !globalGameLogs || globalGameLogs.length === 0 ? (
                <div className="text-center py-12 text-gray-500 border border-dashed border-white/10 rounded-xl">
                    <p>Database is empty.</p>
                </div>
            ) : (
                <div className="bg-black/20 rounded-xl border border-white/5 overflow-hidden flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-white/5 text-gray-400 font-medium sticky top-0 backdrop-blur-md">
                            <tr>
                                <th className="p-3">Rank</th>
                                <th className="p-3">Player</th>
                                <th className="p-3 text-right">Games</th>
                                <th className="p-3 text-right">Total Net</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {playerStats.map((stat, i) => (
                                <tr key={stat.name} className="hover:bg-white/5 transition-colors">
                                    <td className="p-3 font-mono text-gray-500 w-12">#{i + 1}</td>
                                    <td className="p-3 font-bold text-white">{stat.name}</td>
                                    <td className="p-3 text-right text-gray-400">{stat.gamesPlayed}</td>
                                    <td className={`p-3 text-right font-mono font-bold text-sm ${stat.totalNet >= 0 ? 'text-poker-green' : 'text-red-400'}`}>
                                        {stat.totalNet >= 0 ? '+' : ''}{stat.totalNet}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

// --- Main Manager Component ---

interface RoomHistory {
    roomId: string;
    timestamp: number;
    hostName: string;
}

interface RoomDto extends RoomState {
    roomId: string; // The backend uses 'roomId', but RoomState interface might use 'roomId' too?
}

export const RoomManager: React.FC<RoomManagerProps> = ({
    isOpen,
    onClose,
    settings,
    updateSettings,
    isHost = false
}) => {
    const [activeTab, setActiveTab] = useState<'dashboard' | 'rooms' | 'local' | 'player_stats'>('dashboard');
    const [history, setHistory] = useState<RoomHistory[]>([]);
    const [activeRooms, setActiveRooms] = useState<RoomDto[]>([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);
    const [roomError, setRoomError] = useState<string | null>(null);

    // Determine mode
    const isLobbyMode = !settings || !updateSettings;

    useEffect(() => {
        if (isOpen) {
            loadHistory();
            fetchActiveRooms();
        }
    }, [isOpen]);

    // Calculate Statistics (Room Based)
    const stats = useMemo(() => {
        const totalRooms = activeRooms.length;
        // Estimate players
        let totalPlayers = 0;
        activeRooms.forEach(r => {
            if (r.players) totalPlayers += r.players.length;
        });

        return {
            totalRooms,
            totalPlayersEstimate: totalPlayers
        };
    }, [activeRooms]);

    const loadHistory = () => {
        try {
            const raw = localStorage.getItem('poker_room_history');
            if (raw) {
                setHistory(JSON.parse(raw));
            } else {
                setHistory([]);
            }
        } catch (e) {
            console.error("Failed to load history");
        }
    };

    const fetchActiveRooms = async () => {
        setIsLoadingRooms(true);
        setRoomError(null);
        try {
            const res = await fetch('http://localhost:8080/api/rooms');
            if (!res.ok) throw new Error("Failed to fetch rooms");
            const data = await res.json(); // Array of RoomStateDto
            setActiveRooms(data);
        } catch (err: any) {
            console.error(err);
            setRoomError(err.message || "Failed to load active rooms");
        } finally {
            setIsLoadingRooms(false);
        }
    };

    const switchRoom = (roomId: string) => {
        window.location.href = `?room=${roomId}`;
    };

    const clearHistory = () => {
        if (window.confirm("確定要清除本機的房間瀏覽紀錄嗎？")) {
            localStorage.removeItem('poker_room_history');
            loadHistory();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 animate-fade-in">
            <div className="glass-panel w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl bg-[#0a0a0f] border border-red-500/20 flex flex-col max-h-[90vh]">

                {/* Header - Admin Style */}
                <div className="p-5 border-b border-white/10 flex justify-between items-center bg-red-900/10 shrink-0">
                    <div className="flex items-center space-x-3">
                        <div className="bg-red-500/20 p-2 rounded-lg border border-red-500/30 text-red-500">
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white">System Admin</h2>
                            <p className="text-[10px] text-red-400 font-mono tracking-widest uppercase">Restricted Access (Java Backend)</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors text-2xl leading-none">&times;</button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-white/5 bg-black/20 overflow-x-auto">
                    <button
                        onClick={() => setActiveTab('dashboard')}
                        className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-medium transition-colors ${activeTab === 'dashboard' ? 'text-poker-green border-b-2 border-poker-green bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        📊 Dashboard
                    </button>
                    <button
                        onClick={() => setActiveTab('player_stats')}
                        className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-medium transition-colors ${activeTab === 'player_stats' ? 'text-poker-gold border-b-2 border-poker-gold bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        🏆 DB & Stats
                    </button>
                    <button
                        onClick={() => setActiveTab('rooms')}
                        className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-medium transition-colors ${activeTab === 'rooms' ? 'text-poker-green border-b-2 border-poker-green bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        🌍 Active Rooms (RAM)
                    </button>
                    <button
                        onClick={() => setActiveTab('local')}
                        className={`flex-1 py-3 px-4 whitespace-nowrap text-sm font-medium transition-colors ${activeTab === 'local' ? 'text-poker-green border-b-2 border-poker-green bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        🕒 Local History
                    </button>
                </div>

                <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-gradient-to-b from-[#0a0a0f] to-[#111]">

                    {/* TAB: DASHBOARD */}
                    {activeTab === 'dashboard' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                                    <div className="text-gray-500 text-xs uppercase font-bold mb-1">Active Rooms</div>
                                    <div className="text-2xl font-mono text-white">{isLoadingRooms ? '...' : stats.totalRooms}</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                                    <div className="text-blue-400 text-xs uppercase font-bold mb-1">Active Players</div>
                                    <div className="text-2xl font-mono text-white">{isLoadingRooms ? '...' : `${stats.totalPlayersEstimate}`}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB: PLAYER STATS (Connects to Global DB Room) */}
                    {activeTab === 'player_stats' && (
                        <GlobalStatsView onClose={onClose} />
                    )}

                    {/* TAB: GLOBAL ROOMS */}
                    {activeTab === 'rooms' && (
                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Server RAM State</h3>
                                <button onClick={fetchActiveRooms} className="text-xs bg-white/5 hover:bg-white/10 px-2 py-1 rounded text-white transition-colors">Refresh</button>
                            </div>

                            {isLoadingRooms ? (
                                <div className="py-12 flex justify-center text-gray-500">
                                    <div className="animate-spin h-6 w-6 border-2 border-gray-500 border-t-transparent rounded-full"></div>
                                </div>
                            ) : roomError ? (
                                <div className="bg-red-500/10 p-4 rounded-xl border border-red-500/20 text-red-300 text-xs">
                                    Error: {roomError}
                                </div>
                            ) : activeRooms.length === 0 ? (
                                <div className="text-center py-8 text-gray-500 border border-dashed border-white/5 rounded-xl">
                                    No active rooms in RAM.
                                </div>
                            ) : (
                                <div className="bg-black/20 rounded-xl border border-white/5 overflow-hidden max-h-[400px] overflow-y-auto custom-scrollbar">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-white/5 text-gray-400 font-medium">
                                            <tr>
                                                <th className="p-3">Room ID</th>
                                                <th className="p-3">Players</th>
                                                <th className="p-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {activeRooms.map(room => (
                                                <tr key={room.roomId} className="hover:bg-white/5 transition-colors group">
                                                    <td className="p-3 font-mono text-blue-300">{room.roomId}</td>
                                                    <td className="p-3 text-gray-400">{room.players ? room.players.length : 0}</td>
                                                    <td className="p-3 text-right">
                                                        <button
                                                            onClick={() => switchRoom(room.roomId)}
                                                            className="text-gray-500 hover:text-white group-hover:underline px-2 py-1"
                                                        >
                                                            View
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB: LOCAL HISTORY */}
                    {activeTab === 'local' && (
                        <div>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Device History</h3>
                                {history.length > 0 && (
                                    <button onClick={clearHistory} className="text-xs text-red-400 hover:text-red-300">Clear All</button>
                                )}
                            </div>

                            <div className="space-y-2">
                                {history.length === 0 && (
                                    <div className="text-center py-8 text-gray-600 text-sm border border-dashed border-white/5 rounded-xl">
                                        No history on this device.
                                    </div>
                                )}
                                {history.map((room) => {
                                    const isCurrent = window.location.search.includes(room.roomId);
                                    return (
                                        <div
                                            key={room.roomId}
                                            onClick={() => !isCurrent && switchRoom(room.roomId)}
                                            className={`p-3 rounded-lg flex justify-between items-center border transition-all ${isCurrent
                                                ? 'bg-poker-green/5 border-poker-green/30 cursor-default'
                                                : 'bg-white/5 border-transparent hover:bg-white/10 cursor-pointer'
                                                }`}
                                        >
                                            <div>
                                                <div className={`font-mono text-sm ${isCurrent ? 'text-poker-green' : 'text-gray-300'}`}>
                                                    {room.roomId}
                                                </div>
                                                <div className="text-[10px] text-gray-500">
                                                    {new Date(room.timestamp).toLocaleString()} • Host: {room.hostName}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};