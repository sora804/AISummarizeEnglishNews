# How we develop

This project is built with TDD (Test-Driven Development), a method where we write tests first. This document explains the steps and the reasons.

We apply the steps in this document to both the backend and the frontend. Reason: with one way of working, we do not get lost.

## What is TDD

In TDD, we write the conditions that a program must meet as tests, before we write the program. Then we repeat three steps in order: Red, Green, and Refactor.

We write tests first to decide the specification in a form that can be run. In this project, an AI (Claude Code) writes the code, so tests written by a person help us check whether the AI's code is correct.

## The three steps

### Red (write a failing test)

We write a test for a feature that does not exist yet, and confirm that the test fails. We confirm the failure to avoid a wrong test that always passes.

In this step, we write the tests for all functions. The function under test is an empty function that has only the arguments and the return value written in `4detail-design.md` (the "Backend" part for the backend, and the "Frontend" part for the frontend). We do not write the body yet.

### Green (make the tests pass)

We write the minimum code that makes the tests pass. We do not try to write good code yet. We only aim to pass the tests. We do this for all functions. After this step, the tests pass.

### Refactor (tidy up)

We tidy up the code so it is easier to read, without changing its behavior. After this step, the tests still pass. If the behavior changes during tidying, a test fails, so we notice it quickly.

## Moving between steps

In this project, a person always checks the result before the next step. Concretely, we do not go to the next Green or Refactor step until a person says "go ahead" in the chat where the AI is working. If the AI moved on by itself, people would lose the chance to check the content. This rule applies to both new development and changes.

## How to change

A change to something built with TDD also starts from tests. Reason: the existing tests watch the behavior that must not break.

### Steps

1. Run all tests, and start from a state where all of them pass.
2. Red: write one test for the behavior you want to change, and confirm that it fails for the reason you expected.
3. Green: fix the code so that this test and all existing tests pass.
4. Refactor: tidy up while the tests keep passing.
5. Repeat steps 2 to 4 until there is no behavior left to change.

### The first step for each kind of change

| Kind of change | What to do first |
|---|---|
| Add a feature | Add a new test |
| Change the specification | Rewrite the expected value of the related test to the new specification, and make it fail |
| Fix a bug | Write a failing test that reproduces the bug (so that we notice if it comes back) |
| Remove a feature | Delete the tests and the code that are no longer needed |
| Refactoring | Do not change the tests. Change only the code |

### When an unexpected test fails

- The code is broken: fix the code.
- The test is old, or depends too much on the implementation: fix the test.
- The behavior is no longer needed: delete the test.

Do not rewrite an expected value only to make the test pass. First check whether the specification really changed.

### Points to watch

- Do not change a feature and refactor at the same time. Reason: we cannot tell the cause of a failure.
- When you change a part that has no tests, first write tests that record the current behavior.

## How to handle CSS (the look)

CSS (`*.module.css`, `app/globals.css`) is not a target of TDD. The AI checks it instead.
Reason: jsdom (the fake browser used in tests) does not calculate layout or colors, so unit tests cannot check the look.

### Steps

1. Take the sizes and colors in `docs-JA/6screen-design.md` as correct, and write the CSS to match them.
2. Use only the variables in `app/globals.css` for colors. Do not write color values directly. Reason: to change the colors in one place.
3. After changing CSS, the AI does the following, even if no one asks:
   1. In `frontend`, run `npm run check:screens`. It takes screenshots of the top page, the summary page, and the original-source page at PC width (1280px) and smartphone width (375px, to check widths under 480px), and writes the images and the styles calculated by the browser (`styles.json`) to `frontend/screenshots/`.
   2. Compare the images (broken layout, overflow, impression) and `styles.json` (values of sizes and colors) with `6screen-design.md`. Reason: images are weak at small differences in values, and numbers are weak at broken layout, so we look at both.
   3. If something differs from the design document, ask a person which one is correct. Reason: if the AI decided the specification by itself, the design document and the code would drift apart.
4. Run all tests, and confirm that they still pass. Reason: to check that the CSS change did not break a className or the structure.

### How the screenshots are taken (`npm run check:screens`)

- The main script is `frontend/scripts/checkScreens.mjs`. It takes screenshots with Chromium through Playwright (a tool that controls a browser; in devDependencies). Only the first time, run `npx playwright install chromium`.
- The script starts a fake API (it returns fixed articles) and `next dev` by itself, and stops them after taking the screenshots. You do not need to start the app first. Reason: we can take screenshots without Docker and the DB, and we always use the same articles, so it is easy to compare with the last time.
- The fake articles include a summary with two paragraphs and a long title. Reason: to check the space between paragraphs and how the title wraps.
- `styles.json` has the calculated values of size, spacing, text, and color for h1, the title, the time, the divider line, the body, and the buttons.
- The combinations of pages and widths, and the responses of the fake API, are in `frontend/scripts/screenPlan.mjs`, and they have unit tests. Reason: CLAUDE.md says "write tests when you write code". The part that controls the browser is checked by looking at the screenshots.
- `frontend/screenshots/` is in `.gitignore`. Reason: it is generated output that changes each time.

### What to write in tests, and what not to write

- Write: whether an element exists, the wording, the link target, and other behavior and structure.
- Do not write: colors, spaces, fonts, and other values of the look.

## Related test rules

The detailed rules for tests (write both success and failure cases, do not call real external services, and so on) are in "8. Test policy" of `4detail-design.md`.
