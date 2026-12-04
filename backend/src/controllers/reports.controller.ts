import { Request, Response } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '../config/database';
import { escapeCsvField, sanitizeSpreadsheetCell } from '../utils/csvSafety';
import { formatISTDateTime, formatISTTimeOnly, getISTDateString } from '../utils/timezone';
import { NotFoundError } from '../utils/errors';

interface ReportFilter {
  startDate: string;
  endDate: string;
  departmentId?: number | null;
  officeId?: number | null;
  empId?: string | null;
  status?: string | null;
  reportType?: string;
}

function parseReportFilters(req: Request, defaultRangeDays = 0): ReportFilter {
  const todayIST = getISTDateString();
  let startDate = req.query.startDate ? String(req.query.startDate) : todayIST;
  let endDate = req.query.endDate ? String(req.query.endDate) : todayIST;

  if (req.query.month && req.query.year) {
    const y = Number(req.query.year);
    const m = Number(req.query.month);
    const lastDay = new Date(y, m, 0).getDate();
    startDate = `${y}-${String(m).padStart(2, '0')}-01`;
    endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  } else if (req.query.year && !req.query.startDate) {
    const y = Number(req.query.year);
    startDate = `${y}-01-01`;
    endDate = `${y}-12-31`;
  } else if (defaultRangeDays > 0 && !req.query.startDate) {
    const d = new Date(`${todayIST}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - defaultRangeDays);
    startDate = d.toISOString().slice(0, 10);
  }

  return {
    startDate,
    endDate,
    departmentId: req.query.departmentId ? Number(req.query.departmentId) : null,
    officeId: req.query.officeId ? Number(req.query.officeId) : null,
    empId: req.query.empId ? String(req.query.empId).trim() : null,
    status: req.query.status ? String(req.query.status).trim() : null,
    reportType: req.query.reportType ? String(req.query.reportType) : 'daily',
  };
}

async function fetchReportData(filter: ReportFilter) {
  const conditions = ['a.attendance_date BETWEEN ? AND ?'];
  const params: unknown[] = [filter.startDate, filter.endDate];

  if (filter.departmentId) {
    conditions.push('e.department_id = ?');
    params.push(filter.departmentId);
  }
  if (filter.officeId) {
    conditions.push('eoa.office_id = ?');
    params.push(filter.officeId);
  }
  if (filter.empId) {
    conditions.push('a.emp_id = ?');
    params.push(filter.empId);
  }
  if (filter.status) {
    conditions.push('a.attendance_status = ?');
    params.push(filter.status);
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT a.*, e.name AS employee_name, e.email, d.department_name, o.office_name
     FROM attendance a
     JOIN employees e ON e.emp_id = a.emp_id
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN employee_office_assignments eoa ON eoa.emp_id = e.emp_id
     LEFT JOIN office_locations o ON o.id = eoa.office_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.attendance_date DESC, e.emp_id ASC`,
    params
  );

  const [empCountRows, leaveRows] = await Promise.all([
    query<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM employees WHERE employment_status = 'active'"),
    query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM leave_requests WHERE status = 'approved' AND from_date <= ? AND to_date >= ?",
      [filter.endDate, filter.startDate]
    ),
  ]);

  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;
  let totalMinutes = 0;

  for (const r of rows) {
    if (r.attendance_status === 'present') presentDays++;
    if (r.attendance_status === 'late') {
      lateDays++;
      presentDays++;
    }
    if (r.attendance_status === 'absent') absentDays++;
    totalMinutes += Number(r.total_working_minutes || 0);
  }

  return {
    records: rows,
    summary: {
      totalEmployees: Number(empCountRows[0]?.cnt || 0),
      totalRecords: rows.length,
      presentDays,
      lateDays,
      absentDays,
      leaveRequestsCount: Number(leaveRows[0]?.cnt || 0),
      totalWorkingHours: Math.round((totalMinutes / 60) * 100) / 100,
    },
  };
}

export async function getDailyReport(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 0);
  const data = await fetchReportData(filter);
  res.json({ success: true, period: filter, ...data });
}

export async function getWeeklyReport(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 6);
  const data = await fetchReportData(filter);
  res.json({ success: true, period: filter, ...data });
}

export async function getMonthlyReport(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 29);
  const data = await fetchReportData(filter);
  res.json({ success: true, period: filter, ...data });
}

export async function getYearlyReport(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 364);
  const data = await fetchReportData(filter);
  res.json({ success: true, period: filter, ...data });
}

export async function getEmployeeReport(req: Request, res: Response): Promise<void> {
  const empId = String(req.params.empId || '').trim();
  const empRows = await query<RowDataPacket[]>(
    `SELECT e.emp_id, e.name, e.email, e.designation, d.department_name
     FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id
     WHERE e.emp_id = ? LIMIT 1`,
    [empId]
  );
  if (!empRows.length) throw new NotFoundError('Employee not found.');

  const filter = parseReportFilters(req, 29);
  filter.empId = empId;
  const data = await fetchReportData(filter);
  res.json({ success: true, employee: empRows[0], period: filter, ...data });
}

export async function exportExcel(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 29);
  const { records, summary } = await fetchReportData(filter);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Attendance';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Attendance Report');

  sheet.mergeCells('A1:J1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'Attendance — Employee Attendance Report';
  titleCell.font = { size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

  sheet.mergeCells('A2:J2');
  sheet.getCell('A2').value = `Period: ${filter.startDate} to ${filter.endDate} | Generated (IST): ${formatISTDateTime(new Date())}`;
  sheet.getCell('A2').font = { size: 10, color: { argb: 'FF475569' } };

  sheet.addRow([]);

  const headers = [
    'Employee ID',
    'Employee Name',
    'Department',
    'Office',
    'Date',
    'Check In (IST)',
    'Check Out (IST)',
    'Working Hours',
    'Face Score (%)',
    'Status',
  ];

  const headerRow = sheet.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  for (const r of records) {
    const hours = `${Math.floor(Number(r.total_working_minutes || 0) / 60)}h ${Number(r.total_working_minutes || 0) % 60}m`;
    const row = sheet.addRow([
      sanitizeSpreadsheetCell(r.emp_id),
      sanitizeSpreadsheetCell(r.employee_name),
      sanitizeSpreadsheetCell(r.department_name || 'Unassigned'),
      sanitizeSpreadsheetCell(r.office_name || 'Unassigned'),
      sanitizeSpreadsheetCell(r.attendance_date),
      sanitizeSpreadsheetCell(formatISTTimeOnly(r.check_in_time)),
      sanitizeSpreadsheetCell(formatISTTimeOnly(r.check_out_time)),
      sanitizeSpreadsheetCell(hours),
      r.check_in_face_score !== null ? Number(r.check_in_face_score) : '-',
      sanitizeSpreadsheetCell(String(r.attendance_status).toUpperCase()),
    ]);
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  }

  sheet.addRow([]);
  const summaryRow = sheet.addRow([
    'Summary',
    `Records: ${summary.totalRecords}`,
    `Present: ${summary.presentDays}`,
    `Late: ${summary.lateDays}`,
    `Absent: ${summary.absentDays}`,
    `Total Hours: ${summary.totalWorkingHours}h`,
  ]);
  summaryRow.font = { bold: true };

  sheet.columns = [
    { width: 15 },
    { width: 24 },
    { width: 18 },
    { width: 18 },
    { width: 14 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 14 },
  ];

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: Math.max(4, 4 + records.length), column: 10 },
  };

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="attendance-report-${filter.startDate}-to-${filter.endDate}.xlsx"`
  );

  await workbook.xlsx.write(res);
  res.end();
}

export async function exportCsv(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 29);
  const { records } = await fetchReportData(filter);

  const headers = [
    'Employee ID',
    'Employee Name',
    'Department',
    'Office',
    'Date',
    'Check In (IST)',
    'Check Out (IST)',
    'Working Minutes',
    'Face Score',
    'Status',
    'Source',
  ];

  const lines = [headers.map(escapeCsvField).join(',')];

  for (const r of records) {
    lines.push(
      [
        r.emp_id,
        r.employee_name,
        r.department_name || 'Unassigned',
        r.office_name || 'Unassigned',
        r.attendance_date,
        formatISTTimeOnly(r.check_in_time),
        formatISTTimeOnly(r.check_out_time),
        r.total_working_minutes || 0,
        r.check_in_face_score ?? '',
        r.attendance_status,
        r.attendance_source,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="attendance-report-${filter.startDate}-to-${filter.endDate}.csv"`
  );
  res.send(lines.join('\r\n'));
}

export async function exportPdf(req: Request, res: Response): Promise<void> {
  const filter = parseReportFilters(req, 29);
  const { records, summary } = await fetchReportData(filter);

  const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="attendance-report-${filter.startDate}-to-${filter.endDate}.pdf"`
  );

  doc.pipe(res);

  doc.fontSize(18).fillColor('#2563EB').text('Attendance', { continued: true });
  doc.fontSize(14).fillColor('#0F172A').text('  |  Employee Attendance Report');
  doc.moveDown(0.3);
  doc
    .fontSize(10)
    .fillColor('#475569')
    .text(`Period: ${filter.startDate} to ${filter.endDate}   |   Generated (IST): ${formatISTDateTime(new Date())}`);
  doc.moveDown(0.5);
  doc
    .fontSize(10)
    .fillColor('#0F172A')
    .text(
      `Summary: Total Records: ${summary.totalRecords}   |   Present: ${summary.presentDays}   |   Late: ${summary.lateDays}   |   Total Working Hours: ${summary.totalWorkingHours}h`
    );
  doc.moveDown(0.8);

  // Table header
  const startX = 40;
  let y = doc.y;
  const cols = [
    { label: 'Emp ID', w: 70 },
    { label: 'Name', w: 130 },
    { label: 'Department', w: 100 },
    { label: 'Date', w: 80 },
    { label: 'Check In', w: 80 },
    { label: 'Check Out', w: 80 },
    { label: 'Hours', w: 70 },
    { label: 'Score', w: 60 },
    { label: 'Status', w: 80 },
  ];

  const drawHeader = () => {
    doc.rect(startX, y, 750, 22).fill('#2563EB');
    doc.fillColor('#FFFFFF').fontSize(9);
    let x = startX + 4;
    for (const c of cols) {
      doc.text(c.label, x, y + 6, { width: c.w - 6, ellipsis: true });
      x += c.w;
    }
    y += 24;
  };

  drawHeader();

  doc.fontSize(8.5).fillColor('#0F172A');
  for (const r of records) {
    if (y > 530) {
      doc.addPage();
      y = 40;
      drawHeader();
      doc.fontSize(8.5).fillColor('#0F172A');
    }
    const mins = Number(r.total_working_minutes || 0);
    const hoursStr = `${Math.floor(mins / 60)}h ${mins % 60}m`;
    const rowVals = [
      String(r.emp_id),
      String(r.employee_name),
      String(r.department_name || '-'),
      String(r.attendance_date),
      formatISTTimeOnly(r.check_in_time),
      formatISTTimeOnly(r.check_out_time),
      hoursStr,
      r.check_in_face_score !== null ? `${r.check_in_face_score}%` : '-',
      String(r.attendance_status).toUpperCase(),
    ];

    let x = startX + 4;
    rowVals.forEach((val, idx) => {
      doc.text(val, x, y + 4, { width: cols[idx].w - 6, ellipsis: true });
      x += cols[idx].w;
    });
    doc
      .moveTo(startX, y + 18)
      .lineTo(startX + 750, y + 18)
      .strokeColor('#E2E8F0')
      .stroke();
    y += 20;
  }

  doc.end();
}
