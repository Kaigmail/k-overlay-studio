import { useEffect, useState } from "react";
import { productionRequest } from "../overlay/production";

type SkillSettings = { syncPersonalPreferences: boolean };

export function useSkillSyncSettings() {
  const [settings, setSettings] = useState<SkillSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    productionRequest<SkillSettings>("skill-settings", {})
      .then(value => { if (active) setSettings(value); })
      .catch(reason => { if (active) setError(String(reason)); });
    return () => { active = false; };
  }, []);
  async function setEnabled(enabled: boolean) {
    setBusy(true);
    setError("");
    try {
      setSettings(await productionRequest<SkillSettings>("skill-settings", { syncPersonalPreferences: enabled }));
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  }
  return { settings, busy, error, setEnabled };
}

export function SkillSyncSetting({ settings, busy, error, setEnabled }: ReturnType<typeof useSkillSyncSettings>) {
  return <div className="production-field">
    <label className="production-preference-toggle">
      <input type="checkbox" checked={settings?.syncPersonalPreferences === true}
        disabled={!settings || busy} onChange={event => void setEnabled(event.currentTarget.checked)} />
      同步偏好到其他 Agent
    </label>
    <small>仅本机。开启后，下次同步会用 Claude 入口的个人偏好覆盖其他入口；关闭不撤销已有副本。公共 Skill 照常同步，不会提交或推送 GitHub。</small>
    {error && <small role="alert">{error}</small>}
  </div>;
}
