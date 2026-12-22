import { describe, expect, it } from "vitest";

import { headerLayout, paperTemplateSchema, referenceStructure } from "@/lib/paper-template";

const base = {
  font: "serif",
  headerAlign: "center",
  collegeNameUppercase: true,
  headerDivider: "single",
  pageBorder: "none",
  infoFields: [],
  generalInstructions: [],
  sectionTitleAlign: "center",
  twoMarkSectionTitle: "PART - A",
  tenMarkSectionTitle: "PART - B",
  showSectionMarks: true,
  numbering: "number_dot",
  marksPosition: "right",
  footerText: "",
};

describe("referenceStructure", () => {
  it("uses the number of questions and marks of the reference paper", () => {
    const t = paperTemplateSchema.parse({ ...base, longChoice: true, shortCount: 10, shortMarks: 2, longCount: 5, longMarks: 10 });
    expect(referenceStructure(t)).toEqual({ shortCount: 10, shortMarks: 2, longCount: 5, longMarks: 10 });
  });

  it("gives nothing for a template saved before questions were counted", () => {
    expect(referenceStructure(paperTemplateSchema.parse(base))).toBeNull();
  });
});

describe("headerLayout", () => {
  const none = { left: "none", center: "none", right: "none" };

  it("keeps every detail in the place the reference paper has it", () => {
    const rows = [
      { ...none, center: "college" },
      { ...none, center: "exam" },
      { ...none, center: "subject_branch" },
      { left: "time", center: "none", right: "marks" },
      { ...none, right: "courseCode" },
    ];
    expect(headerLayout(paperTemplateSchema.parse({ ...base, headerRows: rows }))).toEqual(rows);
  });

  it("still prints a detail the reference paper does not show, and never prints one twice", () => {
    const t = paperTemplateSchema.parse({
      ...base,
      headerRows: [
        { ...none, left: "courseCode" },
        { ...none, center: "exam" },
        { ...none, center: "subject_branch" },
        { ...none, center: "subject" },
        { left: "time", center: "none", right: "marks" },
      ],
    });
    expect(headerLayout(t)).toEqual([
      { ...none, left: "courseCode" },
      { ...none, center: "college" },
      { ...none, center: "exam" },
      { ...none, center: "subject_branch" },
      { left: "time", center: "none", right: "marks" },
    ]);
  });

  it("uses the usual order for a template saved before the placement was read", () => {
    expect(headerLayout(paperTemplateSchema.parse(base)).map((r) => r.left + r.center + r.right)).toEqual([
      "courseCodenonenone",
      "nonecollegenone",
      "noneexamnone",
      "nonesubjectnone",
      "nonebranchnone",
      "timenonemarks",
    ]);
  });
});
