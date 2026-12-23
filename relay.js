// Relay iRacing -> WebSocket (ws://localhost:8182) para overlay.html
// Uso:  npm install irsdk-node ws   &&   node relay.js     (en el PC donde corre iRacing, Windows)
const { IRacingSDK } = require('irsdk-node');
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ port: 8182 });
const sdk = new IRacingSDK();
sdk.startSDK();
const v = (t, k, i = 0) => (t[k] && t[k].value ? t[k].value[i] : undefined);

setInterval(() => {
  if (!wss.clients.size || !sdk.waitForData(16)) return;
  const t = sdk.getTelemetry(), s = sdk.getSessionData();
  if (!t || !s) return;
  const idx = v(t, 'PlayerCarIdx') ?? s.DriverInfo.DriverCarIdx;
  const drivers = s.DriverInfo.Drivers;
  const pos = t.CarIdxPosition.value, est = t.CarIdxF2Time.value, cls = t.CarIdxClassPosition.value;
  const me = drivers.find(d => d.CarIdx === idx);
  const rows = drivers.filter(d => !d.IsSpectator && d.CarIsPaceCar === 0 && pos[d.CarIdx] > 0)
    .sort((a, b) => pos[a.CarIdx] - pos[b.CarIdx])
    .map((d, i, arr) => ({ pos: pos[d.CarIdx], num: d.CarNumber, name: d.UserName,
      gap: i === 0 ? 0 : est[d.CarIdx] - est[arr[0].CarIdx], isPlayer: d.CarIdx === idx }));
  // Relative: diferencia de tiempo con los coches cercanos (por posición en pista)
  const pct = t.CarIdxLapDistPct.value, onTrack = t.CarIdxOnPitRoad.value;
  const lapT = s.DriverInfo.DriverCarEstLapTime || 90;
  const relative = drivers.filter(d => !d.IsSpectator && d.CarIsPaceCar === 0 && pct[d.CarIdx] >= 0)
    .map(d => { let dp = pct[d.CarIdx] - pct[idx]; if (dp > .5) dp -= 1; if (dp < -.5) dp += 1;
      return { num: d.CarNumber, name: d.UserName, rel: dp * lapT, isPlayer: d.CarIdx === idx, pit: !!onTrack[d.CarIdx] }; })
    .sort((a, b) => b.rel - a.rel);
  const mi = relative.findIndex(x => x.isPlayer);
  const relWin = relative.slice(Math.max(0, mi - 3), mi + 4);
  const fuel = v(t, 'FuelLevel'), use = v(t, 'FuelUsePerHour');
  const sessNum = v(t, 'SessionNum');
  const payload = {
    session: { lap: v(t, 'Lap'), totalLaps: s.SessionInfo.Sessions[sessNum]?.SessionLaps === 'unlimited' ? 0 : +s.SessionInfo.Sessions[sessNum]?.SessionLaps || 0,
      timeRemain: v(t, 'SessionTimeRemain'), track: s.WeekendInfo.TrackDisplayName, carClass: me?.CarClassShortName },
    player: { position: pos[idx], speed: v(t, 'Speed') * 3.6, gear: v(t, 'Gear'), rpm: v(t, 'RPM'),
      maxRpm: s.DriverInfo.DriverCarRedLine, throttle: v(t, 'Throttle'), brake: v(t, 'Brake'),
      fuel, fuelLaps: null, lastLap: v(t, 'LapLastLapTime'), bestLap: v(t, 'LapBestLapTime'), delta: v(t, 'LapDeltaToBestLap') },
    standings: rows, relative: relWin };
  const msg = JSON.stringify(payload);
  wss.clients.forEach(c => c.readyState === 1 && c.send(msg));
}, 50);
console.log('Relay listo en ws://localhost:8182');
