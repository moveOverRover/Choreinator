import { describe, expect, it } from "vitest";
import { buildBoard, firstWeekStart, nameMatches, norm, parseDate, parseFormRows, weekStartOf, type BoardPerson } from "./tracking";

describe("tracking helpers", () => {
  it("normalizes chore labels", () => {
    expect(norm("Kitchen Stocking & Prep")).toBe(norm("KITCHEN STOCKING AND PREP"));
  });

  it("parses the form's date formats", () => {
    expect(parseDate("8/31/2026")).toBe("2026-08-31");
    expect(parseDate("9/4/2026 23:31:05")).toBe("2026-09-04");
    expect(parseDate("2026-02-01")).toBe("2026-02-01");
    expect(parseDate("nope")).toBeUndefined();
  });

  it("uses Monday-Sunday weeks (chores due Sunday at midnight)", () => {
    expect(weekStartOf("2026-02-02")).toBe("2026-02-02"); // Monday
    expect(weekStartOf("2026-02-07")).toBe("2026-02-02"); // Saturday
    expect(weekStartOf("2026-02-08")).toBe("2026-02-02"); // Sunday: still the same week (due day)
    expect(weekStartOf("2026-02-01")).toBe("2026-01-26"); // Sunday belongs to the week before
    expect(weekStartOf("2026-02-09")).toBe("2026-02-09"); // next Monday starts a new week
  });

  it("starts a round's first week so the first due date is after the start day", () => {
    expect(firstWeekStart("2026-11-23")).toBe("2026-11-23"); // Monday start: due Sun Nov 29
    expect(firstWeekStart("2026-11-25")).toBe("2026-11-23"); // Wednesday start: due Sun Nov 29
    expect(firstWeekStart("2026-11-22")).toBe("2026-11-23"); // Sunday start: first due the next Sunday
  });

  it("matches typed names loosely", () => {
    expect(nameMatches("kait", { name: "Kaitlyn Smith", formName: "" })).toBe(true);
    expect(nameMatches("Melissa", { name: "Melissa White", formName: "" })).toBe(true);
    expect(nameMatches("G", { name: "Gwen", formName: "G" })).toBe(true);
    expect(nameMatches("Gia", { name: "Gwen", formName: "G" })).toBe(false);
  });
});

describe("parseFormRows + buildBoard", () => {
  const rows = [
    [
      "Timestamp",
      "Score",
      "What is your name? ",
      "What is your chore?",
      "What day did you finish your chore?",
      "Upload a picture of your finished chore ",
      "Is there anything we should know about your chore this week?",
    ],
    ["8/31/2026 14:46:11", "", "Kait", "KITCHEN CLEANING", "8/31/2026", "x", ""],
    ["9/3/2026 18:15:59", "", "Melissa", "CORNER LOUNGE", "9/3/2026", "x", ""],
    ["9/10/2026 10:00:00", "", "Sam", "KITCHEN CLEANING", "9/10/2026", "x", ""],
  ];

  const people: BoardPerson[] = [
    { email: "k@x", name: "Kait", formName: "", choreName: "Kitchen", formLabel: "KITCHEN CLEANING", shared: false },
    { email: "m@x", name: "Melissa", formName: "", choreName: "Corner Lounge", formLabel: "CORNER LOUNGE", shared: false },
  ];

  it("finds the right columns and builds weekly done/missed", () => {
    const responses = parseFormRows(rows);
    expect(responses).toHaveLength(3);
    const weeks = buildBoard(people, responses, "2026-08-31", "2026-09-13");
    expect(weeks.map((w) => [w.weekStart, w.weekEnd])).toEqual([
      ["2026-08-31", "2026-09-06"],
      ["2026-09-07", "2026-09-13"],
    ]);
    expect(weeks[0].cells["k@x"].done).toBe(true);
    expect(weeks[0].cells["m@x"].done).toBe(true);
    // Week 2: someone submitted KITCHEN CLEANING; chore isn't shared so it counts for Kait.
    expect(weeks[1].cells["k@x"].done).toBe(true);
    expect(weeks[1].cells["m@x"].done).toBe(false);
  });

  it("requires a name match on shared chores", () => {
    const shared = people.map((p) => ({ ...p, shared: p.email === "k@x" }));
    const weeks = buildBoard(shared, parseFormRows(rows), "2026-09-07", "2026-09-13");
    expect(weeks[0].cells["k@x"].done).toBe(false); // "Sam" isn't Kait
  });

  it("counts a Sunday submission for the week that ends that Sunday, not the next one", () => {
    const sunday = [rows[0], ["9/6/2026 23:50:00", "", "Melissa", "CORNER LOUNGE", "9/6/2026", "x", ""]];
    const weeks = buildBoard(people, parseFormRows(sunday), "2026-08-31", "2026-09-13");
    expect(weeks[0].cells["m@x"].done).toBe(true); // Aug 31 - Sep 6
    expect(weeks[1].cells["m@x"].done).toBe(false); // Sep 7 - Sep 13
  });
});
