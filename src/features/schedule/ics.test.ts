import { describe, expect, it } from "vitest";
import { buildCalendar, rcEntry, rcqEntry, spotlightEntry } from "./ics";
import type { NationalEvent, Rcq } from "./schedule-schema";
import { realSchedule } from "./schedule-data";

const stamp = new Date("2026-12-08T12:00:00Z");

function rcq(overrides: Partial<Rcq> = {}): Rcq {
  return {
    id: "shop-2026-12-19",
    round: "round-3",
    date: "2026-12-19",
    time: { kind: "announced", start: "10:00" },
    timezone: "America/Chicago",
    venue: "The Shop",
    city: "Tulsa",
    state: "OK",
    address: "1 Main St, Tulsa, OK",
    format: "Modern",
    invites: 1,
    ...overrides,
  };
}

function nationalEvent(overrides: Partial<NationalEvent> = {}): NationalEvent {
  return {
    id: "st-louis",
    title: "St. Louis, MO",
    firstDay: "2027-01-22",
    lastDay: "2027-01-24",
    ...overrides,
  };
}

type Property = { name: string; params: string; value: string };

function unfold(text: string): string[] {
  expect(text.endsWith("\r\n")).toBe(true);
  return text
    .slice(0, -2)
    .split("\r\n")
    .reduce<string[]>((lines, line) => {
      if (!line.startsWith(" ")) return [...lines, line];
      return [...lines.slice(0, -1), `${lines.at(-1) ?? ""}${line.slice(1)}`];
    }, []);
}

function toProperty(line: string): Property {
  const match = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(line);
  if (match === null) throw new Error(`not a property line: ${line}`);
  return { name: match[1] ?? "", params: match[2] ?? "", value: match[3] ?? "" };
}

/** An independent reader: unfold, split into lines, split each into name, parameters and value. */
function parse(text: string): { lines: string[]; events: Property[][]; calendar: Property[] } {
  const lines = unfold(text);
  const calendar: Property[] = [];
  const events: Property[][] = [];
  let current: Property[] | undefined;
  for (const property of lines.map(toProperty)) {
    if (property.name === "BEGIN" && property.value === "VEVENT") {
      current = [];
      events.push(current);
    } else if (property.name === "END" && property.value === "VEVENT") {
      current = undefined;
    } else {
      (current ?? calendar).push(property);
    }
  }
  return { lines, events, calendar };
}

function valueOf(properties: Property[], name: string): string | undefined {
  return properties.find((property) => property.name === name)?.value;
}

function single(entry: ReturnType<typeof rcqEntry>): Property[] {
  const { events } = parse(buildCalendar([entry], stamp));
  const [event] = events;
  if (event === undefined) throw new Error("no event");
  return event;
}

describe("timed entries", () => {
  it("start at 16:00Z for 10:00 in Chicago in December and 15:00Z in July", () => {
    expect(valueOf(single(rcqEntry(rcq())), "DTSTART")).toBe("20261219T160000Z");
    expect(valueOf(single(rcqEntry(rcq({ date: "2027-07-17" }))), "DTSTART")).toBe(
      "20270717T150000Z",
    );
  });

  it("last 8 hours without an end time and use the end time when given", () => {
    expect(valueOf(single(rcqEntry(rcq())), "DTEND")).toBe("20261220T000000Z");
    expect(
      valueOf(
        single(rcqEntry(rcq({ time: { kind: "announced", start: "10:00", end: "14:30" } }))),
        "DTEND",
      ),
    ).toBe("20261219T203000Z");
  });

  it("follow the March and November daylight-saving changes", () => {
    // 2027-03-14 and 2027-11-07 are the change days; the 10:00 start is after the switch on both.
    expect(valueOf(single(rcqEntry(rcq({ date: "2027-03-13" }))), "DTSTART")).toBe(
      "20270313T160000Z",
    );
    expect(valueOf(single(rcqEntry(rcq({ date: "2027-03-14" }))), "DTSTART")).toBe(
      "20270314T150000Z",
    );
    expect(valueOf(single(rcqEntry(rcq({ date: "2027-11-06" }))), "DTSTART")).toBe(
      "20271106T150000Z",
    );
    expect(valueOf(single(rcqEntry(rcq({ date: "2027-11-07" }))), "DTSTART")).toBe(
      "20271107T160000Z",
    );
  });

  it("last 8 hours when the end time, read in the zone, is not after the start", () => {
    // On 2027-03-14 in Chicago 02:45 does not exist and reads as 03:45 CDT (08:45Z), while the
    // end 03:15 CDT (08:15Z) is earlier, although 03:15 is after 02:45 on the clock.
    const entry = single(
      rcqEntry(
        rcq({ date: "2027-03-14", time: { kind: "announced", start: "02:45", end: "03:15" } }),
      ),
    );
    expect(valueOf(entry, "DTSTART")).toBe("20270314T084500Z");
    expect(valueOf(entry, "DTEND")).toBe("20270314T164500Z");
  });

  it("keep a short entry across the spring-forward change when the end is still after the start", () => {
    const entry = single(
      rcqEntry(
        rcq({ date: "2027-03-14", time: { kind: "announced", start: "01:45", end: "02:15" } }),
      ),
    );
    expect(valueOf(entry, "DTSTART")).toBe("20270314T074500Z");
    expect(valueOf(entry, "DTEND")).toBe("20270314T081500Z");
  });

  it("use the RCQ's own timezone", () => {
    const entry = single(rcqEntry(rcq({ timezone: "America/Los_Angeles" })));
    expect(valueOf(entry, "DTSTART")).toBe("20261219T180000Z");
  });

  it("the real 5oz Knights RCQ runs 19:00Z to 03:00Z the next day", () => {
    const knights = realSchedule.rcqs.find((candidate) => candidate.venue === "5oz Knights");
    if (knights === undefined) throw new Error("fixture missing");
    const entry = single(rcqEntry(knights));
    expect(valueOf(entry, "DTSTART")).toBe("20261213T190000Z");
    expect(valueOf(entry, "DTEND")).toBe("20261214T030000Z");
  });
});

describe("all-day entries", () => {
  it("write the dates with an exclusive end", () => {
    const entry = single(rcEntry(nationalEvent()));
    const start = entry.find((property) => property.name === "DTSTART");
    const end = entry.find((property) => property.name === "DTEND");
    expect(start).toMatchObject({ params: ";VALUE=DATE", value: "20270122" });
    expect(end).toMatchObject({ params: ";VALUE=DATE", value: "20270125" });
  });

  it("hold an RCQ whose start time is not announced, on its date alone", () => {
    const entry = single(rcqEntry(rcq({ time: { kind: "tba" } })));
    expect(entry.find((property) => property.name === "DTSTART")).toMatchObject({
      params: ";VALUE=DATE",
      value: "20261219",
    });
    expect(entry.find((property) => property.name === "DTEND")).toMatchObject({
      params: ";VALUE=DATE",
      value: "20261220",
    });
    expect(valueOf(entry, "SUMMARY")).toBe("RCQ – The Shop (Modern)");
    expect(valueOf(entry, "LOCATION")).toBe("The Shop\\, 1 Main St\\, Tulsa\\, OK");
  });

  it("roll over month and year ends", () => {
    const month = single(rcEntry(nationalEvent({ firstDay: "2027-01-30", lastDay: "2027-01-31" })));
    expect(valueOf(month, "DTEND")).toBe("20270201");
    const year = single(rcEntry(nationalEvent({ firstDay: "2026-12-30", lastDay: "2026-12-31" })));
    expect(valueOf(year, "DTEND")).toBe("20270101");
    const leap = single(rcEntry(nationalEvent({ firstDay: "2028-02-28", lastDay: "2028-02-29" })));
    expect(valueOf(leap, "DTEND")).toBe("20280301");
  });
});

describe("titles, location, description and link", () => {
  it("describe an RCQ", () => {
    const entry = single(rcqEntry(rcq({ fee: 25.5, invites: 2, link: "https://example.com/a" })));
    expect(valueOf(entry, "SUMMARY")).toBe("RCQ – The Shop (Modern)");
    expect(valueOf(entry, "LOCATION")).toBe("The Shop\\, 1 Main St\\, Tulsa\\, OK");
    expect(valueOf(entry, "DESCRIPTION")).toBe("Entry fee: $25.50\\n2 invites");
    expect(valueOf(entry, "URL")).toBe("https://example.com/a");
  });

  it("mark an RCQ whose date is not final as tentative, and say so in the summary", () => {
    const entry = single(rcqEntry(rcq({ tentative: true })));
    expect(valueOf(entry, "STATUS")).toBe("TENTATIVE");
    expect(valueOf(entry, "SUMMARY")).toBe("RCQ – The Shop (Modern) – date not final");
    expect(valueOf(entry, "DTSTART")).toBe("20261219T160000Z");
  });

  it("give a final date no status", () => {
    expect(valueOf(single(rcqEntry(rcq())), "STATUS")).toBeUndefined();
  });

  it("format a whole fee without cents and say 1 invite", () => {
    const entry = single(rcqEntry(rcq({ fee: 25 })));
    expect(valueOf(entry, "DESCRIPTION")).toBe("Entry fee: $25\\n1 invite");
    expect(valueOf(entry, "URL")).toBeUndefined();
  });

  it("leave out an unknown fee and still state the Invites", () => {
    expect(valueOf(single(rcqEntry(rcq())), "DESCRIPTION")).toBe("1 invite");
  });

  it("title an RC, with venue and city, or city alone", () => {
    const withVenue = single(rcEntry(nationalEvent({ venue: "America's Center" })));
    expect(valueOf(withVenue, "SUMMARY")).toBe("Regional Championship – St. Louis\\, MO");
    expect(valueOf(withVenue, "LOCATION")).toBe("America's Center\\, St. Louis\\, MO");
    const bare = single(rcEntry(nationalEvent()));
    expect(valueOf(bare, "LOCATION")).toBe("St. Louis\\, MO");
    expect(valueOf(bare, "DESCRIPTION")).toBeUndefined();
  });

  it("title a Spotlight by its name, or by its city without one", () => {
    const named = single(
      spotlightEntry(
        nationalEvent({
          id: "m",
          title: "Minneapolis, MN",
          subtitle: "Magic Spotlight: Star Trek",
        }),
      ),
    );
    expect(valueOf(named, "SUMMARY")).toBe("Magic Spotlight: Star Trek");
    const unnamed = single(spotlightEntry(nationalEvent({ id: "w", title: "Washington, DC" })));
    expect(valueOf(unnamed, "SUMMARY")).toBe("Magic Spotlight – Washington\\, DC");
  });
});

describe("text rules", () => {
  it("escape backslashes, semicolons, commas and newlines in TEXT only", () => {
    const entry = single(
      rcqEntry(rcq({ venue: "A\\B; C, D\nE", link: "https://example.com/a;b,c" })),
    );
    expect(valueOf(entry, "SUMMARY")).toBe("RCQ – A\\\\B\\; C\\, D\\nE (Modern)");
    expect(valueOf(entry, "URL")).toBe("https://example.com/a;b,c");
  });

  it("fold at 75 octets without splitting a character", () => {
    const venue = "Café Ünïcode 魔法の集い ".repeat(12) + "🙂".repeat(30);
    const text = buildCalendar([rcqEntry(rcq({ venue }))], stamp);
    const encoder = new TextEncoder();
    for (const line of text.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(text.split("\r\n").some((line) => line.startsWith(" "))).toBe(true);
    // Unfolding restores the full text, with no replacement characters.
    expect(text).not.toContain("�");
    const summary = valueOf(parse(text).events[0] ?? [], "SUMMARY");
    expect(summary).toBe(`RCQ – ${venue} (Modern)`);
  });

  it("never splits a surrogate pair, wherever the fold falls", () => {
    // Shift an emoji run across every position of the first fold.
    for (let padding = 0; padding < 6; padding += 1) {
      const venue = `${"a".repeat(padding)}${"🙂".repeat(40)}`;
      const text = buildCalendar([rcqEntry(rcq({ venue }))], stamp);
      for (const line of text.split("\r\n")) expect(line.isWellFormed()).toBe(true);
      const bytes = [...new TextEncoder().encode(text)];
      const replacement = bytes.findIndex(
        (byte, index) => byte === 0xef && bytes[index + 1] === 0xbf && bytes[index + 2] === 0xbd,
      );
      expect(replacement).toBe(-1);
      expect(valueOf(parse(text).events[0] ?? [], "SUMMARY")).toBe(`RCQ – ${venue} (Modern)`);
    }
  });

  it("turns every kind of line break into one escaped newline per break", () => {
    const entry = single(rcqEntry(rcq({ venue: "a\rb\r\nc\n\nd" })));
    expect(valueOf(entry, "SUMMARY")).toBe("RCQ – a\\nb\\nc\\n\\nd (Modern)");
    const text = buildCalendar([rcqEntry(rcq({ venue: "a\rb\r\nc\n\nd" }))], stamp);
    for (const line of text.split("\r\n")) expect(line).not.toMatch(/[\r\n]/);
  });
});

describe("the calendar", () => {
  it("has the header, one VEVENT per entry and CRLF on every line", () => {
    const text = buildCalendar([rcqEntry(rcq()), rcEntry(nationalEvent())], stamp);
    expect(text.split("\r\n").at(-1)).toBe("");
    expect(text.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
    const { calendar, events, lines } = parse(text);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.at(-1)).toBe("END:VCALENDAR");
    expect(valueOf(calendar, "VERSION")).toBe("2.0");
    expect(valueOf(calendar, "CALSCALE")).toBe("GREGORIAN");
    expect(valueOf(calendar, "PRODID")).toBeDefined();
    expect(events).toHaveLength(2);
    for (const event of events) expect(valueOf(event, "DTSTAMP")).toBe("20261208T120000Z");
  });

  it("gives the same UID in a single export and in a batch", () => {
    const first = rcqEntry(rcq());
    const second = rcEntry(nationalEvent());
    const alone = single(first);
    const batch = parse(buildCalendar([first, second], stamp)).events;
    expect(valueOf(alone, "UID")).toBe("shop-2026-12-19@rcq-tracker");
    expect(valueOf(batch[0] ?? [], "UID")).toBe("shop-2026-12-19@rcq-tracker");
    expect(valueOf(batch[1] ?? [], "UID")).toBe("st-louis@rcq-tracker");
  });
});
