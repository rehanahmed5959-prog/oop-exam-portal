# User guide

## Getting started

Create an account with a username (3–32 letters, digits, `_ . -`) and a password of at least 8 characters. Your progress, drafts and exam history are saved to your account.

The left rail holds the main sections. On a phone it becomes a **Menu** button at the top.

## Dashboard

Shows how ready you are, based only on what you have actually answered:
- overall readiness and average marks
- mastery per topic, with weak and strong topics listed separately
- programming vs theory accuracy
- recent exams and activity
- a recommended next practice

A new account starts empty and suggests where to begin.

## Topic practice

1. Choose **All**, **Programming** or **Theory and diagrams**, then filter by topic, category, difficulty and type if you like.
2. Open a question from the list, or press **Start a question**. It gives you a question you haven't attempted first, then the ones you scored lowest on.

### Programming questions

- Write your answer in the editor. Your code is saved as you type and comes back when you return.
- **Run** compiles and runs your program against the sample input, or against your own input if you choose **Custom input**. You see the compiler messages, output, exit status, time and memory. Ctrl+Enter runs.
- **Submit for marking** runs the full marking:
  - compilation
  - sample tests and hidden tests (hidden tests show only whether they passed)
  - rubric checks for the required OOP constructs, for example that the base class is really abstract or that `operator+` is a member
  - a memory check for leaks, double deletes and out-of-bounds access, where the question asks for it

  Compiling is not enough to earn marks, and printing the sample output without solving the task fails the hidden tests.
- The feedback lists what you did correctly, what was wrong and why, the concept involved, and what to try next. If the server has AI enabled, tick **Add AI tutor feedback** before submitting for an AI explanation. It explains the marker's findings; it does not change your marks.
- The reference solution stays hidden. **Show solution** asks you to confirm and is recorded on your attempt.

### Theory questions

- **Multiple choice:** pick one answer (or several where the question says so).
- **Output prediction:** type exactly what the program prints. Each line is marked.
- **Written answers:** answer in your own words. Marks are given for the key points covered. The model answer is shown only after you submit.
- **FURPS / FURPS+:** classify each requirement into its category.
- **UML class and use case diagrams:**
  - Add elements in the side panel: classes, actors, use cases, system boundary.
  - Add attributes and methods to classes, and mark a class abstract.
  - Connect elements with a relationship type: association, aggregation, composition, generalisation, dependency, «include», «extend».
  - Drag elements to arrange them; with an element selected, arrow keys move it.
  - Direction matters:
    - generalisation goes from child to parent
    - aggregation and composition go from the whole to the part
    - «include» goes from the base use case to the included one
    - «extend» goes from the extension to the base

## C++ editor

A free editor for your own experiments.
- Up to 10 input cases per run.
- An optional memory check (AddressSanitizer).
- Programs are limited in CPU time, memory and output. Infinite loops are stopped and reported as a timeout.
- Your code is saved automatically.

## Exams

1. Choose a paper:
   - **Full examination:** 120 min, 50 marks; multiple choice, written/output/design, and two programming questions.
   - **Programming paper:** 120 min, 50 marks.
   - **Theory paper:** 60 min, 40 marks.
2. Optionally change the duration, difficulties and topics.
3. **Start exam** asks for confirmation; the timer starts on the server at that moment.

In the exam room:
- The question palette shows each question's state: not visited, visited, answered, flagged. Flag questions to come back to.
- Answers are saved automatically every few seconds and when you leave the page. If your browser closes or you refresh, reopen the exam: your answers and the remaining time are restored.
- You can run your program against the sample input, but there are no hints, tests, rubrics or solutions during the exam. While the exam is open, its questions are locked in practice.
- Warnings appear at 10, 5 and 1 minutes. At zero the exam is submitted automatically. The server enforces the deadline even if your browser is closed.
- **Submit exam** asks for confirmation first and shows how many questions are unanswered.

The result page shows your total, marks per question and per topic, topics to revise, and the full feedback for every answer. Programming answers take a few seconds to mark; the page updates by itself.

## Mistakes to retry and attempt history

**Mistakes to retry** lists questions you lost marks on, most repeated first, with a **Retry** link (from a past attempt: **Retry in practice**). **Attempt history** lists every graded answer, practice and exam; open one to see your answer and its feedback again.

## For instructors

Accounts listed in `INSTRUCTOR_USERNAMES` see **Question bank**:
- **Browse:** every question with its reference solution, hidden tests, rubric and validation report.
- **Retire or restore:** retired questions are no longer served.
- **Generate** (needs the AI key on the server): choose topic, question type, difficulty and marks. The 12-step pipeline log is shown for every job. Generated questions are added only if they pass the same automatic validation as the curated bank; rejected ones are kept with their report and never served.
