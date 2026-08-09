"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLectures } from "@/app/actions/lectures";
import { getWatchProgress } from "@/app/actions/video";
import { HeaderActions } from "@/components/dashboard/HeaderActions";

interface ProgressItem {
  id: string;
  title: string;
  completion: number;
}

export default function StudentProgressPage() {
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLectures()
      .then(async (lectures) => {
        const rows = await Promise.all(
          lectures.map(async (lecture: { id: string; title: string }) => {
            const progress = await getWatchProgress(lecture.id);
            return {
              id: lecture.id,
              title: lecture.title,
              completion: Number(progress.data?.completion_percent || 0),
            };
          }),
        );
        setItems(rows);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="db-main">
      <div className="db-topbar">
        <div>
          <h1 className="db-topbar-title">Tiến độ học tập</h1>
          <p className="db-topbar-subtitle">Tiến độ video trong các lớp đã ghi danh</p>
        </div>
        <HeaderActions />
      </div>
      <div className="db-content">
        {loading && <p>Đang tải...</p>}
        {!loading && items.length === 0 && <p>Chưa có dữ liệu tiến độ.</p>}
        {items.map((item) => (
          <article className="lec-section" key={item.id} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
              <Link href={`/dashboard/lectures/${item.id}`}>{item.title}</Link>
              <strong>{item.completion.toFixed(0)}%</strong>
            </div>
            <progress value={item.completion} max={100} style={{ width: "100%" }} />
          </article>
        ))}
      </div>
    </main>
  );
}
