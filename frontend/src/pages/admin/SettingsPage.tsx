import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { AppSettings } from '../../types';

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function SettingsPage() {
  const { showToast } = useToast();
  const { mode, setMode } = useTheme();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{ data: AppSettings }>('/settings')
      .then((res) => setSettings(res.data.data))
      .catch((err) => showToast('error', 'Failed to load settings', extractErrorMessage(err)));
  }, [showToast]);

  const toggleDay = (day: string) => {
    if (!settings) return;
    const exists = settings.workingDays.includes(day);
    const next = exists
      ? settings.workingDays.filter((d) => d !== day)
      : [...settings.workingDays, day];
    if (next.length === 0) return;
    setSettings({ ...settings, workingDays: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await api.put('/settings', settings);
      showToast('success', 'Settings saved', 'Attendance configuration updated in MySQL.');
    } catch (err) {
      showToast('error', 'Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return null;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure Attendance rules, GPS verification, working days, and appearance.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold">General & Contact</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Organization Display Name</label>
              <input
                type="text"
                value={settings.organizationName}
                onChange={(e) => setSettings({ ...settings, organizationName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Timezone</label>
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Email</label>
              <input
                type="email"
                value={settings.contactEmail || ''}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Phone</label>
              <input
                type="text"
                value={settings.contactPhone || ''}
                onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Footer Privacy Policy Notice</label>
            <textarea
              rows={2}
              value={settings.privacyPolicyText || ''}
              onChange={(e) => setSettings({ ...settings, privacyPolicyText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold">Attendance & GPS Rules</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Office Start Time</label>
              <input
                type="time"
                value={settings.officeStartTime}
                onChange={(e) => setSettings({ ...settings, officeStartTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Office End Time</label>
              <input
                type="time"
                value={settings.officeEndTime}
                onChange={(e) => setSettings({ ...settings, officeEndTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Late Grace (mins)</label>
              <input
                type="number"
                value={settings.lateEntryGraceMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, lateEntryGraceMinutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Working (mins)</label>
              <input
                type="number"
                value={settings.minimumWorkingMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, minimumWorkingMinutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-2">Working Days</label>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const active = settings.workingDays.includes(day);
                return (
                  <button
                    type="button"
                    key={day}
                    onClick={() => toggleDay(day)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 items-center">
            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={settings.gpsVerificationEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, gpsVerificationEnabled: e.target.checked })
                }
                className="rounded text-[#059669]"
              />
              <span>Enable GPS Verification</span>
            </label>
            <div>
              <label className="block text-xs font-medium mb-1">Default Office Radius (m)</label>
              <input
                type="number"
                min={10}
                value={settings.defaultOfficeRadiusMeters}
                onChange={(e) =>
                  setSettings({ ...settings, defaultOfficeRadiusMeters: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max GPS Accuracy (m)</label>
              <input
                type="number"
                min={10}
                value={settings.maxGpsAccuracyMeters}
                onChange={(e) =>
                  setSettings({ ...settings, maxGpsAccuracyMeters: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold">Appearance</h2>
          <div className="flex gap-3">
            {(['light', 'dark', 'system'] as const).map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMode(m)}
                className={`px-4 py-2 rounded-xl text-sm font-medium border capitalize ${
                  mode === m
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {m} Mode
              </button>
            ))}
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save All Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}
