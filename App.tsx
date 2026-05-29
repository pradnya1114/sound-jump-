/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useEffect, useState, useCallback, useMemo } from "react";
import GameCanvas from "./components/GameCanvas";
import { GameStatus } from "./types";
import { COLORS, GAME_CONFIG } from "./constants";
import useMicrophonePermission from "./hooks/useMicrophonePermission"
import InfoDialog from './components/InfoDialog.tsx'
import { getLeaderboard, saveScore, ScoreEntry, clearLeaderboard, exportToExcel } from "./utils/leaderboard";

const App: React.FC = () => {
  const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
  const [lastProgress, setLastProgress] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [godMode, setGodmode] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const microphonePermissions = useMicrophonePermission();
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [isGracePeriod, setIsGracePeriod] = useState(false);
  const [isMicSimulated, setIsMicSimulated] = useState(false);
  const [leaderboard, setLeaderboard] = useState<ScoreEntry[]>([]);
  const [playerName, setPlayerName] = useState("");
  const isDeveloperMode = GAME_CONFIG.DEV_ENABLED;

  useEffect(() => {
    setLeaderboard(getLeaderboard());
  }, [status]);

  const startGame = useCallback(async () => {
    if (status === GameStatus.PLAYING) return;

    setIsRequestingMic(true);
    setStatus(GameStatus.PREPARING);
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicStream(stream);
      setIsMicSimulated(false);
      
      setIsGracePeriod(true);
      setStatus(GameStatus.PLAYING);
      setLastProgress(0);

      setTimeout(() => {
        setIsGracePeriod(false);
      }, 3000);

    } catch (err) {
      console.error("Microphone access denied:", err);
      setMicStream(null);
      setIsMicSimulated(true);

      setIsGracePeriod(true);
      setStatus(GameStatus.PLAYING);
      setLastProgress(0);

      setTimeout(() => {
        setIsGracePeriod(false);
      }, 3000);
    } finally {
      setIsRequestingMic(false);
    }
  }, [status]);


  const handleGameOver = useCallback(
    (distanceInPixels: number) => {
      const score = Math.round(distanceInPixels * GAME_CONFIG.SCORE_MULTIPLIER);
      setFinalScore(score);
      saveScore(score, playerName || "Anonymous");
      setStatus(GameStatus.GAMEOVER);
      setLastProgress(distanceInPixels);
    },
    [playerName]
  );

  const handleWin = useCallback(
    (distanceInPixels: number) => {
      const score = Math.round(distanceInPixels * GAME_CONFIG.SCORE_MULTIPLIER);
      setFinalScore(score);
      saveScore(score, playerName || "Anonymous");
      setStatus(GameStatus.WON);
      setLastProgress(distanceInPixels);
    },
    [playerName]
  );

  const resetToStart = useCallback(() => {
    setStatus(GameStatus.IDLE);
    setMicStream(null);
  }, []);

  const isGameOver = status === GameStatus.GAMEOVER || status === GameStatus.WON;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      startGame();
    }
  };

  useEffect(() => {
    if (status === GameStatus.PLAYING) {
      const trulyLostAccess = !micStream && !microphonePermissions.granted;
      if (trulyLostAccess && !isRequestingMic && !isMicSimulated) {
        setStatus(GameStatus.PAUSED);
      }
    }
  }, [status, microphonePermissions.granted, micStream, isRequestingMic, isMicSimulated]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Logic for Start Page
      if (status === GameStatus.IDLE) {
        if (e.key === "Enter" || e.key === "1") {
          startGame();
        }
      }
      
      if (isGameOver) {
        if (e.key === "1") {
          exportToExcel();
        }
        if (e.key === "2") {
          if (confirm("RESET LEADERBOARD?")) {
            clearLeaderboard();
            setLeaderboard([]);
          }
        }
        if (e.key === "Enter") {
          resetToStart();
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [status, isGameOver, startGame, resetToStart]);

  return (
    <div
      className="relative w-full h-full overflow-hidden font-sans select-none"
      style={{ background: `linear-gradient(to bottom, ${COLORS.BG_TOP}, ${COLORS.BG_BOTTOM})` }}
    >
      {/* PERSISTENT LOGO */}
      <div className="absolute top-6 left-6 z-[200]">
        <img 
          src="/src/assets/images/logo.png" 
          alt="Sonic Skies Logo" 
          className="h-12 md:h-28 w-auto drop-shadow-[0_0_15px_rgba(0,242,255,0.5)]"
        />
      </div>

      <GameCanvas 
        micStream={micStream} 
        status={status} 
        onGameOver={handleGameOver} 
        onWin={handleWin} 
        godMode={godMode}
        isMicSimulated={isMicSimulated}
      />

      {/* START PAGE */}
      {status === GameStatus.IDLE && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="text-center p-8 rounded-3xl border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl">
            <h1 className="text-7xl md:text-9xl font-black tracking-tighter mb-4 text-transparent bg-clip-text bg-gradient-to-r from-[#00f2ff] via-[#bc13fe] to-[#ff0055] drop-shadow-[0_2px_10px_rgba(0,242,255,0.5)]">
              SONIC SKIES
            </h1>
            <p className="text-[#00f2ff] text-xl font-medium tracking-widest mb-8 uppercase animate-pulse">
              Voice-Controlled Supersonic Flight
            </p>
            
            <div className="mb-8">
              <input
                type="text"
                placeholder="ENTER PILOT NAME"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                onKeyDown={handleKeyDown}
                className="w-full max-w-sm px-6 py-4 bg-white/10 border border-white/20 rounded-2xl text-white text-center font-bold tracking-widest focus:outline-none focus:border-[#00f2ff] transition-all placeholder:text-white/20"
                maxLength={15}
              />
              <p className="mt-2 text-white/30 text-[10px] tracking-widest uppercase"></p>
            </div>

            <button
              onClick={startGame}
              className="group relative px-12 py-5 bg-gradient-to-r from-[#00f2ff] to-[#bc13fe] rounded-full text-black font-bold text-2xl transition-all hover:scale-110 hover:shadow-[0_0_40px_rgba(0,242,255,0.6)] active:scale-95"
            >
              <span className="relative z-10">INITIATE LAUNCH</span>
              <div className="absolute inset-0 bg-white rounded-full opacity-0 group-hover:opacity-20 transition-opacity" />
            </button>
            <p className="mt-8 text-white/40 text-sm font-mono">POWERED BY YOUR VOLUME</p>
          </div>
        </div>
      )}

      {/* GAME HUD (Only while playing) */}
      {(status === GameStatus.PLAYING || status === GameStatus.PREPARING) && !isGracePeriod && (
        <div className="absolute top-10 right-10 text-right animate-fade-in">
           {/* Progress placeholder or other in-game HUD can go here */}
        </div>
      )}

      {/* LEADERBOARD PAGE */}
      {isGameOver && (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#050b18]/90 backdrop-blur-xl animate-fade-in z-[100] px-4">
          <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            
            {/* Left: Player Score */}
            <div className="flex flex-col items-center justify-center p-12 rounded-[32px] bg-gradient-to-br from-white/10 to-white/5 border border-white/20 shadow-2xl">
              <h2 className="text-3xl font-bold text-white/60 mb-2 uppercase tracking-widest">MISSION COMPLETE</h2>
              <h3 className="text-5xl font-black mb-8 text-[#00f2ff] truncate w-full py-6 text-center">
                {playerName || "PILOT"}
              </h3>
              
              <div className="flex flex-col items-center mb-14">
                <span className="text-[124px] font-black text-white leading-none drop-shadow-[0_0_30px_rgba(0,242,255,0.3)]">
                  {finalScore.toLocaleString()}
                </span>
                <span className="text-[#00f2ff] text-2xl font-bold tracking-[1em] ml-[1em] -mt-1 py-8">POINTS</span>
              </div>

              <div className="w-full h-1 bg-white/10 mb-12 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-[#00f2ff] to-[#bc13fe] transition-all duration-1000 ease-out"
                  style={{ width: '100%' }}
                />
              </div>

              <button
                onClick={resetToStart}
                className="w-full py-6 bg-white text-black rounded-2xl font-black text-2xl hover:bg-[#00f2ff] transition-all active:scale-[0.98] shadow-xl"
              >
                RESTART
              </button>
            </div>

            {/* Right: Leaderboard */}
            <div className="flex flex-col p-8 rounded-[32px] bg-[#0a1731] border border-white/10 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between mb-8 border-b border-white/10 pb-4">
                <div className="flex flex-col">
                  <h2 className="text-2xl font-black text-[#00f2ff] tracking-tight">RANKING</h2>
                  <div className="flex gap-4 mt-1">
                    <button 
                      onClick={() => exportToExcel()}
                      className="text-[10px] text-white/30 hover:text-[#00f2ff] font-bold tracking-widest uppercase transition-colors"
                    >
                      
                    </button>
                    <button 
                      onClick={() => {
                        if (confirm("RESET LEADERBOARD?")) {
                          clearLeaderboard();
                          setLeaderboard([]);
                        }
                      }}
                      className="text-[10px] text-white/30 hover:text-red-500 font-bold tracking-widest uppercase transition-colors"
                    >
                      
                    </button>
                  </div>
                </div>
                <div className="px-3 py-1 bg-[#bc13fe]/20 text-[#bc13fe] rounded-full text-xs font-bold border border-[#bc13fe]/30">TOP 10</div>
              </div>

              <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar">
                {leaderboard.length > 0 ? leaderboard.map((entry, i) => (
                  <div 
                    key={entry.timestamp} 
                    className={`flex items-center justify-between p-4 rounded-xl border ${i === 0 ? 'bg-[#00f2ff]/10 border-[#00f2ff]/30' : 'bg-white/5 border-white/5'}`}
                  >
                    <div className="flex items-center gap-4">
                      <span className={`w-8 font-black ${i === 0 ? 'text-[#00f2ff]' : 'text-white/30'}`}>
                        {i + 1}.
                      </span>
                      <span className="font-bold text-white tracking-tight">{entry.name}</span>
                    </div>
                    <span className={`font-mono font-black ${i === 0 ? 'text-[#00f2ff]' : 'text-white/80'}`}>
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                )) : (
                  <div className="flex flex-col items-center justify-center py-20 text-white/20 italic">
                    No data recorded yet
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Developer Controls */}
      {isDeveloperMode && (
        <div className="absolute left-6 bottom-6 z-[200]">
          <button
            onClick={() => setGodmode(!godMode)}
            className={`px-6 py-2 rounded-full font-bold text-xs border transition-all ${
              godMode ? 'bg-[#00f2ff] text-black border-[#00f2ff]' : 'bg-transparent text-white/40 border-white/20'
            }`}
          >
            GOD MODE: {godMode ? 'ON' : 'OFF'}
          </button>
        </div>
      )}

      {/* Mic Error Overlay */}
      {micError && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/90 backdrop-blur-xl z-[300] p-4">
          <div className="bg-[#050b18] border border-red-500/30 p-12 rounded-[32px] text-center max-w-md">
            <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl">🎤</span>
            </div>
            <h2 className="text-3xl font-black text-white mb-4">COMMS OFFLINE</h2>
            <p className="text-white/60 mb-10 leading-relaxed">
              We couldn't access your microphone. Please enable permissions and try again to control the craft.
            </p>
            <button
              onClick={startGame}
              className="w-full py-5 bg-red-500 text-white rounded-2xl font-bold hover:bg-red-400 transition-all"
            >
              RETRY CONNECTION
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

