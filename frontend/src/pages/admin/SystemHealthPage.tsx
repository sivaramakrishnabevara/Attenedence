import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Cpu, Database, Globe, RefreshCw, ScanFace, Server } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatISTDateTime } from '../../utils/time';

interface HealthData {
  overallStatus: 'All Systems Operational' | 'Partial Service Disruption' | 'Service Unavailable';
  checkedAt: string;
  faceApiMode: string;
  faceApiUrl: string;
  services: {
    frontend?: { status: string };
    backend: { status: string; version: string; responseTimeMs: number };
    database: { status: string; databaseName: string; responseTimeMs: number };
    faceRecognitionApi: {
      status: string;
      apiStatus: string;
      registeredVectors: number;
      storageBackend?: string;
      detectionModel?: string;
      recognitionModel?: string;
      responseTimeMs: number;
    };
  };
}

export function SystemHealthPage() {
  const { showToast } = useToast();
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<HealthData>('/health');
      setHealth(res.data);
    } catch (err) {
      showToast('error', 'Health check failed', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Health</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live connectivity status for Application Backend, MySQL Database, and Face Recognition API.
          </p>
        </div>
        <Button onClick={fetchHealth} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </Button>
      </div>

      {health && (
        <>
          <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Activity className="h-6 w-6 text-[#059669]" />
              <div>
                <p className="text-xs text-slate-500">Overall System Status</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {health.overallStatus}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Environment: <strong>{health.faceApiMode}</strong> • API URL:{' '}
                  <span className="font-mono">{health.faceApiUrl}</span>
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge
                variant={
                  health.overallStatus === 'All Systems Operational'
                    ? 'success'
                    : health.overallStatus === 'Partial Service Disruption'
                      ? 'warning'
                      : 'danger'
                }
              >
                {health.overallStatus}
              </Badge>
              <p className="text-xs text-slate-500 mt-1">
                Last checked: {formatISTDateTime(health.checkedAt)}
              </p>
            </div>
          </Card>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Server className="h-5 w-5 text-[#059669]" />
                  <h3 className="font-semibold">Application Backend</h3>
                </div>
                <Badge variant={health.services.backend.status === 'online' ? 'success' : 'danger'}>
                  {health.services.backend.status}
                </Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Version: {health.services.backend.version}</div>
                <div>Response Time: {health.services.backend.responseTimeMs} ms</div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Database className="h-5 w-5 text-[#3B82F6]" />
                  <h3 className="font-semibold">MySQL Database</h3>
                </div>
                <Badge
                  variant={health.services.database.status === 'connected' ? 'success' : 'danger'}
                >
                  {health.services.database.status}
                </Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Database: {health.services.database.databaseName}</div>
                <div>Response Time: {health.services.database.responseTimeMs} ms</div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ScanFace className="h-5 w-5 text-[#10B981]" />
                  <h3 className="font-semibold">Face Recognition API</h3>
                </div>
                <Badge
                  variant={health.services.faceRecognitionApi.status === 'online' ? 'success' : 'danger'}
                >
                  {health.services.faceRecognitionApi.status}
                </Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>API Status: {health.services.faceRecognitionApi.apiStatus}</div>
                <div>Registered Vectors: {health.services.faceRecognitionApi.registeredVectors}</div>
                <div>Response Time: {health.services.faceRecognitionApi.responseTimeMs} ms</div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Database className="h-5 w-5 text-emerald-600" />
                  <h3 className="font-semibold">Face Embeddings Storage</h3>
                </div>
                <Badge variant={health.services.database.status === 'connected' ? 'success' : 'danger'}>
                  MySQL
                </Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Engine: {health.services.faceRecognitionApi.storageBackend || 'External'}</div>
                <div>Mode: {health.faceApiMode}</div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-5 w-5 text-[#059669]" />
                  <h3 className="font-semibold">Biometric Models</h3>
                </div>
                <Badge variant={health.services.faceRecognitionApi.status === 'online' ? 'success' : 'neutral'}>
                  {health.faceApiMode}
                </Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Detection: {health.services.faceRecognitionApi.detectionModel || 'Face API'}</div>
                <div>Recognition: {health.services.faceRecognitionApi.recognitionModel || '128-d Embeddings'}</div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Globe className="h-5 w-5 text-[#3B82F6]" />
                  <h3 className="font-semibold">Frontend & Environment</h3>
                </div>
                <Badge variant="success">online</Badge>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <div>Origin: {window.location.origin}</div>
                <div>Mode: {health.faceApiMode}</div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
