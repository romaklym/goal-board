// Tells the page how to draw a submission for this goal. Optional: delete this
// file when you start a goal that has nothing to draw, and the page shows
// scores only.
//
// The page calls this only after check.mjs has accepted the submission, and it
// draws the shapes itself. Return numbers, never text from the submission.

export function view(submission) {
  return {
    shape: 'circles',
    circles: submission.circles.map(([x, y, r]) => ({ x: Number(x), y: Number(y), r: Number(r) })),
  };
}
