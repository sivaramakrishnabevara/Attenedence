import React, { useCallback, useEffect, useState } from 'react';
import { Crosshair, Edit2, MapPin, Plus, UserPlus } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { EmployeeItem, OfficeLocation } from '../../types';

export function OfficesPage() {
  const { showToast } = useToast();
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OfficeLocation | null>(null);
  const [officeName, setOfficeName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('50');
  const [saving, setSaving] = useState(false);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignOfficeId, setAssignOfficeId] = useState('');

  const fetchAll = useCallback(async () => {
    try {
      const [offRes, empRes] = await Promise.all([
        api.get<{ data: OfficeLocation[] }>('/offices'),
        api.get<{ data: EmployeeItem[] }>('/employees'),
      ]);
      setOffices(offRes.data.data);
      setEmployees(empRes.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openModal = (office?: OfficeLocation) => {
    setEditing(office || null);
    setOfficeName(office?.office_name || '');
    setAddress(office?.address || '');
    setLatitude(office ? String(office.latitude) : '');
    setLongitude(office ? String(office.longitude) : '');
    setRadius(office ? String(office.allowed_radius_meters) : '50');
    setModalOpen(true);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast('error', 'Unsupported', 'Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(7));
        setLongitude(pos.coords.longitude.toFixed(7));
        showToast('success', 'Location captured', `Accuracy: ~${Math.round(pos.coords.accuracy)}m`);
      },
      (err) => {
        showToast('error', 'GPS Error', err.message || 'Unable to retrieve current location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        officeName,
        address,
        latitude: Number(latitude),
        longitude: Number(longitude),
        allowedRadiusMeters: Number(radius),
        status: editing?.status || 'active',
      };
      if (editing) {
        await api.put(`/offices/${editing.id}`, payload);
        showToast('success', 'Updated', 'Office location updated.');
      } else {
        await api.post('/offices', payload);
        showToast('success', 'Created', 'Office location created.');
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      showToast('error', 'Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/offices/assign-employee', {
        empId: assignEmpId,
        officeId: Number(assignOfficeId),
      });
      showToast('success', 'Assigned', `Assigned ${assignEmpId} to office.`);
      setAssignModalOpen(false);
      fetchAll();
    } catch (err) {
      showToast('error', 'Assignment failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Office Locations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure office GPS coordinates, allowed radius (default 50m), and employee assignments.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAssignModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Assign Employee
          </Button>
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4" />
            Add Office
          </Button>
        </div>
      </div>

      {offices.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<MapPin className="h-6 w-6" />}
            title="No office locations configured"
            description="Add an office location with coordinates to enable GPS attendance verification."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {offices.map((o) => (
            <Card key={o.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{o.office_name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{o.address}</p>
                </div>
                <Badge variant={o.status === 'active' ? 'success' : 'danger'}>{o.status}</Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                <div>Lat / Lng: {o.latitude}, {o.longitude}</div>
                <div>Allowed Radius: <strong>{o.allowed_radius_meters} meters</strong></div>
                <div>Assigned Employees: <strong>{o.assigned_employees || 0}</strong></div>
              </div>
              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={() => openModal(o)}>
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Office Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Office Location' : 'Add Office Location'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Office Name</label>
            <input
              type="text"
              required
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Office Address</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">Coordinates</span>
            <Button type="button" size="sm" variant="outline" onClick={handleUseCurrentLocation}>
              <Crosshair className="h-3.5 w-3.5" />
              Use Current Location
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Allowed Radius (meters)</label>
            <input
              type="number"
              min={10}
              max={5000}
              required
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Office'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Employee Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Employee to Office"
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Employee</label>
            <select
              required
              value={assignEmpId}
              onChange={(e) => setAssignEmpId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">Select Employee</option>
              {employees.map((e) => (
                <option key={e.empId} value={e.empId}>
                  {e.empId} — {e.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Office Location</label>
            <select
              required
              value={assignOfficeId}
              onChange={(e) => setAssignOfficeId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">Select Office</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.office_name} ({o.allowed_radius_meters}m)
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Assign</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
