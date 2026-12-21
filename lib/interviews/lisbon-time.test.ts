import { describe, expect, test } from "bun:test";
import {
  addDays,
  lisbonDayKey,
  lisbonMinutesOfDay,
  lisbonOffsetMs,
  lisbonTimeOfDay,
  lisbonToDate,
  lisbonToDateStrict,
  mondayOf,
  weekdayOf,
} from "./lisbon-time";

const iso = (d: Date | null) => d?.toISOString();

describe("lisbonToDate", () => {
  test("inverno (WET, UTC+0)", () => {
    expect(iso(lisbonToDate("2027-01-15", "14:30"))).toBe("2027-01-15T14:30:00.000Z");
  });
  test("verão (WEST, UTC+1)", () => {
    expect(iso(lisbonToDate("2027-07-15", "14:30"))).toBe("2027-07-15T13:30:00.000Z");
  });
  test("meia-noite local no verão cai no dia anterior em UTC", () => {
    expect(iso(lisbonToDate("2027-07-15", "00:00"))).toBe("2027-07-14T23:00:00.000Z");
  });

  describe("primavera 2027-03-28 (01:00 → 02:00)", () => {
    test("00:59 ainda é WET", () => {
      expect(iso(lisbonToDateStrict("2027-03-28", "00:59"))).toBe("2027-03-28T00:59:00.000Z");
    });
    test("01:00–01:59 não existem (strict → null)", () => {
      expect(lisbonToDateStrict("2027-03-28", "01:00")).toBeNull();
      expect(lisbonToDateStrict("2027-03-28", "01:30")).toBeNull();
      expect(lisbonToDateStrict("2027-03-28", "01:59")).toBeNull();
    });
    test("não-strict avança para depois do salto", () => {
      expect(iso(lisbonToDate("2027-03-28", "01:30"))).toBe("2027-03-28T01:30:00.000Z"); // = 02:30 WEST
      expect(lisbonTimeOfDay(lisbonToDate("2027-03-28", "01:30"))).toBe("02:30");
    });
    test("02:00 já é WEST = 01:00 UTC", () => {
      expect(iso(lisbonToDateStrict("2027-03-28", "02:00"))).toBe("2027-03-28T01:00:00.000Z");
    });
    test("o dia tem 23 horas", () => {
      const a = lisbonToDate("2027-03-28", "00:00").getTime();
      const b = lisbonToDate("2027-03-29", "00:00").getTime();
      expect((b - a) / 3_600_000).toBe(23);
    });
  });

  describe("outono 2027-10-31 (02:00 → 01:00)", () => {
    test("00:30 é WEST", () => {
      expect(iso(lisbonToDateStrict("2027-10-31", "00:30"))).toBe("2027-10-30T23:30:00.000Z");
    });
    test("01:30 é ambíguo → primeira ocorrência (WEST)", () => {
      expect(iso(lisbonToDateStrict("2027-10-31", "01:30"))).toBe("2027-10-31T00:30:00.000Z");
    });
    test("02:00 já é WET = 02:00 UTC", () => {
      expect(iso(lisbonToDateStrict("2027-10-31", "02:00"))).toBe("2027-10-31T02:00:00.000Z");
    });
    test("o dia tem 25 horas", () => {
      const a = lisbonToDate("2027-10-31", "00:00").getTime();
      const b = lisbonToDate("2027-11-01", "00:00").getTime();
      expect((b - a) / 3_600_000).toBe(25);
    });
  });

  test("ida e volta para todas as horas de dias normais e de transição", () => {
    for (const day of ["2027-03-27", "2027-03-28", "2027-03-29", "2027-10-30", "2027-10-31", "2027-11-01"]) {
      for (let m = 0; m < 24 * 60; m += 15) {
        const t = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
        const d = lisbonToDateStrict(day, t);
        if (!d) {
          expect(day).toBe("2027-03-28");
          expect(m >= 60 && m < 120).toBe(true);
          continue;
        }
        expect(lisbonDayKey(d)).toBe(day);
        expect(lisbonTimeOfDay(d)).toBe(t);
      }
    }
  });
});

describe("offsets e formatação", () => {
  test("offset de Lisboa", () => {
    expect(lisbonOffsetMs(Date.parse("2027-01-01T12:00:00Z"))).toBe(0);
    expect(lisbonOffsetMs(Date.parse("2027-07-01T12:00:00Z"))).toBe(3_600_000);
    // transição exata às 01:00 UTC
    expect(lisbonOffsetMs(Date.parse("2027-03-28T00:59:59Z"))).toBe(0);
    expect(lisbonOffsetMs(Date.parse("2027-03-28T01:00:00Z"))).toBe(3_600_000);
    expect(lisbonOffsetMs(Date.parse("2027-10-31T00:59:59Z"))).toBe(3_600_000);
    expect(lisbonOffsetMs(Date.parse("2027-10-31T01:00:00Z"))).toBe(0);
  });
  test("o dia em Lisboa pode diferir do dia UTC", () => {
    expect(lisbonDayKey("2027-07-14T23:30:00Z")).toBe("2027-07-15");
    expect(lisbonDayKey("2027-01-14T23:30:00Z")).toBe("2027-01-14");
    expect(lisbonMinutesOfDay("2027-07-14T23:30:00Z")).toBe(30);
  });
  test("weekday / addDays / mondayOf", () => {
    expect(weekdayOf("2027-03-28")).toBe(0); // domingo
    expect(weekdayOf("2027-10-31")).toBe(0);
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(mondayOf("2027-03-28")).toBe("2027-03-22");
    expect(mondayOf("2027-03-29")).toBe("2027-03-29");
    expect(mondayOf("2027-03-31")).toBe("2027-03-29");
  });
});
