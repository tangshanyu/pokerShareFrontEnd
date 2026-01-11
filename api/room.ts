import { Player, GameSettings, ChatMessage } from '../types';

const API_BASE_URL = 'http://localhost:8080/api/rooms';

export interface RoomState {
    roomId: string;
    players: Player[];
    settings: GameSettings;
    messages?: ChatMessage[];
}

export const roomApi = {
    async getRoom(roomId: string): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}`);
            if (!res.ok) throw new Error("Failed to fetch room");
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async addPlayer(roomId: string, player: Player): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}/players`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(player)
            });
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async updatePlayer(roomId: string, playerId: string, player: Player): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}/players/${playerId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(player)
            });
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async removePlayer(roomId: string, playerId: string): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}/players/${playerId}`, {
                method: 'DELETE'
            });
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async updateSettings(roomId: string, settings: GameSettings): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}/settings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings)
            });
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async sendMessage(roomId: string, message: ChatMessage): Promise<RoomState | null> {
        try {
            const res = await fetch(`${API_BASE_URL}/${roomId}/messages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(message)
            });
            return await res.json();
        } catch (e) {
            console.error(e);
            return null;
        }
    }
};
