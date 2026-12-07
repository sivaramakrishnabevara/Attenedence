import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  RotateCcw,
  ScanFace,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { CameraPreview } from '../../components/camera/CameraPreview';
import { Badge, Button, Card, Modal } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { EmployeeItem } from '../../types';

const GUIDED_ANGLES = [
  { id: 0, label: 'Front Face', instruction: 'Look straight into the camera with neutral expression.' },
  { id: 1, label: 'Slight Left', instruction: 'Turn your head slightly to the left.' },
  { id: 2, label: 'Slight Right', instruction: 'Turn your head slightly to the right.' },
  { id: 3, label: 'Slight Up', instruction: 'Tilt your chin slightly upward.' },
  { id: 4, label: 'Slight Down', instruction: 'Tilt your chin slightly downward.' },
];

export function FaceRegistrationPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState(searchParams.get('empId') || '');
  const [selectedEmp, setSelectedEmp] = useState<EmployeeItem | null>(null);

  const [capturedImages, setCapturedImages] = useState<(string | null)[]>([null, null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [successAngles, setSuccessAngles] = useState<number | null>(null);

  const captureFnRef = useRef<(() => string | null) | null>(null);

  const loadEmployees = useCallback(async () => {
    try {
      const res = await api.get<{ data: EmployeeItem[] }>('/employees');
      setEmployees(res.data.data);
    } catch (err) {
      showToast('error', 'Failed to load employees', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    const found = employees.find((e) => e.empId === selectedEmpId) || null;
    setSelectedEmp(found);
    setSuccessAngles(null);
  }, [employees, selectedEmpId]);

  const capturedCount = capturedImages.filter(Boolean).length;

  const handleCapture = () => {
    if (!captureFnRef.current) return;
    const dataUrl = captureFnRef.current();
    if (!dataUrl) {
      showToast('warning', 'Camera not ready', 'Please start the camera before capturing.');
      return;
    }
    const updated = [...capturedImages];
    updated[activeSlot] = dataUrl;
    setCapturedImages(updated);

    // Advance to next empty slot
    const nextEmpty = updated.findIndex((img, idx) => img === null && idx > activeSlot);
    if (nextEmpty !== -1) {
      setActiveSlot(nextEmpty);
    } else {
      const anyEmpty = updated.findIndex((img) => img === null);
      if (anyEmpty !== -1) setActiveSlot(anyEmpty);
    }
  };

  const handleResetAll = () => {
    setCapturedImages([null, null, null, null, null]);
    setActiveSlot(0);
    setSuccessAngles(null);
  };

  const submitRegistration = async () => {
    if (!selectedEmp) return;
    const validImages = capturedImages.filter((img): img is string => Boolean(img));
    if (validImages.length === 0) {
      showToast('warning', 'No images', 'Please capture at least 1 image (5 recommended).');
      return;
    }

    setConfirmReplaceOpen(false);
    setSubmitting(true);
    setSuccessAngles(null);

    try {
      const res = await api.post<{ data: { registered_angles: number } }>('/biometrics/register', {
        empId: selectedEmp.empId,
        images: validImages,
      });
      setSuccessAngles(res.data.data.registered_angles);
      showToast('success', 'Face Registered Successfully', `Registered ${res.data.data.registered_angles} angles.`);
      await loadEmployees();
    } catch (err) {
      showToast('error', 'Registration failed', extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterClick = () => {
    if (!selectedEmp) return;
    if (selectedEmp.faceStatus === 'registered') {
      setConfirmReplaceOpen(true);
    } else {
      submitRegistration();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Face Registration</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Authorized administrator enrollment using five guided face angles.
        </p>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-2xl border border-emerald-200 dark:border-blue-900 bg-[#ECFDF5]/70 dark:bg-blue-950/30 p-4 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-[#059669] shrink-0 mt-0.5" />
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          <strong>Biometric Enrollment Notice:</strong> Captured images are sent securely to the Face Recognition API
          to compute 128-dimensional embeddings. Raw biometric images are not stored in MySQL, browser localStorage, or
          application logs. The five angles are guided captures for multi-angle coverage.
        </p>
      </div>

      {/* Employee Selector */}
      <Card className="p-5">
        <div className="grid md:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Select Employee
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => {
                setSelectedEmpId(e.target.value);
                handleResetAll();
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">-- Choose an active employee --</option>
              {employees
                .filter((e) => e.employmentStatus === 'active')
                .map((e) => (
                  <option key={e.empId} value={e.empId}>
                    {e.empId} — {e.name} ({e.departmentName})
                  </option>
                ))}
            </select>
          </div>

          {selectedEmp && (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{selectedEmp.name}</p>
                <p className="text-xs text-slate-500">
                  {selectedEmp.empId} • {selectedEmp.departmentName}
                </p>
              </div>
              <div className="text-right">
                {selectedEmp.faceStatus === 'registered' && <Badge variant="success">Registered</Badge>}
                {selectedEmp.faceStatus === 'not_registered' && (
                  <Badge variant="warning">Not Registered</Badge>
                )}
                {selectedEmp.faceStatus === 'unavailable' && (
                  <Badge variant="neutral">Status Unavailable</Badge>
                )}
                <p className="text-[11px] text-slate-500 mt-1">
                  Angles: {selectedEmp.registeredAngles}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {selectedEmp && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Live Camera */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Step {activeSlot + 1}: {GUIDED_ANGLES[activeSlot].label}
              </span>
              <Badge variant="info">{capturedCount}/5 Captured</Badge>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg">
              {GUIDED_ANGLES[activeSlot].instruction}
            </p>

            <CameraPreview
              overlayGuide="frame"
              scanning={submitting}
              onCameraStateChange={setCameraActive}
              onCaptureReady={(fn) => {
                captureFnRef.current = fn;
              }}
            />

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" onClick={handleCapture} disabled={!cameraActive || submitting}>
                <Camera className="h-4 w-4" />
                {capturedImages[activeSlot] ? 'Retake Image' : 'Capture Image'}
              </Button>
              <Button type="button" variant="outline" onClick={handleResetAll} disabled={submitting}>
                <RotateCcw className="h-4 w-4" />
                Reset All
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleRegisterClick}
                disabled={capturedCount === 0 || submitting}
              >
                <ScanFace className="h-4 w-4" />
                {submitting ? 'Registering...' : 'Register Face'}
              </Button>
            </div>
          </Card>

          {/* Thumbnails & Result */}
          <Card className="p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Captured Angles ({capturedCount}/5)
              </h3>
              <div className="w-32 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#059669] transition-all"
                  style={{ width: `${(capturedCount / 5) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {GUIDED_ANGLES.map((angle, idx) => {
                const img = capturedImages[idx];
                const isSelected = activeSlot === idx;
                return (
                  <div
                    key={angle.id}
                    onClick={() => setActiveSlot(idx)}
                    className={`cursor-pointer rounded-xl border p-2 transition-all ${
                      isSelected
                        ? 'border-[#059669] ring-2 ring-[#059669]/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="aspect-[4/3] rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center relative">
                      {img ? (
                        <>
                          <img src={img} alt={angle.label} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const copy = [...capturedImages];
                              copy[idx] = null;
                              setCapturedImages(copy);
                              setActiveSlot(idx);
                            }}
                            className="absolute top-1 right-1 p-1 rounded-md bg-slate-900/70 text-white hover:bg-red-600"
                            title="Remove"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Empty</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-center text-slate-700 dark:text-slate-300">
                      {angle.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {successAngles !== null && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 flex items-center gap-3"
              >
                <CheckCircle2 className="h-7 w-7 text-[#10B981] shrink-0" />
                <div>
                  <p className="font-semibold text-[#10B981]">Face Registered Successfully</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {selectedEmp.name} ({selectedEmp.empId}) — Registered Angles: {successAngles}
                  </p>
                </div>
              </motion.div>
            )}
          </Card>
        </div>
      )}

      {/* Re-registration Confirmation Modal */}
      <Modal
        open={confirmReplaceOpen}
        onClose={() => setConfirmReplaceOpen(false)}
        title="Confirm Face Re-Registration"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-amber-600">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Employee <strong>{selectedEmp?.empId}</strong> already has registered face vectors.
              Re-registering will atomically replace all previous face vectors. Continue?
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmReplaceOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitRegistration}>Confirm & Replace</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
