# TiltPCB · 芯动迷途

Tilt your phone to roll a steel ball through a circuit board. Light up contacts 01, 02 and 03 in order. A fall costs two seconds and returns you to your last checkpoint. Race your best run or share a target time with a friend.

[简体中文](README.md) · [MIT License](LICENSE)

<p align="center">
  <img src="docs/game-01.png" width="30%" alt="Level one on a green circuit board">
  <img src="docs/game-02.png" width="30%" alt="Demo run with two live input traces">
  <img src="docs/game-03.png" width="30%" alt="Level three with a challenge time">
</p>
<p align="center">Local simulations of the Chinese game interface</p>

## Run in WeChat DevTools

1. If `game/project.config.json` is missing, run `node scripts/setup.cjs` in the repository root. Existing settings are preserved. You can also copy `config/game.project.json` to `game/project.config.json` manually.
2. Import **game/** as a Mini Game and use your own Mini Game AppID. No npm packages or backend are required. For a separate touch-only build import **touch/**.
3. Drag anywhere on the board or choose **更多 → 自动演示** for a demo. On a phone, tap **开启体感**, grant consent and hold the device steady with its screen facing up to calibrate.

## How it works

The native JavaScript game uses Canvas 2D. A 12-sample baseline compensates for grip angle. A radial dead zone and low-pass filter reduce jitter. Physics runs at a fixed 120 Hz simulation step. Three board layouts and their horizontal mirrors form six levels.

Sensor samples stay in memory. Best times are stored locally, along with ball paths for runs of up to two minutes of simulation time. Players can clear records via **更多 → 清空本机纪录**. Challenge cards carry the level and the best time if available.

Configure accelerometer use and consent for your WeChat account before testing tilt controls. Keep AppIDs in ignored local project files and leave the shared templates blank.

## Tests

Run with Node.js 22 or newer.

```sh
node --test test/engine.test.cjs test/wechat.test.cjs
```

The suite covers all six routes, symmetry, physics, local records, challenge links and consent handling with simulated WeChat APIs. Verify sensor orientation and permission prompts on a phone.
