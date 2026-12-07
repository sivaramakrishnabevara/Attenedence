import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Edit2,
  KeyRound,
  Plus,
  ScanFace,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DepartmentItem, EmployeeItem, OfficeLocation } from '../../types';

export function EmployeesPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [offices, setOffices] = useState<OfficeLocation[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [faceFilter, setFaceFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeItem | null>(null);
  const [resetModalEmp, setResetModalEmp] = useState<EmployeeItem | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Form state
  const [empId, setEmpId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, offRes] = await Promise.all([
        api.get<{ data: EmployeeItem[] }>('/employees'),
        api.get<{ data: DepartmentItem[] }>('/departments'),
        api.get<{ data: OfficeLocation[] }>('/offices'),
      ]);
      setEmployees(empRes.data.data);
      setDepartments(deptRes.data.data);
      setOffices(offRes.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (
        search &&
        !`${e.empId} ${e.name} ${e.email} ${e.designation || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      if (deptFilter && String(e.departmentId) !== deptFilter) return false;
      if (statusFilter && e.employmentStatus !== statusFilter) return false;
      if (faceFilter && e.faceStatus !== faceFilter) return false;
      return true;
    });
  }, [employees, search, deptFilter, statusFilter, faceFilter]);

  const openCreateModal = async () => {
    setEditingEmp(null);
    setEmpId('');
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setDepartmentId('');
    setDesignation('');
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setOfficeId('');
    setPhotoFile(null);
    setModalOpen(true);

    try {
      const res = await api.get<{ empId: string }>('/employees/next-id');
      setEmpId(res.data.empId);
    } catch {
      // ignore
    }
  };

  const openEditModal = (emp: EmployeeItem) => {
    setEditingEmp(emp);
    setEmpId(emp.empId);
    setName(emp.name);
    setEmail(emp.email);
    setPhone(emp.phone || '');
    setPassword('');
    setDepartmentId(emp.departmentId ? String(emp.departmentId) : '');
    setDesignation(emp.designation || '');
    setJoiningDate(emp.joiningDate);
    setOfficeId(emp.officeId ? String(emp.officeId) : '');
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleGenerateId = async () => {
    try {
      const res = await api.get<{ empId: string }>('/employees/next-id');
      setEmpId(res.data.empId);
    } catch (err) {
      showToast('error', 'Failed', extractErrorMessage(err));
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      if (!editingEmp) {
        formData.append('empId', empId);
        formData.append('password', password);
      }
      formData.append('name', name);
      formData.append('email', email);
      if (phone) formData.append('phone', phone);
      if (departmentId) formData.append('departmentId', departmentId);
      if (designation) formData.append('designation', designation);
      formData.append('joiningDate', joiningDate);
      if (officeId) formData.append('officeId', officeId);
      if (photoFile) formData.append('profilePhoto', photoFile);

      if (editingEmp) {
        await api.put(`/employees/${encodeURIComponent(editingEmp.empId)}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('success', 'Updated', `Employee ${editingEmp.empId} updated.`);
      } else {
        await api.post('/employees', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('success', 'Created', `Employee ${empId} created.`);
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      showToast('error', 'Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp: EmployeeItem) => {
    const next = emp.employmentStatus === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/employees/${encodeURIComponent(emp.empId)}/status`, { status: next });
      showToast('success', 'Status updated', `${emp.empId} is now ${next}.`);
      fetchAll();
    } catch (err) {
      showToast('error', 'Failed', extractErrorMessage(err));
    }
  };

  const handleDeleteFace = async (emp: EmployeeItem) => {
    if (!window.confirm(`Delete registered face vectors for ${emp.empId} (${emp.name})?`)) return;
    try {
      await api.delete(`/biometrics/${encodeURIComponent(emp.empId)}`);
      showToast('success', 'Face deleted', `Biometric registration removed for ${emp.empId}.`);
      fetchAll();
    } catch (err) {
      showToast('error', 'Delete failed', extractErrorMessage(err));
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalEmp) return;
    try {
      await api.post(`/employees/${encodeURIComponent(resetModalEmp.empId)}/reset-password`, {
        newPassword,
      });
      showToast('success', 'Password reset', `Updated password for ${resetModalEmp.empId}.`);
      setResetModalEmp(null);
      setNewPassword('');
    } catch (err) {
      showToast('error', 'Reset failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Employees</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage employee profiles, office assignments, and biometric enrollment status.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Add Employee
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            value={faceFilter}
            onChange={(e) => setFaceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Face Statuses</option>
            <option value="registered">Registered</option>
            <option value="not_registered">Not Registered</option>
            <option value="unavailable">Status Unavailable</option>
          </select>
        </div>
      </Card>

      {/* Table */}
      <Card className="p-4">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No employees found"
            description="Add your first employee or adjust your search filters."
            action={
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Add Employee
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Office</th>
                  <th className="py-3 px-3">Face Status</th>
                  <th className="py-3 px-3">Angles</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((emp, idx) => (
                  <tr key={emp.empId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 text-slate-500">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        {emp.profileImage ? (
                          <img
                            src={emp.profileImage}
                            alt={emp.name}
                            className="h-9 w-9 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-blue-100 dark:bg-blue-950 text-[#059669] flex items-center justify-center font-bold text-xs">
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {emp.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {emp.empId} • {emp.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{emp.departmentName}</div>
                      <div className="text-xs text-slate-500">{emp.designation || '-'}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {emp.officeName}
                    </td>
                    <td className="py-3 px-3">
                      {emp.faceStatus === 'registered' && <Badge variant="success">Registered</Badge>}
                      {emp.faceStatus === 'not_registered' && (
                        <Badge variant="warning">Not Registered</Badge>
                      )}
                      {emp.faceStatus === 'unavailable' && (
                        <Badge variant="neutral">Status Unavailable</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3">{emp.registeredAngles}</td>
                    <td className="py-3 px-3">
                      <Badge variant={emp.employmentStatus === 'active' ? 'success' : 'danger'}>
                        {emp.employmentStatus}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/admin/face-registration?empId=${encodeURIComponent(emp.empId)}`)}
                          title="Register / Update Face"
                          className="p-1.5 rounded-lg text-[#059669] hover:bg-[#ECFDF5] dark:hover:bg-blue-950/50"
                        >
                          <ScanFace className="h-4 w-4" />
                        </button>
                        {emp.faceStatus === 'registered' && (
                          <button
                            onClick={() => handleDeleteFace(emp)}
                            title="Delete Face Registration"
                            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(emp)}
                          title="Edit Employee"
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setResetModalEmp(emp)}
                          title="Reset Password"
                          className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          title={emp.employmentStatus === 'active' ? 'Deactivate' : 'Activate'}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {emp.employmentStatus === 'active' ? (
                            <UserX className="h-4 w-4 text-red-500" />
                          ) : (
                            <UserCheck className="h-4 w-4 text-emerald-600" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add/Edit Employee Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmp ? `Edit Employee (${editingEmp.empId})` : 'Add New Employee'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Employee ID</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  disabled={Boolean(editingEmp)}
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value.toUpperCase())}
                  placeholder="EMP-001"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm uppercase disabled:opacity-60"
                />
                {!editingEmp && (
                  <Button type="button" variant="outline" onClick={handleGenerateId} title="Auto-generate ID">
                    <Wand2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Department</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.departmentName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Designation</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Joining Date</label>
              <input
                type="date"
                required
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Assigned Office</label>
              <select
                value={officeId}
                onChange={(e) => setOfficeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Unassigned</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.office_name}
                  </option>
                ))}
              </select>
            </div>

            {!editingEmp && (
              <div>
                <label className="block text-xs font-medium mb-1">Temporary Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">Profile Photo (JPEG/PNG/WebP)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#ECFDF5] file:text-[#059669] file:font-medium"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingEmp ? 'Update Employee' : 'Create Employee'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetModalEmp)}
        onClose={() => setResetModalEmp(null)}
        title={`Reset Password (${resetModalEmp?.empId})`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Set a new password for <strong>{resetModalEmp?.name}</strong>.
          </p>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 characters)"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setResetModalEmp(null)}>
              Cancel
            </Button>
            <Button type="submit">Reset Password</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
