# How we develop

This project is built with TDD (Test-Driven Development), a method where we write tests first. This document explains the steps and the reasons.

## What is TDD

In TDD, we write the conditions that a program must meet as tests, before we write the program. Then we repeat three steps in order: Red, Green, and Refactor.

We write tests first to decide the specification in a form that can be run. In this project, an AI (Claude Code) writes the code, so tests written by a person help us check whether the AI's code is correct.

## The three steps

### Red (write a failing test)

We write a test for a feature that does not exist yet, and confirm that the test fails. We confirm the failure to avoid a wrong test that always passes.

In this step, we write the tests for all functions. The function under test is an empty function that has only the arguments and the return value written in `4backend-detail-design.md`. We do not write the body yet.

### Green (make the tests pass)

We write the minimum code that makes the tests pass. We do not try to write good code yet. We only aim to pass the tests. We do this for all functions. After this step, the tests pass.

### Refactor (tidy up)

We tidy up the code so it is easier to read, without changing its behavior. After this step, the tests still pass. If the behavior changes during tidying, a test fails, so we notice it quickly.

## Moving between steps

In this project, a person always checks the result before the next step. Concretely, we do not go to the next Green or Refactor step until a person says "go ahead" in the chat where the AI is working. If the AI moved on by itself, people would lose the chance to check the content.

## Related test rules

The detailed rules for tests (write both success and failure cases, do not call real external services, and so on) are in "8. Test policy" of `4backend-detail-design.md`.
