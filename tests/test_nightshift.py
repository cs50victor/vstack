import base64
import contextlib
import os
import subprocess
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch

import nightshift as ns


class NightshiftTests(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(contextlib.chdir(self.temp))
        self.enterContext(
            patch.dict(
                os.environ,
                {
                    "GITHUB_REPOSITORY": "owner/project",
                    "GITHUB_RUN_ID": "101",
                    "GITHUB_OUTPUT": str(self.temp / "output"),
                    "PUBLISH_CHANGES": "false",
                    "RESPONSES_URL": "https://gateway.example/v1/responses",
                    "TELEMETRY_URL": "https://gateway.example/otel/",
                    "NIGHTSHIFT_TOKEN": "",
                    "ORIGINAL": "a" * 40,
                },
            )
        )
        self.owner = {"id": 1, "type": "User"}
        self.event = {
            "action": "created",
            "sender": self.owner,
            "repository": {"id": 2, "owner": self.owner, "default_branch": "main"},
            "comment": {"body": "@vicatnight fix", "user": self.owner},
            "issue": {"number": 3, "pull_request": {}},
        }
        self.pr = {
            "user": self.owner,
            "state": "open",
            "base": {"ref": "main"},
            "head": {"sha": "a" * 40, "ref": "dev", "repo": {"id": 2}},
        }
        self.commit = {"author": self.owner, "commit": {"message": "feat: initial"}}
        self.data = {
            "pulls/3": self.pr,
            "commits/" + "a" * 40: self.commit,
            "branches/main": {"commit": {"sha": "a" * 40}},
            "issues/3": {
                "state": "open",
                "title": "Example",
                "body": "Text",
                "user": self.owner,
            },
        }
        self.api = self.enterContext(
            patch.object(ns, "api", side_effect=self.data.__getitem__)
        )

    def test_commands(self):
        for mode in ("review", "explain", "fix"):
            for prefix in ("/vic", "@vicatnight"):
                self.event["comment"]["body"] = f"{prefix} {mode} please\ncheck this"
                task = ns.resolve(self.event)
                self.assertEqual(
                    (task.mode, task.request), (mode, "please\ncheck this")
                )
        for body in ("@vicatnight fixes", "quoted /vic fix", "/vic implement", "/vic"):
            self.event["comment"]["body"] = body
            self.assertIsNone(ns.resolve(self.event))

    def test_reject_outsiders_forks_default_branch_and_closed_pr(self):
        for obj, key, value in [
            (self.event, "sender", {"id": 9}),
            (self.event["comment"], "user", {"id": 9}),
            (self.pr["head"], "ref", "main"),
            (self.pr["head"], "repo", {"id": 90}),
            (self.pr, "user", {"id": 9}),
            (self.pr, "state", "closed"),
        ]:
            with patch.dict(obj, {key: value}):
                self.assertIsNone(ns.resolve(self.event))

    def test_ci_only_current_failed_owner_revision_once(self):
        self.event["action"] = "completed"
        run = self.event["workflow_run"] = {
            "id": 41,
            "actor": self.owner,
            "event": "pull_request",
            "conclusion": "failure",
            "head_sha": "a" * 40,
            "head_branch": "dev",
            "head_repository": {"id": 2},
            "run_attempt": 1,
            "pull_requests": [{"number": 3}],
        }
        self.assertEqual(ns.resolve(self.event).ci_run, 41)
        for key, value in [
            ("head_sha", "b" * 40),
            ("conclusion", "success"),
            ("run_attempt", 2),
            ("pull_requests", []),
            ("head_repository", None),
            ("event", "push"),
        ]:
            with patch.dict(run, {key: value}):
                self.assertIsNone(ns.resolve(self.event))
        self.commit["commit"]["message"] += "\nNightshift-Run: 2"
        self.assertIsNone(ns.resolve(self.event))

    def test_implementation_uses_new_branch_and_draft(self):
        del self.event["issue"]["pull_request"]
        self.assertIsNone(ns.resolve(self.event))
        self.event["comment"]["body"] = "/vic implement"
        task = ns.resolve(self.event)
        self.assertEqual(task.branch, "nightshift/issue-3-101")
        ns.prepare(task, self.temp)
        self.assertIn("Example", Path("request.txt").read_text())
        self.assertIn("mode=implement", Path("output").read_text())
        self.api.reset_mock()
        self.api.side_effect = [
            {},
            {"data": {"createCommitOnBranch": {"commit": {"url": "commit"}}}},
            {"html_url": "pr"},
        ]
        self.assertEqual(ns.commit(task, {}, "summary"), "pr")
        ref, mutation, pr = self.api.call_args_list
        self.assertEqual(ref.args[1]["ref"], "refs/heads/" + task.branch)
        self.assertEqual(
            mutation.args[1]["variables"]["input"]["expectedHeadOid"], task.sha
        )
        self.assertTrue(pr.args[1]["draft"])

    def test_telemetry_config(self):
        task = ns.resolve(self.event)
        otel = tomllib.loads(ns.config(task))["otel"]
        for exporter, signal in (("exporter", "logs"), ("trace_exporter", "traces")):
            self.assertEqual(
                otel[exporter]["otlp-http"]["endpoint"],
                "https://gateway.example/otel/v1/" + signal,
            )
        self.assertTrue(otel["log_agent_responses"])
        self.assertEqual(otel["span_attributes"]["github.run_id"], "101")
        os.environ["RESPONSES_URL"] = "http://unsafe.example"
        with self.assertRaises(ValueError):
            ns.config(task)

    def test_proposals_only_comment_and_stale_heads_fail(self):
        task = ns.resolve(self.event)
        self.api.reset_mock()
        self.api.side_effect = [{}]
        Path("result").mkdir()
        Path("result/reply.md").write_text("Implemented @someone")
        Path("result/changes.patch").write_text("proposal")
        ns.publish(task, self.temp)
        self.api.assert_called_once()
        path, payload = self.api.call_args.args
        self.assertEqual(path, "issues/3/comments")
        self.assertNotIn("@someone", payload["body"])
        self.assertIn("Proposal only", payload["body"])
        os.environ["PUBLISH_CHANGES"] = "true"
        with self.assertRaisesRegex(ValueError, "NIGHTSHIFT_TOKEN"):
            ns.publish(task, self.temp)
        os.environ["ORIGINAL"] = "b" * 40
        with self.assertRaisesRegex(ValueError, "changed"):
            ns.publish(task, self.temp)
        self.api.assert_called_once()

    def fixture(self):
        subprocess.run(["git", "init", "-q", "source"], check=True)
        Path("source/old").write_text("old\n")
        ns.git("add", "old")
        ns.git(
            "-c",
            "user.name=Test",
            "-c",
            "user.email=test@example.org",
            "-c",
            "commit.gpgsign=false",
            "commit",
            "-qm",
            "base",
        )
        return ns.git("rev-parse", "HEAD").decode().strip()

    def apply(self, sha):
        ns.git("add", "-A")
        patch_file = Path("changes.patch")
        patch_file.write_bytes(ns.git("diff", "--cached", "--binary", sha))
        ns.git("reset", "-q", sha)
        return ns.validate_patch(patch_file, sha)

    def test_real_patch_to_graphql(self):
        sha = self.fixture()
        Path("source/old").unlink()
        Path("source/new").write_text("new\n")
        files = self.apply(sha)
        self.assertEqual(files["deletions"], [{"path": "old"}])
        self.assertEqual(base64.b64decode(files["additions"][0]["contents"]), b"new\n")

    def test_block_settings_symlinks_and_binary(self):
        sha = self.fixture()
        for name in [".github/workflows/ci.yml", "AGENTS.md", "link", "binary"]:
            path = Path("source", name)
            path.parent.mkdir(parents=True, exist_ok=True)
            if name == "link":
                path.symlink_to("old")
            else:
                path.write_bytes(b"\0" if name == "binary" else b"edit\n")
            with self.assertRaisesRegex(ValueError, "Blocked"):
                self.apply(sha)
            path.unlink()
            ns.git("reset", "-q", sha)
