export interface SeedHoliday {
  date: string; // YYYY-MM-DD ตามวันที่ New York
  name: string;
  closeTimeEt: string | null; // null = ปิดทั้งวัน, "13:00" = ปิดเร็ว
}

// ที่มา: NYSE Group holiday & early closings calendar (ตรวจเมื่อ 22 ธ.ค. 2026)
export const NYSE_HOLIDAYS_SEED: SeedHoliday[] = [
  { date: "2026-01-01", name: "New Year's Day", closeTimeEt: null },
  {
    date: "2026-01-19",
    name: "Martin Luther King, Jr. Day",
    closeTimeEt: null,
  },
  { date: "2026-02-16", name: "Washington's Birthday", closeTimeEt: null },
  { date: "2026-04-03", name: "Good Friday", closeTimeEt: null },
  { date: "2026-05-25", name: "Memorial Day", closeTimeEt: null },
  { date: "2026-06-19", name: "Juneteenth", closeTimeEt: null },
  {
    date: "2026-07-03",
    name: "Independence Day (observed)",
    closeTimeEt: null,
  },
  { date: "2026-09-07", name: "Labor Day", closeTimeEt: null },
  { date: "2026-11-26", name: "Thanksgiving Day", closeTimeEt: null },
  {
    date: "2026-11-27",
    name: "Day after Thanksgiving (early close)",
    closeTimeEt: "13:00",
  },
  {
    date: "2026-12-24",
    name: "Christmas Eve (early close)",
    closeTimeEt: "13:00",
  },
  { date: "2026-12-25", name: "Christmas Day", closeTimeEt: null },
  { date: "2027-01-01", name: "New Year's Day", closeTimeEt: null },
  {
    date: "2027-01-18",
    name: "Martin Luther King, Jr. Day",
    closeTimeEt: null,
  },
  { date: "2027-02-15", name: "Washington's Birthday", closeTimeEt: null },
  { date: "2027-03-26", name: "Good Friday", closeTimeEt: null },
  { date: "2027-05-31", name: "Memorial Day", closeTimeEt: null },
  { date: "2027-06-18", name: "Juneteenth (observed)", closeTimeEt: null },
  {
    date: "2027-07-05",
    name: "Independence Day (observed)",
    closeTimeEt: null,
  },
  { date: "2027-09-06", name: "Labor Day", closeTimeEt: null },
  { date: "2027-11-25", name: "Thanksgiving Day", closeTimeEt: null },
  {
    date: "2027-11-26",
    name: "Day after Thanksgiving (early close)",
    closeTimeEt: "13:00",
  },
  { date: "2027-12-24", name: "Christmas Day (observed)", closeTimeEt: null },
];
