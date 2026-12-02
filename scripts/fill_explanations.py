#!/usr/bin/env python3
"""
Resumable batch script to generate concise, accurate answer explanations for
GATE / GPAT / NIPER pharmacy questions in qbank_final.csv (and optionally
sync them to qbank_final.json and gate_pharma_final_batch_*.csv).

Uses only the Python standard library (no pip install needed).
Supports Gemini (GEMINI_API_KEY) and OpenAI (OPENAI_API_KEY) REST APIs.

Examples:
  # Preview how many rows need explanations (no API calls):
  python scripts/fill_explanations.py --dry-run

  # Test on 20 questions first with Gemini:
  set GEMINI_API_KEY=your_key_here
  python scripts/fill_explanations.py --provider gemini --limit 20

  # Run full backfill (resumable via checkpoint JSONL):
  python scripts/fill_explanations.py --provider gemini --workers 6 --batch-size 10

  # Also rewrite reviewer/source-note explanations & sync JSON + import batches:
  python scripts/fill_explanations.py --provider gemini --rewrite-meta-notes --update-json --update-import-batches
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import glob
import json
import os
import pathlib
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from typing import Any

DEFAULT_CSV = (
    pathlib.Path(__file__).resolve().parent.parent
    / "outputs"
    / "2026-11-29-qbank-review"
    / "qbank_final.csv"
)
DEFAULT_JSON = DEFAULT_CSV.with_suffix(".json")
DEFAULT_IMPORT_DIR = (
    pathlib.Path(__file__).resolve().parent.parent
    / "outputs"
    / "2026-11-29-qbank-import-final"
)

SOURCE_PLACEHOLDER_RE = re.compile(
    r"^(source key only|source:|ref:|reference:|(n/?a|none|null|tbd|-+|\.+)$)",
    re.IGNORECASE,
)

META_NOTE_RE = re.compile(
    r"(the reference[’']s|the stem |printed .{0,30}(need repair|malformed)|"
    r"do not reuse the malformed|cannot establish a universal|"
    r"prevent common reference-table errors|keep the question supplied range)",
    re.IGNORECASE,
)

SYSTEM_PROMPT = """You are a senior pharmacy educator (GPAT / GATE / NIPER).
Given a batch of multiple-choice pharmacy questions with their options and keyed correct answer(s), write a concise, accurate, student-facing explanation (1-3 sentences) for each question.

Rules:
1. Explain WHY the keyed correct answer is right (mechanism, formula, law/schedule, pharmacognosy source, calculation step, or key distinction).
2. If it is a numerical calculation, show the formula and substitution briefly.
3. Do NOT mention "source file", "OCR", "printed key", "reference table error", or meta-commentary about the question bank.
4. Keep each explanation clear, factual, and self-contained.
5. Return ONLY a JSON object mapping each question's exact "id" to its explanation string."""


def needs_explanation(explanation: str, rewrite_meta_notes: bool) -> str | None:
    """Return reason code if the row needs an explanation, else None."""
    text = (explanation or "").strip()
    if not text:
        return "empty"
    if SOURCE_PLACEHOLDER_RE.match(text):
        return "source_placeholder"
    if rewrite_meta_notes and META_NOTE_RE.search(text):
        return "meta_note"
    return None


def format_question_item(row: dict[str, str]) -> dict[str, Any]:
    """Extract compact question payload for the LLM prompt."""
    options = {}
    for letter in "ABCDEFGHIJ":
        val = (row.get(f"option{letter}") or "").strip()
        if val:
            options[letter] = val
    return {
        "id": row["id"],
        "subject": (row.get("subject") or "").strip(),
        "type": (row.get("type") or "").strip(),
        "question": (row.get("question") or "").strip(),
        "options": options,
        "correct": (row.get("correct") or "").strip(),
    }


def _http_post_json(
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
    timeout: int = 90,
) -> dict[str, Any]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def call_gemini(
    items: list[dict[str, Any]],
    api_key: str,
    model: str,
) -> dict[str, str]:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}"
        f":generateContent?key={api_key}"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Generate explanations for these questions and return "
                            "a JSON object {id: explanation}:\n"
                            + json.dumps(items, ensure_ascii=False)
                        )
                    }
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }
    resp = _http_post_json(
        url, {"Content-Type": "application/json"}, payload
    )
    text = resp["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError(f"Expected JSON object from Gemini, got {type(parsed)}")
    return {str(k): str(v).strip() for k, v in parsed.items() if str(v).strip()}


def call_openai(
    items: list[dict[str, Any]],
    api_key: str,
    model: str,
) -> dict[str, str]:
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": (
                    "Generate explanations for these questions and return "
                    "a JSON object {id: explanation}:\n"
                    + json.dumps(items, ensure_ascii=False)
                ),
            },
        ],
    }
    resp = _http_post_json(
        url,
        {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        payload,
    )
    text = resp["choices"][0]["message"]["content"]
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError(f"Expected JSON object from OpenAI, got {type(parsed)}")
    return {str(k): str(v).strip() for k, v in parsed.items() if str(v).strip()}


def call_with_retries(
    provider: str,
    items: list[dict[str, Any]],
    api_key: str,
    model: str,
    max_retries: int = 7,
) -> dict[str, str]:
    fn = call_gemini if provider == "gemini" else call_openai
    delay = 3.0
    for attempt in range(1, max_retries + 1):
        try:
            return fn(items, api_key, model)
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")[:400]
            if exc.code == 429 and attempt < max_retries:
                wait = min(20.0 * attempt, 65.0)
                time.sleep(wait)
                continue
            if exc.code in (500, 502, 503, 504) and attempt < max_retries:
                time.sleep(delay)
                delay = min(delay * 2, 60.0)
                continue
            raise RuntimeError(f"HTTP {exc.code}: {body}") from exc
        except Exception:
            if attempt < max_retries:
                time.sleep(delay)
                delay = min(delay * 2, 60.0)
                continue
            raise
    return {}


def load_checkpoint(ckpt_path: pathlib.Path) -> dict[str, str]:
    results: dict[str, str] = {}
    if not ckpt_path.exists():
        return results
    with ckpt_path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                if rec.get("id") and rec.get("explanation"):
                    results[rec["id"]] = rec["explanation"].strip()
            except json.JSONDecodeError:
                continue
    return results


def sync_import_batches(
    import_dir: pathlib.Path,
    rows_by_q_correct: dict[tuple[str, str], str],
) -> tuple[int, int]:
    """Update gate_pharma_final_batch_*.csv files where explanation is empty or source-key placeholder."""
    batch_files = sorted(import_dir.glob("gate_pharma_final_batch_*.csv"))
    updated_files = 0
    updated_rows = 0
    for bf in batch_files:
        with bf.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            fieldnames = reader.fieldnames or []
            batch_rows = list(reader)
        changed = False
        for r in batch_rows:
            cur = (r.get("explanation") or "").strip()
            if not cur or SOURCE_PLACEHOLDER_RE.match(cur):
                key = ((r.get("question") or "").strip(), (r.get("correct") or "").strip())
                new_exp = rows_by_q_correct.get(key)
                if new_exp:
                    r["explanation"] = new_exp
                    changed = True
                    updated_rows += 1
        if changed:
            with bf.open("w", encoding="utf-8-sig", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=fieldnames)
                writer.writeheader()
                writer.writerows(batch_rows)
            updated_files += 1
    return updated_files, updated_rows


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fill missing/source-placeholder explanations in qbank_final.csv"
    )
    parser.add_argument("--input", type=pathlib.Path, default=DEFAULT_CSV)
    parser.add_argument(
        "--output",
        type=pathlib.Path,
        default=None,
        help="Output CSV path (default: <input>_explained.csv unless --in-place)",
    )
    parser.add_argument("--in-place", action="store_true", help="Overwrite input CSV")
    parser.add_argument(
        "--checkpoint",
        type=pathlib.Path,
        default=None,
        help="JSONL checkpoint file for resuming",
    )
    parser.add_argument(
        "--provider",
        choices=["gemini", "openai"],
        default="gemini",
    )
    parser.add_argument("--model", default=None)
    parser.add_argument("--batch-size", type=int, default=10)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--limit", type=int, default=0, help="Process at most N rows")
    parser.add_argument(
        "--rewrite-meta-notes",
        action="store_true",
        help="Also rewrite reviewer/source-correction notes in existing explanations",
    )
    parser.add_argument("--update-json", action="store_true")
    parser.add_argument("--update-import-batches", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    if not args.input.exists():
        print(f"Input CSV not found: {args.input}", file=sys.stderr)
        return 1

    output_path = (
        args.input
        if args.in_place
        else (args.output or args.input.with_name(args.input.stem + "_explained.csv"))
    )
    ckpt_path = args.checkpoint or args.input.with_name(
        args.input.stem + "_explanations_ckpt.jsonl"
    )

    with args.input.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        rows = list(reader)

    reason_counts: dict[str, int] = {}
    targets: list[dict[str, str]] = []
    for r in rows:
        reason = needs_explanation(r.get("explanation", ""), args.rewrite_meta_notes)
        if reason:
            reason_counts[reason] = reason_counts.get(reason, 0) + 1
            targets.append(r)

    done_map = load_checkpoint(ckpt_path)
    pending = [r for r in targets if r["id"] not in done_map]
    if args.limit > 0:
        pending = pending[: args.limit]

    print(f"Total rows in CSV: {len(rows)}")
    print(f"Rows needing explanation: {len(targets)} {reason_counts}")
    print(f"Already in checkpoint: {len(done_map)}")
    print(f"Pending this run: {len(pending)}")

    if args.dry_run:
        return 0

    if pending:
        env_var = "GEMINI_API_KEY" if args.provider == "gemini" else "OPENAI_API_KEY"
        api_key = os.environ.get(env_var, "").strip()
        if not api_key:
            print(f"Missing {env_var} environment variable.", file=sys.stderr)
            return 1
        model = args.model or (
            "gemini-flash-lite-latest" if args.provider == "gemini" else "gpt-4o-mini"
        )

        batches = [
            [format_question_item(r) for r in pending[i : i + args.batch_size]]
            for i in range(0, len(pending), args.batch_size)
        ]
        lock = threading.Lock()
        completed_count = 0
        failed_batches = 0

        with ckpt_path.open("a", encoding="utf-8") as ckpt_f:
            def run_batch(batch: list[dict[str, Any]]) -> tuple[int, int]:
                res = call_with_retries(args.provider, batch, api_key, model)
                with lock:
                    written = 0
                    for item in batch:
                        qid = item["id"]
                        exp = res.get(qid, "").strip()
                        if exp:
                            done_map[qid] = exp
                            ckpt_f.write(
                                json.dumps(
                                    {"id": qid, "explanation": exp},
                                    ensure_ascii=False,
                                )
                                + "\n"
                            )
                            written += 1
                    ckpt_f.flush()
                    return written, len(batch)

            with concurrent.futures.ThreadPoolExecutor(
                max_workers=args.workers
            ) as pool:
                futures = [pool.submit(run_batch, b) for b in batches]
                for idx, fut in enumerate(
                    concurrent.futures.as_completed(futures), start=1
                ):
                    try:
                        written, total_b = fut.result()
                        completed_count += written
                        if idx % 10 == 0 or idx == len(batches):
                            print(
                                f"[{idx}/{len(batches)} batches] "
                                f"+{completed_count} explanations saved to checkpoint"
                            )
                    except Exception as exc:
                        failed_batches += 1
                        print(f"Batch failed: {exc}", file=sys.stderr)

        print(
            f"Generation finished: {completed_count} new, "
            f"{failed_batches} failed batches."
        )

    # Apply checkpointed explanations to rows
    applied = 0
    for r in rows:
        if r["id"] in done_map:
            if needs_explanation(r.get("explanation", ""), args.rewrite_meta_notes):
                r["explanation"] = done_map[r["id"]]
                applied += 1

    with output_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {output_path} (applied {applied} explanations)")

    if args.update_json and DEFAULT_JSON.exists():
        with DEFAULT_JSON.open("r", encoding="utf-8") as f:
            jdata = json.load(f)
        json_updated = 0
        for q in jdata.get("questions", []):
            qid = q.get("id")
            if qid in done_map and needs_explanation(
                q.get("explanation", ""), args.rewrite_meta_notes
            ):
                q["explanation"] = done_map[qid]
                json_updated += 1
        out_json = (
            DEFAULT_JSON
            if args.in_place
            else output_path.with_suffix(".json")
        )
        with out_json.open("w", encoding="utf-8") as f:
            json.dump(jdata, f, ensure_ascii=False, indent=2)
        print(f"Wrote {out_json} (updated {json_updated} questions)")

    if args.update_import_batches and DEFAULT_IMPORT_DIR.exists():
        by_qc = {
            ((r.get("question") or "").strip(), (r.get("correct") or "").strip()): (
                r.get("explanation") or ""
            ).strip()
            for r in rows
            if (r.get("explanation") or "").strip()
        }
        uf, ur = sync_import_batches(DEFAULT_IMPORT_DIR, by_qc)
        print(f"Updated {ur} rows across {uf} import batch CSVs in {DEFAULT_IMPORT_DIR}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
