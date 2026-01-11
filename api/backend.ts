import { GameLog } from '../types';

// Detect API URL (assuming localhost:8080 for local dev if not specified)
// In production, this might need to be an env var or relative path.
const API_BASE_URL = 'http://localhost:8080/api';

export const backendApi = {
    /**
     * Save a game log to the backend database.
     */
    async saveGameLog(gameLog: GameLog): Promise<boolean> {
        try {
            // Transform Frontend GameLog to Backend GameLog expectation
            // Backend expects:
            // {
            //   roomId: string,
            //   timestamp: number,
            //   hostName: string,
            //   playersJson: string (JSON string of players array)
            // }

            const payload = {
                roomId: gameLog.roomId,
                timestamp: gameLog.timestamp,
                hostName: gameLog.hostName,
                playersJson: JSON.stringify(gameLog.players)
            };

            const response = await fetch(`${API_BASE_URL}/gamelogs`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                console.error(`Backend API Error: ${response.status} ${response.statusText}`);
                return false;
            }

            const savedLog = await response.json();
            console.log("Successfully saved log to backend:", savedLog);
            return true;
        } catch (error) {
            console.error("Failed to save log to backend:", error);
            return false;
        }
    },

    /**
     * Fetch game logs from the backend.
     */
    async getGameLogs(): Promise<GameLog[]> {
        try {
            const response = await fetch(`${API_BASE_URL}/gamelogs`);
            if (!response.ok) {
                throw new Error("Failed to fetch logs");
            }

            const data = await response.json();

            // Transform Backend Response back to Frontend structure
            // Backend returns: { ..., playersJson: string }
            // Frontend needs: { ..., players: object[] }

            return data.map((item: any) => ({
                roomId: item.roomId,
                timestamp: item.timestamp,
                hostName: item.hostName,
                players: item.playersJson ? JSON.parse(item.playersJson) : []
            }));
        } catch (error) {
            console.error("Failed to fetch logs from backend", error);
            return [];
        }
    }
};
