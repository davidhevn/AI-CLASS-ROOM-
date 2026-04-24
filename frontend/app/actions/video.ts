"use server";

import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function getUrl(path: string) {
  const base = API_URL.endsWith("/") ? API_URL.slice(0, -1) : API_URL;
  return `${base}${path}`;
}

async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

export async function createVideoJob(
  lectureId: string,
  scriptText: string,
  teacherImageUrl: string,
  options?: {
    language?: string;
    voice?: string;
    watermarkText?: string;
  }
) {
  try {
    const token = await getToken();
    const targetUrl = getUrl(`/api/video/${lectureId}/create`);
    
    // Build query params
    const params = new URLSearchParams();
    params.set("language", options?.language || "vi");
    if (options?.voice) params.set("voice", options.voice);
    if (options?.watermarkText) params.set("watermark_text", options.watermarkText);
    
    const fullUrl = `${targetUrl}?${params.toString()}`;
    
    const res = await fetch(fullUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        script_text: scriptText,
        teacher_image_url: teacherImageUrl,
      }),
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      const text = await res.text();
      return { error: `Server returned invalid response: ${text.slice(0, 50)}` };
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || data.message || "Tạo video thất bại" };
    }

    return { success: true, data: data.data };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Lỗi hệ thống";
    return { error: `Đã xảy ra lỗi: ${errorMsg}` };
  }
}

export async function getVideoJobStatus(jobId: string) {
  try {
    const token = await getToken();
    const res = await fetch(getUrl(`/api/video/jobs/${jobId}/status`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Lỗi khi lấy trạng thái" };

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Máy chủ trả về dữ liệu không hợp lệ" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Lỗi kết nối máy chủ" };
  }
}

export async function listVideoJobs(lectureId?: string) {
  try {
    const token = await getToken();
    const params = lectureId ? `?lecture_id=${lectureId}` : "";
    
    const res = await fetch(getUrl(`/api/video/jobs${params}`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Lỗi khi lấy danh sách" };
    
    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Dữ liệu không hợp lệ" };

    const data = await res.json();
    return { success: true, data: data.data || [] };
  } catch {
    return { error: "Lỗi k��t nối" };
  }
}

export async function checkVideoSystem() {
  try {
    const res = await fetch(getUrl("/api/video/check"), {
      cache: "no-store",
    });

    if (!res.ok) return { error: "System check failed" };

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Invalid response" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Cannot connect to video service" };
  }
}

export async function saveVideoProgress(
  lectureId: string,
  watchTimeSeconds: number,
  lastPositionSeconds: number,
  totalDurationSeconds: number
) {
  try {
    const token = await getToken();
    
    const res = await fetch(
      `${getUrl(`/api/video/${lectureId}/watch-progress`)}?watch_time_seconds=${watchTimeSeconds}&last_position_seconds=${lastPositionSeconds}&total_duration_seconds=${totalDurationSeconds}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) return { error: "Failed to save progress" };

    return { success: true };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getVideoProgress(lectureId: string) {
  try {
    const token = await getToken();
    
    const res = await fetch(getUrl(`/api/video/${lectureId}/watch-progress`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Failed to get progress" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Connection error" };
  }
}

export async function updateWatchProgress(
  lectureId: string,
  watchTimeSeconds: number,
  lastPositionSeconds: number,
  totalDurationSeconds: number
) {
  try {
    const token = await getToken();
    const res = await fetch(
      `${getUrl(`/api/video/${lectureId}/watch-progress?watch_time_seconds=${watchTimeSeconds}&last_position_seconds=${lastPositionSeconds}&total_duration_seconds=${totalDurationSeconds}`)}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) return { error: "Update failed" };

    return { success: true };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getWatchProgress(lectureId: string) {
  try {
    const token = await getToken();
    const res = await fetch(getUrl(`/api/video/${lectureId}/watch-progress`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Get failed" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getVideoStats(lectureId: string) {
  try {
    const token = await getToken();
    const res = await fetch(
      `${getUrl(`/api/video/${lectureId}/video-stats`)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    if (!res.ok) return { error: "Get stats failed" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Connection error" };
  }
}