import { CabinSlot, Course, FacultyMember, Weekday } from '../types/acs';

const DAY_DATE_MAP: Record<Weekday, string> = {
  Mon: '20261130',
  Tue: '20261201',
  Wed: '20261202',
  Thu: '20261203',
  Fri: '20261204',
};

function toICSClock(hhmm: string): string {
  return `${hhmm.replace(':', '')}00`;
}

export function downloadCabinICS(
  slot: CabinSlot,
  faculty: FacultyMember,
  course?: Course
): void {
  const ymd = DAY_DATE_MAP[slot.day];
  const dtStart = `${ymd}T${toICSClock(slot.startTime)}`;
  const dtEnd = `${ymd}T${toICSClock(slot.endTime)}`;
  const summary = `ACS Cabin: ${faculty.name}${course ? ` (${course.code})` : ''}`;
  const description = (slot.agenda ?? '15-minute academic consultation').replace(/\n/g, '\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ACS//Academic Communication System//EN',
    'BEGIN:VEVENT',
    `UID:${slot.id}@acs.univ.edu`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `LOCATION:Cabin ${faculty.cabinNumber}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ACS-${course?.code ?? 'Cabin'}-${slot.day}-${slot.startTime.replace(':', '')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
