#!/usr/bin/env node
/** Summarize acceptance CSVs without inventing missing human results. */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const EVAL = join(ROOT, "backend", "evaluation");

function readCsv(path) {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",");
  return lines.slice(1).filter(Boolean).map((line) => {
    // simple CSV (no embedded commas in evaluation sheets)
    const cols = line.split(",");
    const row = {};
    headers.forEach((h, i) => {
      row[h.trim()] = (cols[i] ?? "").trim();
    });
    return row;
  });
}

function bloomSummary(rows) {
  const reviewed = rows.filter((r) => r.expected_level && r.observed_level);
  const correct = reviewed.filter(
    (r) => r.expected_level.toLowerCase() === r.observed_level.toLowerCase(),
  ).length;
  const accuracy = reviewed.length
    ? Math.round((correct / reviewed.length) * 10000) / 100
    : null;
  return {
    reviewed_items: reviewed.length,
    correct_items: correct,
    accuracy_percent: accuracy,
    target_percent: 85,
    achieved: accuracy != null && accuracy >= 85,
  };
}

function susSummary(rows) {
  const scores = [];
  for (const row of rows) {
    try {
      const answers = Array.from({ length: 10 }, (_, i) => Number(row[`q${i + 1}`]));
      if (answers.some((a) => !Number.isInteger(a) || a < 1 || a > 5)) continue;
      const contribution = answers.reduce(
        (sum, answer, index) =>
          sum + (index % 2 === 0 ? answer - 1 : 5 - answer),
        0,
      );
      scores.push(contribution * 2.5);
    } catch {
      // skip
    }
  }
  const average = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
    : null;
  return {
    valid_responses: scores.length,
    average_score: average,
    target_score: 68,
    achieved: average != null && average >= 68,
  };
}

function videoSummary(rows) {
  const done = rows.filter((r) => r.wall_clock_sec && r.script_duration_sec);
  const ratios = done.map((r) => Number(r.wall_clock_sec) / Number(r.script_duration_sec));
  const avgRatio = ratios.length
    ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100) / 100
    : null;
  // Target in proposal: <5 min wall per 10 min lecture => ratio < 0.5
  return {
    jobs_recorded: done.length,
    avg_wall_per_script_ratio: avgRatio,
    target_ratio_lt: 0.5,
    achieved: avgRatio != null && avgRatio < 0.5,
  };
}

function ragSummary(rows) {
  const graded = rows.filter((r) => r.answer_ok !== "" && r.citation_ok !== "");
  const answerOk = graded.filter((r) => r.answer_ok === "1" || r.answer_ok.toLowerCase() === "true").length;
  const citationOk = graded.filter((r) => r.citation_ok === "1" || r.citation_ok.toLowerCase() === "true").length;
  return {
    graded_items: graded.length,
    answer_accuracy_percent: graded.length
      ? Math.round((answerOk / graded.length) * 10000) / 100
      : null,
    citation_accuracy_percent: graded.length
      ? Math.round((citationOk / graded.length) * 10000) / 100
      : null,
  };
}

function languageSummary(rows) {
  const tested = rows.filter((r) => r.ok === "1" || r.ok.toLowerCase() === "true");
  const vi = tested.some((r) => r.language === "vi");
  const en = tested.some((r) => r.language === "en");
  return {
    tested_flows: tested.length,
    vietnamese_ok: vi,
    english_ok: en,
    achieved: vi && en,
  };
}

function uptimeSummary() {
  const path = join(EVAL, "uptime_summary.json");
  if (!existsSync(path)) {
    return { samples: 0, uptime_percent: null, target_percent: 95, achieved: false };
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

const report = {
  generated_at: new Date().toISOString(),
  bloom: bloomSummary(readCsv(join(EVAL, "bloom_review.csv"))),
  sus: susSummary(readCsv(join(EVAL, "sus_responses.csv"))),
  video: videoSummary(readCsv(join(EVAL, "video_bench.csv"))),
  rag: ragSummary(readCsv(join(EVAL, "rag_bench.csv"))),
  language: languageSummary(readCsv(join(EVAL, "language_checklist.csv"))),
  uptime: uptimeSummary(),
  note: "A missing value is unverified and must not be reported as achieved. Human cohort results supersede technical calibration rows.",
};

mkdirSync(EVAL, { recursive: true });
const out = join(EVAL, "acceptance_summary.json");
writeFileSync(out, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
