export function getUniqueStudentsByPhone<T extends {
  batch_id: string | null;
  phone: string;
  best_score: number | null;
}>(students: T[]) {
  const uniqueStudents = new Map<string, T>();

  for (const student of students) {
    const phoneKey = student.phone.replace(/\D/g, "") || student.phone.trim().toLowerCase();
    const identity = `${student.batch_id ?? ""}:${phoneKey}`;
    const existing = uniqueStudents.get(identity);
    if (!existing || (student.best_score ?? -1) > (existing.best_score ?? -1)) {
      uniqueStudents.set(identity, student);
    }
  }

  return Array.from(uniqueStudents.values());
}
