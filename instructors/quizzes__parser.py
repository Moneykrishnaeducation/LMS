import re
import io
import logging

logger = logging.getLogger(__name__)

try:
    import docx
except ImportError:
    docx = None

try:
    import pypdf
except ImportError:
    pypdf = None


def extract_text_from_file(uploaded_file) -> str:
    """
    Extracts plain text from an uploaded file (Word .docx, PDF .pdf, or plain text).
    """
    filename = getattr(uploaded_file, 'name', 'file.txt').lower()
    
    # Read file content safely
    if hasattr(uploaded_file, 'read'):
        content = uploaded_file.read()
        if hasattr(uploaded_file, 'seek'):
            uploaded_file.seek(0)
    else:
        content = uploaded_file

    file_io = io.BytesIO(content) if isinstance(content, (bytes, bytearray)) else io.BytesIO(content.encode('utf-8'))

    # 1. Word Document (.docx / .doc)
    if filename.endswith('.docx') or filename.endswith('.doc'):
        if docx is None:
            raise ValueError("python-docx library is not installed on the server.")
        try:
            doc = docx.Document(file_io)
            lines = []
            for p in doc.paragraphs:
                txt = p.text.strip()
                if txt:
                    lines.append(txt)
            for table in doc.tables:
                for row in table.rows:
                    row_txt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_txt:
                        lines.append(row_txt)
            return "\n".join(lines)
        except Exception as e:
            logger.warning(f"Failed to read as docx, attempting fallback decode: {e}")
            try:
                return content.decode('utf-8', errors='ignore')
            except Exception:
                raise ValueError(f"Could not parse Word document: {str(e)}")

    # 2. PDF Document (.pdf)
    elif filename.endswith('.pdf'):
        if pypdf is None:
            raise ValueError("pypdf library is not installed on the server.")
        try:
            reader = pypdf.PdfReader(file_io)
            lines = []
            for page in reader.pages:
                txt = page.extract_text()
                if txt:
                    lines.append(txt.strip())
            return "\n".join(lines)
        except Exception as e:
            raise ValueError(f"Could not parse PDF document: {str(e)}")

    # 3. Text / Markdown / CSV / JSON
    else:
        try:
            return content.decode('utf-8')
        except UnicodeDecodeError:
            try:
                return content.decode('latin-1')
            except Exception as e:
                raise ValueError(f"Could not decode text file: {str(e)}")


def parse_questions_from_text(raw_text: str) -> list:
    """
    Parses a string of text into a structured list of questions with options.
    Supports formats:
    - 1. Question text? / Q1: Question text?
    - A) Option / a. Option / 1. Option / *A) Option (Correct)
    - Answer: A / Correct: B / Ans: C / Correct Answer: True
    - Explanation: ...
    - Marks: 2 / Points: 1
    """
    if not raw_text or not raw_text.strip():
        return []

    lines = [l.strip() for l in raw_text.splitlines() if l.strip()]
    questions = []
    current_q = None

    q_pattern = re.compile(r'^(?:Q(?:uestion)?\s*\d+[\.\:\)\-]?|\d+[\.\)\:])\s*(.+)', re.IGNORECASE)
    opt_pattern = re.compile(r'^(?:[\*\-\•]|\([xX\s]\))?\s*(?:\(?([A-Da-d1-4])[\.\)\:\-]\s*|\b([A-Da-d])\s*[\.\)])\s*(.+)', re.IGNORECASE)
    ans_pattern = re.compile(r'^(?:(?:Correct\s*)?Ans(?:wer)?[\s\:\-]+|\*Ans[\s\:\-]+)\s*([A-Da-d1-4]|True|False|\w+)', re.IGNORECASE)
    exp_pattern = re.compile(r'^(?:Explanation|Rationale|Note)[\s\:\-]+\s*(.+)', re.IGNORECASE)
    marks_pattern = re.compile(r'^(?:Marks|Points|Score)[\s\:\-]+\s*(\d+(?:\.\d+)?)', re.IGNORECASE)

    for line in lines:
        # Check for new Question
        q_match = q_pattern.match(line)
        if q_match:
            if current_q and current_q.get('question_text') and current_q.get('options'):
                questions.append(current_q)
            current_q = {
                'question_text': q_match.group(1).strip(),
                'question_type': 'mcq',
                'marks': 1.0,
                'explanation': '',
                'options': [],
                'correct_answer_char': None,
            }
            continue

        # If not matched question yet, check if line looks like question
        if not current_q:
            if line.endswith('?') or line.lower().startswith('what') or line.lower().startswith('which') or line.lower().startswith('how'):
                current_q = {
                    'question_text': line,
                    'question_type': 'mcq',
                    'marks': 1.0,
                    'explanation': '',
                    'options': [],
                    'correct_answer_char': None,
                }
                continue

        # Check for Marks
        marks_match = marks_pattern.match(line)
        if marks_match and current_q:
            try:
                current_q['marks'] = float(marks_match.group(1))
            except (ValueError, TypeError):
                pass
            continue

        # Check for Answer
        ans_match = ans_pattern.match(line)
        if ans_match and current_q:
            ans_val = ans_match.group(1).strip().upper()
            current_q['correct_answer_char'] = ans_val
            continue

        # Check for Explanation
        exp_match = exp_pattern.match(line)
        if exp_match and current_q:
            current_q['explanation'] = exp_match.group(1).strip()
            continue

        # Check for Option
        opt_match = opt_pattern.match(line)
        if opt_match and current_q:
            char = (opt_match.group(1) or opt_match.group(2) or '').upper()
            opt_text = opt_match.group(3).strip()
            is_correct = False

            # Check if line had an asterisk * or "(correct)" tag
            if line.startswith('*') or '[x]' in line.lower() or '(correct)' in opt_text.lower():
                is_correct = True
                opt_text = re.sub(r'\(correct\)', '', opt_text, flags=re.IGNORECASE).strip()
                opt_text = re.sub(r'\[x\]', '', opt_text, flags=re.IGNORECASE).strip()

            current_q['options'].append({
                'char': char,
                'option_text': opt_text,
                'is_correct': is_correct,
            })
            continue

        # True/False options directly (e.g. line is just "True" or "False")
        if current_q and line.strip().lower() in ('true', 'false'):
            char = 'A' if line.strip().lower() == 'true' else 'B'
            current_q['question_type'] = 'true_false'
            current_q['options'].append({
                'char': char,
                'option_text': line.strip().capitalize(),
                'is_correct': False
            })
            continue

        # If it's extra text continuation
        if current_q:
            if not current_q['options']:
                current_q['question_text'] += ' ' + line
            else:
                if current_q.get('explanation'):
                    current_q['explanation'] += ' ' + line
                elif current_q['options']:
                    current_q['options'][-1]['option_text'] += ' ' + line

    # Append trailing question
    if current_q and current_q.get('question_text') and current_q.get('options'):
        questions.append(current_q)

    # Post-process correct answer attribution
    for q in questions:
        c_char = q.get('correct_answer_char')
        if c_char:
            matched = False
            for o in q['options']:
                if o['char'] == c_char or o['option_text'].strip().upper() == c_char:
                    o['is_correct'] = True
                    matched = True
            # Also check if c_char is a digit matching 1-based index
            if not matched and c_char.isdigit():
                idx = int(c_char) - 1
                if 0 <= idx < len(q['options']):
                    q['options'][idx]['is_correct'] = True
                    matched = True

        # If still no option marked correct, mark the first option by default
        has_correct = any(o.get('is_correct') for o in q['options'])
        if not has_correct and q['options']:
            q['options'][0]['is_correct'] = True

        # Detect question type
        opt_texts = [o['option_text'].strip().lower() for o in q['options']]
        if set(opt_texts) == {'true', 'false'}:
            q['question_type'] = 'true_false'
        else:
            correct_count = sum(1 for o in q['options'] if o.get('is_correct'))
            if correct_count > 1:
                q['question_type'] = 'multiple_select'
            else:
                q['question_type'] = 'mcq'

    return questions


def generate_sample_docx_bytes() -> bytes:
    """Generates a downloadable sample Word document containing question templates."""
    if docx is None:
        return b""
    doc = docx.Document()
    doc.add_heading("Course Assessment Question Bank Template", level=1)
    doc.add_paragraph("Instructions: Format questions as shown below. Options can be A, B, C, D. Mark the correct answer using 'Answer: X' or an asterisk '*' on the correct option.")
    
    doc.add_heading("Sample Multiple Choice Questions", level=2)
    doc.add_paragraph("1. What is the primary purpose of Retrieval Augmented Generation (RAG)?")
    doc.add_paragraph("A) To replace databases with vectors")
    doc.add_paragraph("B) To ground LLM outputs in verified external knowledge")
    doc.add_paragraph("C) To train models from scratch")
    doc.add_paragraph("D) To speed up graphic rendering")
    doc.add_paragraph("Answer: B")
    doc.add_paragraph("Explanation: RAG supplements prompts with external retrieved domain documents.")
    doc.add_paragraph("Marks: 2")
    
    doc.add_paragraph("2. Which container orchestration engine is managed by Amazon Web Services?")
    doc.add_paragraph("A) Amazon ECS / EKS")
    doc.add_paragraph("B) Apache Hadoop")
    doc.add_paragraph("C) MySQL Workbench")
    doc.add_paragraph("D) NGINX Proxy")
    doc.add_paragraph("Answer: A")
    doc.add_paragraph("Marks: 1")
    
    doc.add_paragraph("3. Python is a dynamically typed programming language.")
    doc.add_paragraph("A) True")
    doc.add_paragraph("B) False")
    doc.add_paragraph("Answer: A")
    doc.add_paragraph("Marks: 1")
    
    f = io.BytesIO()
    doc.save(f)
    f.seek(0)
    return f.read()


def generate_sample_text() -> str:
    """Generates a plain text sample template."""
    return """1. What is the primary purpose of Retrieval Augmented Generation (RAG)?
A) To replace databases with vectors
B) To ground LLM outputs in verified external knowledge
C) To train models from scratch
D) To speed up graphic rendering
Answer: B
Explanation: RAG supplements prompts with external retrieved domain documents.
Marks: 2

2. Which container orchestration engine is managed by Amazon Web Services?
A) Amazon ECS / EKS
B) Apache Hadoop
C) MySQL Workbench
D) NGINX Proxy
Answer: A
Marks: 1

3. Python is a dynamically typed programming language.
A) True
B) False
Answer: A
Marks: 1
"""
