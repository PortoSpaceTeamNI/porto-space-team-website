import { describe, expect, test } from "bun:test";
import { CHANGE_CUTOFF_MS, MIN_BOOK_LEAD_MS, canChangeBooking, isBookable, overlaps } from "./rules";
import { buildIcs, foldLine, icsDate } from "./ics";

const T = Date.parse("2027-01-11T12:00:00Z");

describe("regras de 24h", () => {
  test("exatamente 24h antes ainda pode alterar", () => {
    expect(canChangeBooking(T + CHANGE_CUTOFF_MS, T)).toBe(true);
  });
  test("1 ms abaixo das 24h já não pode", () => {
    expect(canChangeBooking(T + CHANGE_CUTOFF_MS - 1, T)).toBe(false);
  });
  test("no passado não pode", () => {
    expect(canChangeBooking(T - 1, T)).toBe(false);
  });
  test("aceita Date", () => {
    expect(canChangeBooking(new Date(T + 48 * 3600_000), T)).toBe(true);
  });
  test("cutoff cruza DST em horas reais (não de parede)", () => {
    // entrevista dom 28/03/2027 14:00 WEST = 13:00Z; "agora" sáb 27/03 13:30Z (23h30 antes) → bloqueado
    const start = Date.parse("2027-03-28T13:00:00Z");
    expect(canChangeBooking(start, Date.parse("2027-03-27T13:30:00Z"))).toBe(false);
    expect(canChangeBooking(start, Date.parse("2027-03-27T13:00:00Z"))).toBe(true);
  });
  test("antecedência mínima para reservar", () => {
    expect(isBookable(T + MIN_BOOK_LEAD_MS, T)).toBe(true);
    expect(isBookable(T + MIN_BOOK_LEAD_MS - 1, T)).toBe(false);
  });
});

describe("overlaps", () => {
  test("encostados não sobrepõem", () => expect(overlaps(0, 10, 10, 20)).toBe(false));
  test("parciais sobrepõem", () => expect(overlaps(0, 10, 9, 20)).toBe(true));
  test("contido sobrepõe", () => expect(overlaps(0, 100, 10, 20)).toBe(true));
});

describe("ics", () => {
  const ev = {
    uid: "slot-1@portospaceteam.pt",
    start: new Date("2027-03-28T13:00:00Z"),
    end: new Date("2027-03-28T13:30:00Z"),
    title: "Entrevista PST, Software; teste",
    description: "Linha 1\nLinha 2",
    url: "https://meet.jit.si/pst-x",
    stamp: new Date("2027-01-01T10:00:00Z"),
    alarmMinutes: 30,
  };
  const ics = buildIcs(ev);
  test("datas em UTC sem separadores", () => {
    expect(icsDate(ev.start)).toBe("20270328T130000Z");
    expect(ics).toContain("DTSTART:20270328T130000Z\r\n");
    expect(ics).toContain("DTEND:20270328T133000Z\r\n");
    expect(ics).toContain("DTSTAMP:20270101T100000Z\r\n");
  });
  test("estrutura válida e CRLF", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).toContain("TRIGGER:-PT30M");
  });
  test("escapa vírgulas, ponto e vírgula e quebras de linha", () => {
    expect(ics).toContain("SUMMARY:Entrevista PST\\, Software\\; teste");
    expect(ics).toContain("DESCRIPTION:Linha 1\\nLinha 2\\nhttps://meet.jit.si/pst-x");
  });
  test("sem alarme quando 0", () => {
    expect(buildIcs({ ...ev, alarmMinutes: 0 })).not.toContain("VALARM");
  });
  test("linhas longas são dobradas a ≤75 octetos e reversíveis", () => {
    const long = "SUMMARY:" + "ação ".repeat(40);
    const folded = foldLine(long);
    const enc = new TextEncoder();
    for (const l of folded.split("\r\n")) expect(enc.encode(l).length <= 75).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });
});
