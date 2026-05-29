/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import * as XLSX from 'https://cdn.sheetjs.com/xlsx-0.18.5/package/xlsx.mjs';

const LEADERBOARD_KEY = 'sonic-skies-top-scores';

export interface ScoreEntry {
  name: string;
  score: number;
  timestamp: number;
}

export const getLeaderboard = (): ScoreEntry[] => {
  const stored = localStorage.getItem(LEADERBOARD_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored).sort((a: ScoreEntry, b: ScoreEntry) => b.score - a.score);
  } catch (e) {
    return [];
  }
};

export const saveScore = (score: number, playerName: string) => {
  const leaderboard = getLeaderboard();
  const name = playerName.trim() || ("Player " + (leaderboard.length + 1));
  const newEntry: ScoreEntry = {
    name,
    score,
    timestamp: Date.now()
  };
  
  leaderboard.push(newEntry);
  const topTen = leaderboard
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
    
  localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(topTen));
};

export const clearLeaderboard = () => {
  localStorage.removeItem(LEADERBOARD_KEY);
};

export const exportToExcel = () => {
  const data = getLeaderboard().map((entry, index) => ({
    Rank: index + 1,
    Pilot: entry.name,
    Score: entry.score,
    Date: new Date(entry.timestamp).toLocaleString()
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Leaderboard");
  XLSX.writeFile(workbook, `Sonic_Skies_Leaderboard_${Date.now()}.xlsx`);
};
