import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Edit2, Plus, Power } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DepartmentItem } from '../../types';

export function DepartmentsPage() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await api.get<{ data: DepartmentItem[] }>('/departments');
      setDepartments(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const openModal = (dept?: DepartmentItem) => {
    setEditing(dept || null);
    setName(dept?.departmentName || '');
    setDescription(dept?.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/departments/${editing.id}`, {
          departmentName: name,
          description,
          status: editing.status,
        });
        showToast('success', 'Updated', 'Department updated.');
      } else {
        await api.post('/departments', { departmentName: name, description });
        showToast('success', 'Created', 'Department created.');
      }
      setModalOpen(false);
      fetchDepartments();
    } catch (err) {
      showToast('error', 'Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (dept: DepartmentItem) => {
    const next = dept.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/departments/${dept.id}/status`, { status: next });
      showToast('success', 'Updated', `Department is now ${next}.`);
      fetchDepartments();
    } catch (err) {
      showToast('error', 'Failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Departments</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage organizational departments and view daily attendance rates.
          </p>
        </div>
        <Button onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          Add Department
        </Button>
      </div>

      {departments.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No departments yet"
            description="Create a department to organize employees."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-lg text-slate-900 dark:text-white">
                    {d.departmentName}
                  </h3>
                  <Badge variant={d.status === 'active' ? 'success' : 'danger'}>
                    {d.status}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  {d.description || 'No description'}
                </p>

                <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                  <div>
                    <p className="text-xs text-slate-500">Employees</p>
                    <p className="text-base font-bold">{d.totalEmployees}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Present Today</p>
                    <p className="text-base font-bold text-[#10B981]">{d.presentToday}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Rate</p>
                    <p className="text-base font-bold text-[#059669]">{d.attendancePercentage}%</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button size="sm" variant="outline" onClick={() => openModal(d)}>
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleToggle(d)}>
                  <Power className="h-3.5 w-3.5" />
                  {d.status === 'active' ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Add Department'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Department Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
