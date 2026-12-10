import ExcelJS from 'exceljs';
import type { AttemptStatus } from './timing.ts';

export interface ExcelExportParticipant {
  id: number;
  participantCode: string;
  fullName: string;
  mobileNumber: string;
  city: string;
  instagramFollowConfirmed: boolean;
  instagramFollowConfirmedAt: Date | null;
  consentAccepted: boolean;
  createdAt: Date;
  attemptCount: number;
  bestAttempt: {
    attemptCode: string;
    actualElapsedMs: number;
    differenceMs: number;
    status: AttemptStatus;
    createdAt: Date;
  } | null;
}

export interface ExcelExportAttempt {
  attemptCode: string;
  participantCode: string;
  participantName: string;
  mobileNumber: string;
  actualElapsedMs: number;
  differenceMs: number;
  status: AttemptStatus;
  createdAt: Date;
}

export interface ExcelExportPayload {
  participants: ExcelExportParticipant[];
  attempts: ExcelExportAttempt[];
  summary: {
    totalParticipants: number;
    totalAttempts: number;
    exactAttempts: number;
    earlyAttempts: number;
    lateAttempts: number;
  };
  cityStats: Array<{ city: string; count: number }>;
}

const IST_TIMEZONE = 'Asia/Kolkata';

function formatIstDate(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatIstTime(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
    .format(date)
    .toUpperCase();
}

function formatStatusLabel(status: AttemptStatus): string {
  if (status === 'EXACT') return 'Exact';
  if (status === 'EARLY') return 'Early';
  return 'Late';
}

function sanitizeTextCell(value: string): string {
  const trimmed = value.trim();
  return /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF02A652' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF028D45' } },
      bottom: { style: 'thin', color: { argb: 'FF028D45' } },
      left: { style: 'thin', color: { argb: 'FF028D45' } },
      right: { style: 'thin', color: { argb: 'FF028D45' } },
    };
  });
}

function styleDataRow(row: ExcelJS.Row, isStriped: boolean) {
  row.height = 20;
  row.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      color: { argb: 'FF17251D' },
    };
    if (isStriped) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF5FBF7' },
      };
    }
    cell.alignment = {
      vertical: 'middle',
    };
    cell.border = {
      bottom: { style: 'hair', color: { argb: 'FFD5EBDD' } },
    };
  });
}

export async function buildChallengeExcelWorkbook(data: ExcelExportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Goimomi Holidays Admin Portal';
  workbook.created = new Date();
  workbook.modified = new Date();

  // ============================================================================
  // SHEET 1 – PARTICIPANT DETAILS
  // ============================================================================
  const sheet1 = workbook.addWorksheet('PARTICIPANT DETAILS', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet1.columns = [
    { header: 'Participant ID', key: 'participantCode', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 28 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 18 },
    { header: 'City', key: 'city', width: 24 },
    { header: 'Instagram Follow Confirmation', key: 'instagramStatus', width: 30 },
    { header: 'Registration Date', key: 'regDate', width: 18 },
    { header: 'Registration Time', key: 'regTime', width: 18 },
    { header: 'Privacy Consent Status', key: 'consentStatus', width: 24 },
  ];

  styleHeaderRow(sheet1.getRow(1));
  sheet1.autoFilter = 'A1:H1';

  data.participants.forEach((p, idx) => {
    const regDate = new Date(p.createdAt);
    const row = sheet1.addRow({
      participantCode: p.participantCode,
      fullName: sanitizeTextCell(p.fullName),
      mobileNumber: `+91 ${p.mobileNumber}`,
      city: sanitizeTextCell(p.city),
      instagramStatus: p.instagramFollowConfirmed ? 'Confirmed' : 'Not Confirmed',
      regDate: formatIstDate(regDate),
      regTime: formatIstTime(regDate),
      consentStatus: p.consentAccepted ? 'Accepted' : 'Not Accepted',
    });
    row.getCell('mobileNumber').numFmt = '@';
    styleDataRow(row, idx % 2 === 1);
  });

  // ============================================================================
  // SHEET 2 – GAME ATTEMPTS
  // ============================================================================
  const sheet2 = workbook.addWorksheet('GAME ATTEMPTS', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet2.columns = [
    { header: 'Attempt ID', key: 'attemptCode', width: 16 },
    { header: 'Participant ID', key: 'participantCode', width: 18 },
    { header: 'Participant Name', key: 'participantName', width: 26 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 18 },
    { header: 'Actual Stopping Time (s)', key: 'stoppingTime', width: 24 },
    { header: 'Target Time (s)', key: 'targetTime', width: 16 },
    { header: 'Difference from Target (s)', key: 'diffSeconds', width: 25 },
    { header: 'Result Status', key: 'status', width: 16 },
    { header: 'Attempt Date', key: 'attemptDate', width: 18 },
    { header: 'Attempt Time', key: 'attemptTime', width: 18 },
  ];

  styleHeaderRow(sheet2.getRow(1));
  sheet2.autoFilter = 'A1:J1';

  data.attempts.forEach((att, idx) => {
    const attDate = new Date(att.createdAt);
    const row = sheet2.addRow({
      attemptCode: att.attemptCode,
      participantCode: att.participantCode,
      participantName: sanitizeTextCell(att.participantName),
      mobileNumber: `+91 ${att.mobileNumber}`,
      stoppingTime: Number((att.actualElapsedMs / 1000).toFixed(3)),
      targetTime: 10,
      diffSeconds: Number((att.differenceMs / 1000).toFixed(3)),
      status: formatStatusLabel(att.status),
      attemptDate: formatIstDate(attDate),
      attemptTime: formatIstTime(attDate),
    });

    row.getCell('mobileNumber').numFmt = '@';
    row.getCell('stoppingTime').numFmt = '0.000';
    row.getCell('targetTime').numFmt = '0.000';
    row.getCell('diffSeconds').numFmt = '0.000';

    styleDataRow(row, idx % 2 === 1);

    const statusCell = row.getCell('status');
    statusCell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: {
        argb:
          att.status === 'EXACT'
            ? 'FF02A652'
            : att.status === 'EARLY'
              ? 'FFB45309'
              : 'FFB91C1C',
      },
    };
  });

  // ============================================================================
  // SHEET 3 – SUMMARY REPORT
  // ============================================================================
  const sheet3 = workbook.addWorksheet('SUMMARY REPORT', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet3.columns = [
    { width: 32 },
    { width: 26 },
    { width: 18 },
    { width: 22 },
    { width: 16 },
    { width: 22 },
    { width: 22 },
    { width: 18 },
  ];

  // Top Title Row
  const titleRow = sheet3.addRow([
    'GOIMOMI HOLIDAYS – 10 SECONDS CHALLENGE SUMMARY REPORT',
    `Generated: ${formatIstDate(new Date())} ${formatIstTime(new Date())} IST`,
  ]);
  titleRow.height = 26;
  titleRow.getCell(1).font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  titleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF103D29' } };
  titleRow.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFE9F8EF' } };
  titleRow.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF103D29' } };
  for (let col = 3; col <= 8; col++) {
    titleRow.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF103D29' } };
  }

  sheet3.addRow([]);

  // Section A: Overall Challenge Totals
  const overviewHeader = sheet3.addRow(['OVERALL CHALLENGE METRICS', 'COUNT']);
  styleHeaderRow(overviewHeader);

  const overviewMetrics: Array<[string, number]> = [
    ['Total Registered Participants', data.summary.totalParticipants],
    ['Total Game Attempts', data.summary.totalAttempts],
    ['Total Perfect Attempts (10.000s)', data.summary.exactAttempts],
    ['Total Early Attempts (< 10.000s)', data.summary.earlyAttempts],
    ['Total Late Attempts (> 10.000s)', data.summary.lateAttempts],
  ];

  overviewMetrics.forEach(([label, val], idx) => {
    const r = sheet3.addRow([label, val]);
    styleDataRow(r, idx % 2 === 1);
    r.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF17251D' } };
    r.getCell(2).numFmt = '#,##0';
    r.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };
  });

  sheet3.addRow([]);

  // Section B: City-wise Registration Count
  const cityHeader = sheet3.addRow(['CITY-WISE REGISTRATION COUNT', 'PARTICIPANTS']);
  styleHeaderRow(cityHeader);

  if (data.cityStats.length === 0) {
    sheet3.addRow(['No matching city registrations', 0]);
  } else {
    data.cityStats.forEach((stat, idx) => {
      const r = sheet3.addRow([sanitizeTextCell(stat.city), stat.count]);
      styleDataRow(r, idx % 2 === 1);
      r.getCell(2).numFmt = '#,##0';
      r.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };
    });
  }

  sheet3.addRow([]);

  // Section C: Participant-wise Best Results
  const bestHeader = sheet3.addRow([
    'Participant ID',
    'Full Name',
    'Mobile Number',
    'City',
    'Total Attempts',
    'Best Stopping Time (s)',
    'Best Difference (s)',
    'Best Result Status',
  ]);
  styleHeaderRow(bestHeader);
  sheet3.autoFilter = {
    from: { row: bestHeader.number, column: 1 },
    to: { row: bestHeader.number, column: 8 },
  };

  const sortedBestParticipants = [...data.participants].sort((a, b) => {
    if (a.bestAttempt && b.bestAttempt) {
      return a.bestAttempt.differenceMs - b.bestAttempt.differenceMs;
    }
    if (a.bestAttempt) return -1;
    if (b.bestAttempt) return 1;
    return a.fullName.localeCompare(b.fullName);
  });

  sortedBestParticipants.forEach((p, idx) => {
    const row = sheet3.addRow([
      p.participantCode,
      sanitizeTextCell(p.fullName),
      `+91 ${p.mobileNumber}`,
      sanitizeTextCell(p.city),
      p.attemptCount,
      p.bestAttempt ? Number((p.bestAttempt.actualElapsedMs / 1000).toFixed(3)) : null,
      p.bestAttempt ? Number((p.bestAttempt.differenceMs / 1000).toFixed(3)) : null,
      p.bestAttempt ? formatStatusLabel(p.bestAttempt.status) : 'No Plays',
    ]);

    row.getCell(3).numFmt = '@';
    row.getCell(5).numFmt = '#,##0';
    if (p.bestAttempt) {
      row.getCell(6).numFmt = '0.000';
      row.getCell(7).numFmt = '0.000';
    }
    styleDataRow(row, idx % 2 === 1);

    if (p.bestAttempt) {
      row.getCell(8).font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: {
          argb:
            p.bestAttempt.status === 'EXACT'
              ? 'FF02A652'
              : p.bestAttempt.status === 'EARLY'
                ? 'FFB45309'
                : 'FFB91C1C',
        },
      };
    }
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
