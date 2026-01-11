import React, { useState, useEffect, useMemo } from 'react';
import { addKnownPlayers, getKnownPlayers, removeKnownPlayer } from '../utils/storage';
import { backendApi } from '../api/backend';

interface PlayerDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (names: string[]) => void;
  existingNames: string[];
}

export const PlayerDirectoryModal: React.FC<PlayerDirectoryModalProps> = ({
  isOpen, onClose, onSelect, existingNames
}) => {

  const [directoryList, setDirectoryList] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  // Load Directory (Local + History)
  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setIsLoading(true);
      // 1. Local Known Players
      const local = new Set(getKnownPlayers());

      // 2. Derive from Backend History
      try {
        const logs = await backendApi.getGameLogs();
        if (logs) {
          logs.forEach(log => {
            log.players.forEach(p => local.add(p.name));
          });
        }
      } catch (e) {
        console.error("Failed to fetch backend history for directory", e);
      }

      setDirectoryList(Array.from(local).sort());
      setIsLoading(false);
    };

    loadData();
  }, [isOpen]);

  // Derived state for filtering
  const filteredDirectory = useMemo(() => {
    return directoryList.filter(name =>
      name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [directoryList, searchTerm]);

  const handleToggle = (name: string) => {
    if (existingNames.includes(name)) return;

    const newSet = new Set(selected);
    if (newSet.has(name)) {
      newSet.delete(name);
    } else {
      newSet.add(name);
    }
    setSelected(newSet);
  };

  const handleAddNew = () => {
    if (!searchTerm.trim()) return;
    const newName = searchTerm.trim();

    // Add to Local
    addKnownPlayers([newName]);

    // Update State
    if (!directoryList.includes(newName)) {
      setDirectoryList(prev => [...prev, newName].sort());
    }

    // Auto select
    const newSet = new Set(selected);
    newSet.add(newName);
    setSelected(newSet);

    setSearchTerm('');
  };

  const handleDelete = (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    if (confirm(`確定要從「本機常用名單」中移除 "${name}" 嗎？\n(注意：如果有戰績歷史，該名字下次可能還會出現)`)) {
      removeKnownPlayer(name);
      // Remove from visual list if it was only local. 
      // If it exists in backend history, we normally "re-discover" it on next load, 
      // but for UI responsiveness we remove it now.
      setDirectoryList(prev => prev.filter(n => n !== name));

      if (selected.has(name)) {
        const newSet = new Set(selected);
        newSet.delete(name);
        setSelected(newSet);
      }
    }
  };

  const handleSubmit = () => {
    onSelect(Array.from(selected));
    onClose();
  };

  const showAddButton = searchTerm.trim() && !filteredDirectory.includes(searchTerm.trim());

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="glass-panel w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-white/10 h-[85vh] flex flex-col bg-[#1a1a20]/95">

        {/* Header */}
        <div className="p-5 border-b border-white/10 flex justify-between items-center bg-white/5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center">
              📚 玩家名冊 (Directory)
            </h2>
            <p className="text-xs text-gray-400">Local + Cloud History</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors text-2xl leading-none">&times;</button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-white/5 shrink-0">
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="🔍 搜尋或新增玩家..."
              className="w-full bg-black/30 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:border-poker-green/50 transition-all"
              autoFocus
            />
            {showAddButton && (
              <button
                onClick={handleAddNew}
                className="absolute right-2 top-2 bottom-2 bg-poker-green/20 text-poker-green text-xs font-bold px-3 rounded-lg hover:bg-poker-green/30 transition-colors"
              >
                + 新增 "{searchTerm}"
              </button>
            )}
          </div>
        </div>

        {/* Grid List */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {isLoading ? (
            <div className="text-center py-10 text-gray-400">
              <div className="animate-spin h-6 w-6 border-2 border-poker-green border-t-transparent rounded-full mx-auto mb-2"></div>
              Loading...
            </div>
          ) : directoryList.length === 0 && !searchTerm ? (
            <div className="text-center text-gray-500 py-10 border border-dashed border-white/5 rounded-xl">
              名冊是空的。<br />
              請輸入名字來建立您的第一個玩家。
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredDirectory.map(name => {
                const isSelected = selected.has(name);
                const isAlreadyInGame = existingNames.includes(name);

                return (
                  <div
                    key={name}
                    onClick={() => handleToggle(name)}
                    className={`
                                  relative group p-3 rounded-xl border cursor-pointer select-none transition-all flex items-center justify-between
                                  ${isAlreadyInGame
                        ? 'bg-white/5 border-white/5 opacity-50 cursor-not-allowed'
                        : isSelected
                          ? 'bg-poker-green/20 border-poker-green text-white shadow-[0_0_10px_rgba(0,220,130,0.1)]'
                          : 'bg-black/20 border-white/10 text-gray-300 hover:bg-white/5 hover:border-white/20'
                      }
                              `}
                  >
                    <span className="truncate text-sm font-medium mr-2">{name}</span>

                    {isAlreadyInGame ? (
                      <span className="text-[10px] text-gray-500 uppercase">In Game</span>
                    ) : isSelected ? (
                      <span className="text-poker-green">✓</span>
                    ) : (
                      <button
                        onClick={(e) => handleDelete(e, name)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-gray-600 hover:text-red-400 transition-opacity"
                        title="從本機移除"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-black/20 shrink-0 flex justify-between items-center">
          <span className="text-sm text-gray-400">已選擇: <span className="text-white font-bold">{selected.size}</span></span>
          <button
            onClick={handleSubmit}
            disabled={selected.size === 0}
            className={`px-6 py-3 rounded-xl font-bold shadow-lg transition-all ${selected.size > 0
                ? 'bg-poker-green text-black hover:bg-emerald-400 hover:scale-105'
                : 'bg-white/10 text-gray-500 cursor-not-allowed'
              }`}
          >
            加入遊戲
          </button>
        </div>
      </div>
    </div>
  );
};