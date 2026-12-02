import React, { useState } from 'react';
import { ceoApi } from '../../services/ceo';
import { useAuth } from '../../context/AuthContext';
import PortalHeader from '../common/PortalHeader';
import Button from '../common/Button';
import { PieChartCard, BarChartCard } from './charts/ChartCards';
import { useQuery } from '@tanstack/react-query';

const CEOEmployees = () => {
  const { token } = useAuth();
  const [refreshTick, setRefreshTick] = useState(0);
  const employeesQuery = useQuery({
    queryKey: ['ceo-employee-analytics', token, refreshTick],
    queryFn: async () => (await ceoApi.getEmployeeAnalytics(token)).data,
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
  });
  const departmentSummary = employeesQuery.data?.byDepartment ?? [];
  const headcount = employeesQuery.data?.activeInactive ?? [];
  const activeCount = headcount.find(({ label }) => label === 'Active')?.value;
  const inactiveCount = headcount.find(({ label }) => label === 'Inactive')?.value;
  const totalCount = activeCount == null || inactiveCount == null ? null : activeCount + inactiveCount;
  const error = employeesQuery.error?.message;

  return (
    <main className="portal-page">
      <div className="portal-page-inner">
        <PortalHeader
          title="Employees"
          subtitle="Headcount and department-wise distribution"
          icon="groups"
          showSearch={false}
          showNotifications
          showThemeToggle
        >
          <Button type="button" variant="ghost" onClick={() => setRefreshTick((x) => x + 1)}>Refresh</Button>
        </PortalHeader>

      {error && (
        <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs uppercase tracking-wide text-neutral-500">Total Employees</p>
          <p className="text-2xl font-black text-neutral-900 dark:text-neutral-100">{totalCount ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 dark:border-green-900/40 dark:bg-green-900/20">
          <p className="text-xs uppercase tracking-wide text-green-700 dark:text-green-300">Active</p>
          <p className="text-2xl font-black text-green-700 dark:text-green-200">{activeCount ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-neutral-300 bg-neutral-100 p-3 dark:border-neutral-700 dark:bg-neutral-800">
          <p className="text-xs uppercase tracking-wide text-neutral-700 dark:text-neutral-300">Inactive</p>
          <p className="text-2xl font-black text-neutral-800 dark:text-neutral-100">{inactiveCount ?? '—'}</p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {departmentSummary.slice(0, 4).map((d) => (
          <div key={d.department} className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-xs uppercase tracking-wide text-neutral-500">{d.department}</p>
            <p className="text-xl font-bold">{d.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PieChartCard
          title="Employees by Department"
          data={departmentSummary}
          nameKey="department"
          valueKey="value"
        />
        <BarChartCard
          title="Active vs Inactive Employees"
          data={headcount}
          xKey="label"
          bars={[{ key: 'value', label: 'Employees', color: '#16a34a' }]}
        />
      </div>

      </div>
    </main>
  );
};

export default CEOEmployees;
