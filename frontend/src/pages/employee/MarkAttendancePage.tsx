import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, LogIn, LogOut, MapPin, RefreshCw, ScanFace, XCircle } from 'lucide-react';
import { CameraPreview } from '../../components/camera/CameraPreview';
import { Badge, Button, Card } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useEyeBlinkDetector } from '../../hooks/useEyeBlinkDetector';
import { api, extractErrorMessage } from '../../services/api';
import { AttendanceRecord } from '../../types';
import { formatISTTime, formatMinutesToHours } from '../../utils/time';

interface ActionResult {
  success: boolean;
  title: string;
  subtitle: string;
  details?: {
    empId: string;
    name: string;
    time: string;
    score?: number;
    office?: string | null;
    status?: string;
    workingMinutes?: number;
  };
}

interface GeofenceStatus {
  gpsEnabled: boolean;
  hasActiveOffice: boolean;
  officeName: string | null;
  allowedRadiusMeters: number;
  distanceMeters: number | null;
  withinRadius: boolean | null;
}

export function MarkAttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const captureFnRef = useRef<(() => string | null) | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const [blinkAutoCapture, setBlinkAutoCapture] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [faceStatus, setFaceStatus] = useState<'registered' | 'not_registered' | 'unavailable'>('unavailable');
  const [geofence, setGeofence] = useState<GeofenceStatus | null>(null);
  const [checkingGps, setCheckingGps] = useState(false);
  const [gpsInfo, setGpsInfo] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);

  const checkGeofence = useCallback(async (lat?: number, lng?: number) => {
    try {
      const res = await api.get<{ data: GeofenceStatus }>('/attendance/geofence-status', {
        params: lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
      });
      setGeofence(res.data.data);
      return res.data.data;
    } catch {
      return null;
    }
  }, []);

  const refreshGpsAndGeofence = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setCheckingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const reading = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: Date.now(),
        };
        setGpsInfo(reading);
        await checkGeofence(reading.latitude, reading.longitude);
        setCheckingGps(false);
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied.');
        setCheckingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [checkGeofence]);

  const loadContext = useCallback(async () => {
    try {
      const [todayRes, dashRes, geo] = await Promise.all([
        api.get<{ data: AttendanceRecord | null }>('/attendance/today'),
        api.get('/dashboard/employee'),
        checkGeofence(),
      ]);
      setTodayRecord(todayRes.data.data);
      setFaceStatus(dashRes.data.faceStatus);
      if (geo?.gpsEnabled) {
        refreshGpsAndGeofence();
      }
    } catch {
      // handled gracefully
    }
  }, [checkGeofence, refreshGpsAndGeofence]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const gpsEnabled = Boolean(geofence?.gpsEnabled);

  const fetchGpsPosition = useCallback((): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: number;
  } | null> => {
    return new Promise((resolve) => {
      if (!gpsEnabled) {
        resolve(null);
        return;
      }
      if (!navigator.geolocation) {
        setGpsError('Geolocation is not supported in this browser.');
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const reading = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: Date.now(),
          };
          setGpsInfo(reading);
          setGpsError(null);
          checkGeofence(reading.latitude, reading.longitude);
          resolve(reading);
        },
        (err) => {
          setGpsError(err.message || 'Location permission denied.');
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }, [checkGeofence, gpsEnabled]);

  const handleAttendance = useCallback(
    async (action: 'check-in' | 'check-out') => {
      if (!captureFnRef.current || processing) return;
      const image = captureFnRef.current();
      if (!image) {
        showToast('warning', 'Camera not active', 'Please start your camera before marking attendance.');
        return;
      }

      setProcessing(true);
      setResult(null);

      try {
        const location = await fetchGpsPosition();
        if (gpsEnabled && !location) {
          throw new Error(gpsError || 'GPS location is required for 50m geofencing.');
        }

        const res = await api.post(`/attendance/${action}`, { image, location });
        const d = res.data.data;

        setResult({
          success: true,
          title: res.data.message,
          subtitle: res.data.subMessage,
          details: {
            empId: d.empId,
            name: d.name,
            time: action === 'check-in' ? d.checkInTime : d.checkOutTime,
            score: d.faceScore,
            office: d.officeLocation,
            status: d.attendanceStatus,
            workingMinutes: d.totalWorkingMinutes,
          },
        });
        showToast('success', res.data.message, res.data.subMessage);
        await loadContext();
      } catch (err) {
        const msg = extractErrorMessage(err);
        setResult({
          success: false,
          title: action === 'check-in' ? 'Check-In Rejected' : 'Check-Out Rejected',
          subtitle: msg,
        });
        showToast('error', 'Verification Failed', msg);
      } finally {
        setProcessing(false);
      }
    },
    [fetchGpsPosition, gpsEnabled, gpsError, loadContext, processing, showToast]
  );

  const hasCheckedIn = Boolean(todayRecord?.check_in_time);
  const hasCheckedOut = Boolean(todayRecord?.check_out_time);
  const outsideGeofence = Boolean(gpsEnabled && geofence?.withinRadius === false);
  const noAssignedOffice = Boolean(gpsEnabled && geofence && !geofence.hasActiveOffice);
  const geofenceBlocked = outsideGeofence || noAssignedOffice;
  const canAutoMark =
    cameraActive &&
    blinkAutoCapture &&
    !processing &&
    !geofenceBlocked &&
    (!hasCheckedIn || !hasCheckedOut);

  const { blinkState } = useEyeBlinkDetector({
    videoElement,
    enabled: canAutoMark,
    cooldownMs: 3000,
    onBlink: () => {
      const action = hasCheckedIn ? 'check-out' : 'check-in';
      showToast('info', 'Eye Blink Detected', `Auto-capturing for ${action}...`);
      handleAttendance(action);
    },
  });

  const blinkBanner = !blinkAutoCapture
    ? null
    : hasCheckedOut
      ? 'Attendance completed for today'
      : geofenceBlocked
        ? `Outside ${geofence?.allowedRadiusMeters ?? 50}m office geofence`
        : blinkState === 'loading'
          ? 'Loading eye-blink detector...'
          : blinkState === 'no_face'
            ? 'Position face inside oval'
            : blinkState === 'blinking'
              ? 'Blink detected...'
              : blinkState === 'captured'
                ? 'Verifying...'
                : blinkState === 'unavailable'
                  ? 'Use Check In / Check Out button'
                  : hasCheckedIn
                    ? 'Blink your eyes to Check Out'
                    : 'Blink your eyes to Check In';

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Live Face Attendance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user?.name} ({user?.empId}) • {user?.department || 'Employee'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={faceStatus === 'registered' ? 'success' : 'warning'}>
            <ScanFace className="h-3.5 w-3.5 mr-1" />
            {faceStatus === 'registered'
              ? 'Face Registered'
              : faceStatus === 'not_registered'
                ? 'Face Not Registered'
                : 'Face Status Unavailable'}
          </Badge>
          <Badge
            variant={
              !gpsEnabled
                ? 'neutral'
                : geofence?.withinRadius === true
                  ? 'success'
                  : geofence?.withinRadius === false || noAssignedOffice
                    ? 'danger'
                    : 'info'
            }
          >
            <MapPin className="h-3.5 w-3.5 mr-1" />
            {!gpsEnabled
              ? 'GPS Optional'
              : noAssignedOffice
                ? 'No Office Assigned'
                : geofence?.withinRadius === true
                  ? `Inside ${geofence.allowedRadiusMeters}m Geofence (${Math.round(geofence.distanceMeters || 0)}m)`
                  : geofence?.withinRadius === false
                    ? `Outside ${geofence.allowedRadiusMeters}m Geofence (${Math.round(geofence.distanceMeters || 0)}m)`
                    : `Geofence (${geofence?.allowedRadiusMeters ?? 50}m)`}
          </Badge>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg">
            <span className="text-slate-600 dark:text-slate-300">
              Blink your eyes in front of the camera to auto-capture & verify.
            </span>
            <label className="inline-flex items-center gap-1.5 font-medium text-[#059669] cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={blinkAutoCapture}
                onChange={(e) => setBlinkAutoCapture(e.target.checked)}
                className="rounded text-[#059669]"
              />
              <Eye className="h-3.5 w-3.5" />
              <span>Blink Auto-Capture</span>
            </label>
          </div>

          <CameraPreview
            overlayGuide="oval"
            autoStart={true}
            scanning={processing}
            statusBanner={blinkBanner}
            onCameraStateChange={setCameraActive}
            onVideoElementReady={setVideoElement}
            onCaptureReady={(fn) => {
              captureFnRef.current = fn;
            }}
          />

          <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              onClick={() => handleAttendance('check-in')}
              disabled={!cameraActive || processing || hasCheckedIn || geofenceBlocked}
              className="flex-1 py-3"
            >
              <LogIn className="h-4 w-4" />
              {processing && !hasCheckedIn ? 'Verifying...' : hasCheckedIn ? 'Checked In' : 'Check In'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => handleAttendance('check-out')}
              disabled={!cameraActive || processing || !hasCheckedIn || hasCheckedOut || geofenceBlocked}
              className="flex-1 py-3"
            >
              <LogOut className="h-4 w-4" />
              {processing && hasCheckedIn ? 'Verifying...' : hasCheckedOut ? 'Checked Out' : 'Check Out'}
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Today's Status</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <span className="text-xs text-slate-500">Check In</span>
                <p className="font-bold mt-0.5">{formatISTTime(todayRecord?.check_in_time)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <span className="text-xs text-slate-500">Check Out</span>
                <p className="font-bold mt-0.5">{formatISTTime(todayRecord?.check_out_time)}</p>
              </div>
            </div>
          </Card>

          {gpsEnabled && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Geofencing Status ({geofence?.allowedRadiusMeters ?? 50}m Radius)
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={refreshGpsAndGeofence}
                  disabled={checkingGps}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingGps ? 'animate-spin' : ''}`} />
                  Refresh GPS
                </Button>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Assigned Office: <strong>{geofence?.officeName || 'None assigned'}</strong></div>
                {geofence?.distanceMeters !== null && geofence?.distanceMeters !== undefined && (
                  <div>
                    Distance from Office:{' '}
                    <strong className={geofence.withinRadius ? 'text-[#059669]' : 'text-[#DC2626]'}>
                      {Math.round(geofence.distanceMeters)} meters
                    </strong>{' '}
                    (Allowed: {geofence.allowedRadiusMeters}m)
                  </div>
                )}
                {gpsInfo && (
                  <div>
                    Coordinates: {gpsInfo.latitude.toFixed(5)}, {gpsInfo.longitude.toFixed(5)} (~
                    {Math.round(gpsInfo.accuracy)}m accuracy)
                  </div>
                )}
                {gpsError && <p className="text-[#DC2626] font-medium">{gpsError}</p>}
                {outsideGeofence && (
                  <p className="text-[#DC2626] font-semibold pt-1">
                    You are outside the allowed office location. Attendance cannot be marked.
                  </p>
                )}
                {noAssignedOffice && (
                  <p className="text-[#DC2626] font-semibold pt-1">
                    No active office location is assigned to your account. Contact an administrator.
                  </p>
                )}
              </div>
            </Card>
          )}

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card
                className={`p-5 border-2 ${
                  result.success
                    ? 'border-[#10B981] bg-emerald-50/50 dark:bg-emerald-950/20'
                    : 'border-[#DC2626] bg-red-50/50 dark:bg-red-950/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  {result.success ? (
                    <CheckCircle2 className="h-6 w-6 text-[#10B981] shrink-0" />
                  ) : (
                    <XCircle className="h-6 w-6 text-[#DC2626] shrink-0" />
                  )}
                  <div className="space-y-1">
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">
                      {result.title}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{result.subtitle}</p>
                    {result.details && (
                      <div className="pt-2 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                        <div>Time (IST): {formatISTTime(result.details.time)}</div>
                        {result.details.score !== undefined && (
                          <div>Face Match Score: {result.details.score}%</div>
                        )}
                        {result.details.office && <div>Office: {result.details.office}</div>}
                        {result.details.workingMinutes !== undefined && (
                          <div>Total Worked: {formatMinutesToHours(result.details.workingMinutes)}</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
