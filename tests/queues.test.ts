import { expect, test } from "bun:test";

const workflow = Bun.YAML.parse(await Bun.file(".github/workflows/review.lock.yml").text());

for (const job of ["agent", "conclusion"]) {
  test(`${job} queues isolate PRs, reviewers and reply threads`, () => {
    const { group, queue } = workflow.jobs[job].concurrency;
    const key = (number: string, reviewer: string, thread: string) =>
      group.replaceAll("${{ inputs.number }}", number)
        .replaceAll("${{ inputs.reviewer }}", reviewer)
        .replaceAll("${{ inputs.thread }}", thread);
    const keys = [
      key("13", "code-quality", "0"),
      key("14", "code-quality", "0"),
      key("13", "pr-scope", "0"),
      key("13", "code-quality", "42"),
      key("13", "code-quality", "43"),
    ];
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.join("")).not.toContain("${{");
    expect(queue).toBe("max");
  });
}
