import { describe, expect, it } from "vitest";
import { getUniqueStudentsByPhone } from "./adminStudents";

describe("unique admin students", () => {
  it("keeps the highest-scoring record per phone in each batch", () => {
    const students = [
      { id: "first", batch_id: "batch-a", phone: "+1 (555) 0100", best_score: 8 },
      { id: "best", batch_id: "batch-a", phone: "15550100", best_score: 10 },
      { id: "other-batch", batch_id: "batch-b", phone: "15550100", best_score: 7 },
      { id: "different-phone", batch_id: "batch-a", phone: "555-0101", best_score: 9 },
    ];

    expect(getUniqueStudentsByPhone(students).map((student) => student.id)).toEqual([
      "best",
      "other-batch",
      "different-phone",
    ]);
  });
});
