"""Shared quiz question parsing, batch saving, and template download actions."""

import io
import logging
import re
import sys
from decimal import Decimal

from django.db import transaction
from django.db.models import Max, Q
from django.db.models.deletion import ProtectedError
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from admin.models import CourseEnrollment, QuizAttempt, QuizOption, QuizQuestion


QUESTION_RE = re.compile(
    r"^\s*(?:(?:question|q)\s*)?(\d{1,3})\s*(?:\.(?!\d)|[):\-])\s*(.+?)\s*$",
    re.IGNORECASE,
)
OPTION_RE = re.compile(
    r"^\s*(\*)?\s*(?:\(([A-Ha-h])\)|([A-Ha-h])\s*[.):]|([A-Ha-h])\s*[-–])\s*(.+?)\s*$"
)
ANSWER_RE = re.compile(r"^\s*(?:(?:correct\s*)?answer|ans|key)\s*[:\-]\s*(.+)$", re.IGNORECASE)
EXPLANATION_RE = re.compile(r"^\s*(?:explanation|reason|solution)\s*[:\-]\s*(.*)$", re.IGNORECASE)
MARKS_RE = re.compile(r"^\s*(?:marks|points|score)\s*[:\-]\s*(\d+(?:\.\d+)?)\s*$", re.IGNORECASE)

TYPE_TO_MODEL = {
    "mcq": QuizQuestion.QuestionType.SINGLE,
    "single": QuizQuestion.QuestionType.SINGLE,
    "multiple_select": QuizQuestion.QuestionType.MULTIPLE,
    "multiple": QuizQuestion.QuestionType.MULTIPLE,
    "true_false": QuizQuestion.QuestionType.TRUE_FALSE,
    "short_answer": QuizQuestion.QuestionType.SHORT,
    "short": QuizQuestion.QuestionType.SHORT,
}

MODEL_TO_UI_TYPE = {
    QuizQuestion.QuestionType.SINGLE: "mcq",
    QuizQuestion.QuestionType.MULTIPLE: "multiple_select",
    QuizQuestion.QuestionType.TRUE_FALSE: "true_false",
    QuizQuestion.QuestionType.SHORT: "short_answer",
}


def serialize_quiz_with_questions(quiz):
    """Return quiz dict including nested questions and options for the question bank UI."""
    questions = []
    for q in quiz.questions.prefetch_related("options").order_by("position", "id"):
        questions.append(
            {
                "id": q.id,
                "question_text": q.question_text,
                "question_type": MODEL_TO_UI_TYPE.get(q.question_type, "mcq"),
                "marks": float(q.points),
                "points": float(q.points),
                "position": q.position,
                "explanation": q.explanation,
                "options": [
                    {
                        "id": opt.id,
                        "option_text": opt.option_text,
                        "is_correct": opt.is_correct,
                        "position": opt.position,
                    }
                    for opt in q.options.order_by("position", "id")
                ],
            }
        )
    return {
        "id": quiz.id,
        "course": quiz.course_id,
        "title": quiz.title,
        "description": quiz.description,
        "pass_percentage": float(quiz.pass_percentage),
        "time_limit_seconds": quiz.time_limit_seconds,
        "max_attempts": quiz.max_attempts,
        "is_published": quiz.is_published,
        "created_by": quiz.created_by_id,
        "questions": questions,
        "questions_count": len(questions),
    }


def _normalise_extracted_text(text):
    """Repair common PDF line-wrap and whitespace artefacts without merging paragraphs."""
    text = (text or "").replace("\x00", " ").replace("\u00a0", " ")
    text = re.sub(r"[ \t]+", " ", text)
    return [line.strip() for line in text.splitlines() if line.strip()]


logger = logging.getLogger(__name__)


def _extract_pdf_text(raw_bytes):
    """Extract text from a PDF using whichever supported PDF backend is installed."""
    errors = []

    try:
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(raw_bytes))
        return "\n".join((page.extract_text() or "") for page in reader.pages)
    except ImportError as exc:
        errors.append(f"pypdf: {exc}")

    try:
        from PyPDF2 import PdfReader
        reader = PdfReader(io.BytesIO(raw_bytes))
        return "\n".join((page.extract_text() or "") for page in reader.pages)
    except ImportError as exc:
        errors.append(f"PyPDF2: {exc}")

    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(raw_bytes)) as pdf:
            return "\n".join((page.extract_text() or "") for page in pdf.pages)
    except ImportError as exc:
        errors.append(f"pdfplumber: {exc}")

    try:
        import pypdfium2 as pdfium
        doc = pdfium.PdfDocument(raw_bytes)
        pages = []
        try:
            for page in doc:
                textpage = page.get_textpage()
                try:
                    pages.append(textpage.get_text_range() or "")
                finally:
                    textpage.close()
                page.close()
        finally:
            doc.close()
        return "\n".join(pages)
    except ImportError as exc:
        errors.append(f"pypdfium2: {exc}")

    try:
        import fitz
        with fitz.open(stream=raw_bytes, filetype="pdf") as doc:
            return "\n".join((page.get_text() or "") for page in doc)
    except ImportError as exc:
        errors.append(f"pymupdf: {exc}")

    try:
        from pdfminer.high_level import extract_text as pdfminer_extract_text
        return pdfminer_extract_text(io.BytesIO(raw_bytes)) or ""
    except ImportError as exc:
        errors.append(f"pdfminer: {exc}")

    logger.warning(
        "No PDF extraction library available in Python %s (%s)",
        sys.executable,
        "; ".join(errors),
    )
    raise ValueError(
        "PDF support is unavailable: install pypdf on the backend "
        "(run `pip install pypdf==6.18.0` in the server's Django Python environment and restart the server)."
    )


def _extract_lines_from_file(file_obj):
    name = (getattr(file_obj, "name", "") or "").lower()
    raw_bytes = file_obj.read()

    if name.endswith(".docx"):
        from docx import Document

        doc = Document(io.BytesIO(raw_bytes))
        lines = []
        # Preserve paragraph content and table rows; table cells often contain quiz options.
        for paragraph in doc.paragraphs:
            if paragraph.text and paragraph.text.strip():
                lines.append(paragraph.text.strip())
        for table in doc.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    lines.append(" | ".join(cells))
        return lines

    if name.endswith((".txt", ".md", ".csv")):
        try:
            text = raw_bytes.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw_bytes.decode("latin-1", errors="replace")
        return _normalise_extracted_text(text)

    if name.endswith(".pdf"):
        text = _extract_pdf_text(raw_bytes)
        if len(re.sub(r"\s+", "", text)) < 40:
            # Scanned/image-only PDFs need optional OCR dependencies and the Tesseract binary.
            try:
                from pdf2image import convert_from_bytes
                import pytesseract
                images = convert_from_bytes(raw_bytes)
                text = "\n".join(pytesseract.image_to_string(image) for image in images)
            except ImportError as exc:
                raise ValueError(
                    "This PDF appears to be scanned or image-only. Install pdf2image and pytesseract, "
                    "and configure the Tesseract and Poppler binaries, or upload a searchable PDF/DOCX."
                ) from exc
            except Exception as exc:
                raise ValueError(
                    "OCR could not read this scanned PDF. Check that Tesseract and Poppler are installed."
                ) from exc
        return _normalise_extracted_text(text)

    raise ValueError("Unsupported file format. Upload a PDF, DOCX, TXT, MD, or CSV file.")


def parse_quiz_document(file_obj):
    """Parse common numbered-question, option, answer-key and explanation layouts."""
    lines = _extract_lines_from_file(file_obj)
    questions = []
    current = None
    answer_letters = set()
    answer_text = ""

    def append_continuation(target, value):
        value = value.strip()
        if not value:
            return
        if target == "question":
            current["question_text"] = (current["question_text"] + " " + value).strip()
        elif target == "option" and current["options"]:
            current["options"][-1]["option_text"] = (
                current["options"][-1]["option_text"] + " " + value
            ).strip()
        elif target == "explanation":
            current["explanation"] = (current["explanation"] + " " + value).strip()

    def finalize_current():
        nonlocal current, answer_letters, answer_text
        if not current or not current["question_text"].strip():
            current, answer_letters, answer_text = None, set(), ""
            return
        if answer_letters:
            for option in current["options"]:
                if option["char"] in answer_letters:
                    option["is_correct"] = True
        if answer_text:
            normalized_answer = re.sub(r"\s+", " ", answer_text).strip().casefold()
            for option in current["options"]:
                if option["option_text"].strip().casefold() == normalized_answer:
                    option["is_correct"] = True

        correct_count = sum(bool(option["is_correct"]) for option in current["options"])
        option_values = {o["option_text"].strip().casefold() for o in current["options"]}
        if not current["options"]:
            current["question_type"] = "short_answer"
        elif len(current["options"]) == 2 and option_values == {"true", "false"}:
            current["question_type"] = "true_false"
        elif correct_count > 1:
            current["question_type"] = "multiple_select"
        else:
            current["question_type"] = "mcq"
        current["options"] = [
            {k: v for k, v in option.items() if k != "char"}
            for option in current["options"]
        ]
        questions.append(current)
        current, answer_letters, answer_text = None, set(), ""

    last_target = "question"
    for line in lines:
        q_match = QUESTION_RE.match(line)
        if q_match:
            finalize_current()
            current = {
                "question_text": q_match.group(2).strip(),
                "question_type": "mcq",
                "marks": 1,
                "explanation": "",
                "options": [],
            }
            last_target = "question"
            continue

        if current is None:
            continue

        opt_match = OPTION_RE.match(line)
        if opt_match:
            star, letter_a, letter_b, letter_c, option_text = opt_match.groups()
            letter = (letter_a or letter_b or letter_c).upper()
            marked = bool(star) or option_text.rstrip().endswith("*")
            option_text = option_text.rstrip().removesuffix("*").strip()
            current["options"].append({
                "char": letter,
                "option_text": option_text,
                "is_correct": marked,
            })
            last_target = "option"
            continue

        ans_match = ANSWER_RE.match(line)
        if ans_match:
            raw = ans_match.group(1).strip()
            tokens = re.findall(r"(?<![A-Z])[A-H](?![A-Z])", raw.upper())
            if tokens and re.fullmatch(r"[\s,;/&ANDandA-Ha-h]+", raw):
                answer_letters.update(tokens)
            else:
                answer_text = raw
            last_target = "answer"
            continue

        exp_match = EXPLANATION_RE.match(line)
        if exp_match:
            current["explanation"] = exp_match.group(1).strip()
            last_target = "explanation"
            continue

        marks_match = MARKS_RE.match(line)
        if marks_match:
            current["marks"] = float(marks_match.group(1))
            last_target = "marks"
            continue

        if line.strip().lower() in {"true", "false"} and not current["options"]:
            current["options"].append({
                "char": "T" if line.strip().lower() == "true" else "F",
                "option_text": line.strip().title(),
                "is_correct": False,
            })
            last_target = "option"
        elif last_target == "option" and current["options"]:
            append_continuation("option", line)
        elif last_target == "explanation":
            append_continuation("explanation", line)
        elif last_target in {"question", "marks", "answer"}:
            append_continuation("question", line)

    finalize_current()
    return questions


def save_quiz_questions(quiz, questions_data, replace_existing=False):
    """Persist parsed or manually edited questions and options for a quiz."""
    if not isinstance(questions_data, list) or len(questions_data) == 0:
        raise ValueError("At least one question is required.")

    with transaction.atomic():
        if replace_existing:
            try:
                quiz.questions.all().delete()
            except ProtectedError as exc:
                raise ValueError(
                    "Cannot replace existing questions because students have already submitted answers to them. "
                    "Uncheck 'Replace Existing' to append new questions instead."
                ) from exc

        max_pos = quiz.questions.aggregate(m=Max("position")).get("m") or 0
        next_pos = max_pos + 1
        created_count = 0

        for item in questions_data:
            q_text = (item.get("question_text") or "").strip()
            if not q_text:
                continue

            raw_type = (item.get("question_type") or "mcq").strip().lower()
            model_type = TYPE_TO_MODEL.get(raw_type, QuizQuestion.QuestionType.SINGLE)
            raw_marks = item.get("marks", item.get("points", 1))
            try:
                points = Decimal(str(raw_marks if raw_marks not in (None, "") else 1))
            except Exception:
                points = Decimal("1.00")

            question = QuizQuestion.objects.create(
                quiz=quiz,
                question_text=q_text,
                question_type=model_type,
                points=max(Decimal("0.00"), points),
                position=next_pos,
                explanation=(item.get("explanation") or "").strip(),
            )
            next_pos += 1
            created_count += 1

            options = item.get("options") or []
            for opt_idx, opt in enumerate(options, start=1):
                opt_text = (opt.get("option_text") or "").strip()
                if not opt_text:
                    continue
                QuizOption.objects.create(
                    question=question,
                    option_text=opt_text,
                    is_correct=bool(opt.get("is_correct", False)),
                    position=opt_idx,
                )

        if created_count == 0:
            raise ValueError("No valid questions with text were provided.")

    return created_count


def build_sample_template_response(file_format="docx"):
    sample_lines = [
        "1. What is the primary purpose of Retrieval Augmented Generation (RAG)?",
        "A) To replace databases with vectors",
        "B) To ground LLM outputs in verified external knowledge",
        "C) To train models from scratch",
        "D) To speed up graphic rendering",
        "Answer: B",
        "Explanation: RAG supplements prompts with domain knowledge.",
        "Marks: 2",
        "",
        "2. Which HTTP method is idempotent and typically used to update a resource completely?",
        "A) POST",
        "*B) PUT",
        "C) CONNECT",
        "D) TRACE",
        "Explanation: PUT replaces the target resource and is idempotent.",
        "Marks: 1",
    ]

    if file_format == "txt":
        response = HttpResponse("\n".join(sample_lines), content_type="text/plain; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="quiz_questions_template.txt"'
        return response

    from docx import Document

    doc = Document()
    doc.add_heading("Quiz Questions Upload Template", level=1)
    for line in sample_lines:
        doc.add_paragraph(line)

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    response = HttpResponse(
        buf.getvalue(),
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    response["Content-Disposition"] = 'attachment; filename="quiz_questions_template.docx"'
    return response


class QuizQuestionsActionMixin:
    """Mixin adding parse-document, upload-questions, batch-save-questions, and sample-template endpoints."""

    MAX_QUIZ_UPLOAD_BYTES = 20 * 1024 * 1024
    MAX_QUIZ_QUESTIONS = 200

    @action(
        detail=False,
        methods=["post"],
        url_path="parse-document",
        parser_classes=[MultiPartParser, FormParser],
    )
    def parse_document(self, request):
        upload_file = request.FILES.get("file")
        if not upload_file:
            return Response({"error": "No file was uploaded."}, status=status.HTTP_400_BAD_REQUEST)
        if getattr(upload_file, "size", 0) > self.MAX_QUIZ_UPLOAD_BYTES:
            return Response({"error": "File exceeds the 20 MB upload limit."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            questions = parse_quiz_document(upload_file)
            if len(questions) > self.MAX_QUIZ_QUESTIONS:
                return Response(
                    {"error": f"Document exceeds the maximum of {self.MAX_QUIZ_QUESTIONS} questions."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except ValueError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response(
                {"error": "Failed to parse quiz document."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"questions": questions, "count": len(questions)})

    @action(
        detail=True,
        methods=["post"],
        url_path="upload-questions",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_questions(self, request, pk=None):
        quiz = self.get_object()
        upload_file = request.FILES.get("file")
        if not upload_file:
            return Response(
                {"success": False, "error": "Please attach a PDF, DOCX, TXT, MD, or CSV questions file."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if getattr(upload_file, "size", 0) > self.MAX_QUIZ_UPLOAD_BYTES:
            return Response(
                {"success": False, "error": "File exceeds the 20 MB upload limit."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        replace_raw = str(request.data.get("replace_existing", "false")).strip().lower()
        replace_existing = replace_raw in ("true", "1", "yes")

        try:
            questions = parse_quiz_document(upload_file)
            if not questions:
                return Response(
                    {
                        "success": False,
                        "error": "No questions could be identified in the file. Please check the sample template format.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if len(questions) > self.MAX_QUIZ_QUESTIONS:
                return Response(
                    {"success": False, "error": f"Document exceeds the maximum of {self.MAX_QUIZ_QUESTIONS} questions."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            count = save_quiz_questions(quiz, questions, replace_existing=replace_existing)
        except ValueError as exc:
            return Response({"success": False, "error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response(
                {"success": False, "error": "Failed to upload questions."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "success": True,
                "message": f"Uploaded {count} questions to {quiz.title} successfully!",
                "count": count,
                "quiz": serialize_quiz_with_questions(quiz),
            }
        )

    @action(detail=True, methods=["post"], url_path="batch-save-questions")
    def batch_save_questions(self, request, pk=None):
        quiz = self.get_object()
        questions = request.data.get("questions")
        if not isinstance(questions, list):
            return Response({"success": False, "error": "questions must be a list."}, status=status.HTTP_400_BAD_REQUEST)
        if len(questions) > self.MAX_QUIZ_QUESTIONS:
            return Response(
                {"success": False, "error": f"Cannot save more than {self.MAX_QUIZ_QUESTIONS} questions at once."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        for q in questions:
            if not isinstance(q, dict):
                return Response({"success": False, "error": "Each question must be an object."}, status=status.HTTP_400_BAD_REQUEST)
            text = str(q.get("question") or q.get("question_text") or "")
            if len(text) > 5000:
                return Response({"success": False, "error": "Question text exceeds 5000 characters."}, status=status.HTTP_400_BAD_REQUEST)
            opts = q.get("options") or []
            if not isinstance(opts, list) or len(opts) > 10:
                return Response({"success": False, "error": "Options must be a list of at most 10 items."}, status=status.HTTP_400_BAD_REQUEST)
        replace_existing = bool(request.data.get("replace_existing", False))
        try:
            count = save_quiz_questions(quiz, questions, replace_existing=replace_existing)
        except ValueError as exc:
            return Response({"success": False, "error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "success": True,
                "message": f"Saved {count} questions to {quiz.title} successfully!",
                "count": count,
                "quiz": serialize_quiz_with_questions(quiz),
            }
        )

    @action(detail=False, methods=["get"], url_path="sample-template")
    def sample_template(self, request):
        file_format = (request.query_params.get("file_format") or "docx").strip().lower()
        return build_sample_template_response(file_format=file_format)

    @action(detail=True, methods=["get"], url_path="attempts")
    def attempts(self, request, pk=None):
        quiz = self.get_object()
        qs = (
            QuizAttempt.objects.filter(quiz=quiz)
            .select_related("student")
            .order_by("-submitted_at", "-id")
        )
        u = request.user
        if not (u.is_superuser or getattr(u, "role", "") == "admin"):
            enrolled_ids = CourseEnrollment.objects.filter(enrolled_by=u).values_list("student_id", flat=True)
            qs = qs.filter(Q(student__created_by=u) | Q(student_id__in=enrolled_ids))
        results = []
        for att in qs:
            st = att.student
            name = ((st.get_full_name() or "").strip() or st.username or st.email) if st else "Student"
            pct = float(att.percentage) if att.percentage is not None else 0.0
            results.append(
                {
                    "id": att.id,
                    "student_id": att.student_id,
                    "student_name": name,
                    "student_email": st.email if st else "",
                    "attempt_number": att.attempt_number,
                    "status": att.status,
                    "score": float(att.score) if att.score is not None else 0.0,
                    "percentage": pct,
                    "passed": pct >= float(quiz.pass_percentage),
                    "started_at": att.started_at.isoformat() if att.started_at else None,
                    "submitted_at": att.submitted_at.isoformat() if att.submitted_at else None,
                }
            )
        return Response({"quiz_id": quiz.id, "quiz_title": quiz.title, "count": len(results), "attempts": results})
