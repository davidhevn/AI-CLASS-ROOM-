export interface Lecture {
  id: string;
  title: string;
  description?: string;
  embedding_status?: string;
  created_at: string;
  profiles?: { full_name?: string } | null;
}

export function filterLectures(
  lectures: Lecture[],
  query: string,
  status: string,
  sort: string
): Lecture[] {
  let result = [...lectures];

  // Text search
  if (query.trim()) {
    const q = query.toLowerCase();
    result = result.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        (l.description && l.description.toLowerCase().includes(q)) ||
        (l.profiles && l.profiles.full_name && l.profiles.full_name.toLowerCase().includes(q))
    );
  }

  // Status filter
  if (status) {
    result = result.filter((l) => (l.embedding_status || "pending") === status);
  }

  // Sort
  result.sort((a, b) => {
    if (sort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (sort === "alpha_asc") return a.title.localeCompare(b.title, "vi");
    if (sort === "alpha_desc") return b.title.localeCompare(a.title, "vi");
    return 0;
  });

  return result;
}
