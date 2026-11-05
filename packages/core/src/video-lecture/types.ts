/**
 * Video Lecture Studio — Types & Data Structures (AI Class Room)
 */

export interface TeacherAvatar {
  id: string;
  name: string;
  title: string;
  gender: "male" | "female";
  avatarUrl: string;
  defaultVoice: string;
  bio: string;
}

export interface LectureSegment {
  id: string;
  order: number;
  title: string;
  slideBullets: string[];
  speechText: string;
  durationSeconds: number;
  startSeconds: number;
  endSeconds: number;
  visualType: "avatar-focus" | "slide-split" | "concept-highlight";
  keywords?: string[];
}

export interface LectureSubtitleCue {
  id: string;
  start: number;
  end: number;
  startFormatted: string; // "00:00:05.120"
  endFormatted: string;   // "00:00:09.450"
  text: string;
}

export interface VideoLecturePayload {
  id: string;
  notebookId: string;
  title: string;
  topic: string;
  teacher: TeacherAvatar;
  slideTheme: "modern" | "academic" | "chalkboard";
  totalDurationSeconds: number;
  segments: LectureSegment[];
  subtitles: LectureSubtitleCue[];
  vttContent: string;
  srtContent: string;
  audioUrl?: string | null;
  videoUrl?: string | null;
  voiceSampleUrl?: string | null;
  createdAt: string;
}
