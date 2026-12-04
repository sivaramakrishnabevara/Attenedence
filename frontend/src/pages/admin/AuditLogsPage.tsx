import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge, Card, EmptyState } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatISTDateTime } from '../../utils/time';

interface AuditLog {
  id: number;
  actor_id: string;
  actor_role: string;
  action: string;
  target_id: string | null;
  description: string;
  created_at: string;
}

export function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    api
      .get<{ data: AuditLog[] }>('/audit-logs')
      .then((res) => setLogs(res.data.data))
      .catch((err) => showToast('error', 'Load failed', extractErrorMessage(err)));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audit Logs</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Security and administrative activity trail.
        </p>
      </div>

      <Card className="p-4">
        {logs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No audit logs yet"
            description="System actions will be recorded here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-3 px-3">Timestamp (IST)</th>
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Target</th>
                  <th className="py-3 px-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500">
                      {formatISTDateTime(l.created_at)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="neutral">{l.actor_role}</Badge>{' '}
                      <span className="text-xs ml-1">{l.actor_id}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs">{l.action}</td>
                    <td className="py-3 px-3 text-xs">{l.target_id || '-'}</td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                      {l.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
