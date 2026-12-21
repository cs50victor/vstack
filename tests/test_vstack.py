import contextlib
import os
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest.mock import patch

import vstack as ns


class VstackTests(unittest.TestCase):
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
                    "RESPONSES_URL": "https://gateway.example/v1/responses",
                    "TELEMETRY_URL": "https://gateway.example/otel/",
                    "ORIGINAL": "a" * 40,
                },
            )
        )
        os.environ.pop("VSTACK_NAME", None)
        self.owner = {"id": 1, "type": "User"}
        self.event = {
            "action": "created",
            "sender": self.owner,
            "repository": {"id": 2, "owner": self.owner, "default_branch": "main"},
            "comment": {"body": "@vicatnight review", "user": self.owner},
            "issue": {"number": 3, "pull_request": {}},
        }
        self.pr = {
            "user": self.owner,
            "state": "open",
            "base": {"ref": "main"},
            "head": {"sha": "a" * 40, "ref": "dev", "repo": {"id": 2}},
        }
        self.api = self.enterContext(
            patch.object(ns, "api", side_effect={"pulls/3": self.pr}.__getitem__)
        )

    def test_review_commands(self):
        for prefix in ("/vstack", "@vicatnight"):
            self.event["comment"]["body"] = f"{prefix} review please\ncheck this"
            task = ns.resolve(self.event)
            self.assertEqual(task.request, "please\ncheck this")
            self.assertEqual(task.sha, self.pr["head"]["sha"])

    def test_configured_name_replaces_only_the_slash_command(self):
        for name in ("vic", "atlas", "bot", "a.b"):
            os.environ["VSTACK_NAME"] = name
            for body in (
                f"/{name} review check retries",
                "@vicatnight review check retries",
            ):
                self.event["comment"]["body"] = body
                self.assertEqual(ns.resolve(self.event).request, "check retries")
            for body in (
                "/vstack review",
                "/axb review",
                f"/{name} fix",
                f"/{name} reviews",
            ):
                self.event["comment"]["body"] = body
                self.assertIsNone(ns.resolve(self.event))

    def test_empty_name_uses_the_default(self):
        os.environ["VSTACK_NAME"] = ""
        self.event["comment"]["body"] = "/vstack review"
        self.assertEqual(ns.resolve(self.event).request, "")
        self.event["comment"]["body"] = "/vic review"
        self.assertIsNone(ns.resolve(self.event))

    def test_non_review_commands_and_issues_are_ignored(self):
        for prefix in ("/vstack", "@vicatnight"):
            for command in ("fix this", "implement", "explain", "reviews", ""):
                self.event["comment"]["body"] = f"{prefix} {command}"
                self.assertIsNone(ns.resolve(self.event))
        del self.event["issue"]["pull_request"]
        for body in ("/vstack review", "/vstack implement"):
            self.event["comment"]["body"] = body
            self.assertIsNone(ns.resolve(self.event))
        self.api.assert_not_called()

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

    def test_failed_ci_does_not_start_an_agent(self):
        self.event["action"] = "completed"
        del self.event["comment"]
        self.event["workflow_run"] = {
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
        self.assertIsNone(ns.resolve(self.event))
        self.api.assert_not_called()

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

    def test_review_input(self):
        task = ns.resolve(self.event)
        with self.assertRaises(ValueError):
            ns.prepare(task, self.temp, "x" * 100001)
        ns.prepare(task, self.temp, "+new line")
        self.assertIn("+new line", Path("request.txt").read_text())
        self.assertEqual(Path("output").read_text().strip(), f"sha={task.sha}")

    def test_only_comment_on_the_reviewed_revision(self):
        task = ns.resolve(self.event)
        self.api.reset_mock()
        self.api.side_effect = [{}]
        Path("result").mkdir()
        Path("result/reply.md").write_text("Finding @someone")
        ns.publish(task, self.temp)
        self.api.assert_called_once()
        path, payload = self.api.call_args.args
        self.assertEqual(path, "issues/3/comments")
        self.assertNotIn("@someone", payload["body"])
        self.assertIn("Finding", payload["body"])
        self.assertIn(task.sha[:12], payload["body"])
        os.environ["ORIGINAL"] = "b" * 40
        with self.assertRaisesRegex(ValueError, "changed"):
            ns.publish(task, self.temp)
        self.api.assert_called_once()
