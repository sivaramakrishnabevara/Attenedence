import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { HolidayItem } from '../../types';

export function HolidaysPage() {
  const { showToast } = useToast();
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [description, setDescription] = useState('');

  const fetchHolidays = useCallback(async () => {
    try {
      const res = await api.get<{ data: HolidayItem[] }>('/holidays');
      setHolidays(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/holidays', { holidayName, holidayDate, description });
      showToast('success', 'Holiday added', `${holidayName} on ${holidayDate}`);
      setModalOpen(false);
      setHolidayName('');
      setHolidayDate('');
      setDescription('');
      fetchHolidays();
    } catch (err) {
      showToast('error', 'Save failed', extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Remove this holiday?')) return;
    try {
      await api.delete(`/holidays/${id}`);
      showToast('success', 'Removed', 'Holiday removed.');
      fetchHolidays();
    } catch (err) {
      showToast('error', 'Delete failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Holidays</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configured holidays are excluded from absence calculations.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Holiday
        </Button>
      </div>

      {holidays.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Calendar className="h-6 w-6" />}
            title="No holidays configured"
            description="Add public or company holidays here."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {holidays.map((h) => (
            <Card key={h.id} className="p-5 flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[#059669] bg-[#ECFDF5] dark:bg-blue-950/50 px-2.5 py-1 rounded-full">
                  {h.holiday_date}
                </span>
                <h3 className="mt-2.5 font-semibold text-slate-900 dark:text-white">
                  {h.holiday_name}
                </h3>
                {h.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{h.description}</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(h.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Holiday">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Holiday Name</label>
            <input
              type="text"
              required
              value={holidayName}
              onChange={(e) => setHolidayName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Holiday Date</label>
            <input
              type="date"
              required
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Holiday</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
