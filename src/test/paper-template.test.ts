import { describe, expect, it } from "vitest";

import { paperTemplateSchema, referenceStructure } from "@/lib/paper-template";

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
