import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";

function settingsPath() {
  return process.env.K_OVERLAY_SKILL_SETTINGS_FILE || path.join(os.homedir(), ".k-overlay-studio", "skill-settings.json");
}

export function readSkillSettings() {
  let raw;
  try {
    raw = fs.readFileSync(settingsPath(), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return {syncPersonalPreferences: true};
    throw error;
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("无法读取本机编排设置：JSON 无效。"); }
  if (typeof parsed?.syncPersonalPreferences !== "boolean") throw new Error("本机编排设置中的偏好同步开关无效。");
  return {syncPersonalPreferences: parsed.syncPersonalPreferences};
}

export function setSkillPreferenceSync(enabled) {
  if (typeof enabled !== "boolean") throw new Error("偏好同步开关必须为布尔值。");
  const file = settingsPath();
  const result = {syncPersonalPreferences: enabled};
  const temp = path.join(path.dirname(file), ".skill-settings-" + randomUUID() + ".tmp");
  fs.mkdirSync(path.dirname(file), {recursive: true, mode: 0o700});
  try {
    fs.writeFileSync(temp, JSON.stringify(result) + "\n", {flag: "wx", mode: 0o600});
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, {force: true});
  }
  return result;
}
