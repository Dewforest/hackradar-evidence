// Checked against the two original CLI results by review.test.mjs. Works offline via file://.
globalThis.OMEGA_TRIAL = {
  "first": {
    "status": "paused",
    "threadId": "2bfd762bfb6ab2d46deb8c7578f71345c4d3acc2d2e6fa9dfb7fff70f2735b27",
    "source": 1,
    "total": 3,
    "verified": {
      "rows": [
        {
          "source": 1,
          "field": "team",
          "quote": "Solo only.",
          "value": [
            1,
            1
          ],
          "model": true
        },
        {
          "source": 1,
          "field": "register",
          "quote": "Registration closes on Jan 6, 2027 at 16:00 UTC.",
          "value": "2027-01-06T16:00:00.000Z",
          "model": true
        }
      ],
      "rejected": []
    }
  },
  "continued": {
    "status": "completed",
    "threadId": "2bfd762bfb6ab2d46deb8c7578f71345c4d3acc2d2e6fa9dfb7fff70f2735b27",
    "mode": "codex",
    "name": "Open Workshop · synthetic example",
    "profile": {
      "team": 1,
      "hours": 12,
      "kvm": false
    },
    "registered": false,
    "effort": 8,
    "sources": [
      {
        "text": "Solo only. Registration closes on Jan 6, 2027 at 16:00 UTC.",
        "url": ""
      },
      {
        "text": "Submission closes on Jan 9, 2027 at 18:00 UTC. Prize recipients must live in the host city.",
        "url": ""
      },
      {
        "text": "Revised schedule. Registration closes on Jan 6, 2027 at 17:00 UTC.",
        "url": ""
      }
    ],
    "demo": true,
    "clock": "2026-12-29T08:00:00.000Z",
    "decision": {
      "rows": [
        {
          "source": 1,
          "field": "team",
          "quote": "Solo only.",
          "value": [
            1,
            1
          ],
          "model": true
        },
        {
          "source": 1,
          "field": "register",
          "quote": "Registration closes on Jan 6, 2027 at 16:00 UTC.",
          "value": "2027-01-06T16:00:00.000Z",
          "model": true
        },
        {
          "source": 2,
          "field": "submit",
          "quote": "Submission closes on Jan 9, 2027 at 18:00 UTC.",
          "value": "2027-01-09T18:00:00.000Z",
          "model": true
        },
        {
          "source": 2,
          "field": "condition",
          "quote": "Prize recipients must live in the host city.",
          "value": null,
          "model": true,
          "question": "If seeking a prize, do you live in the host city?"
        },
        {
          "source": 3,
          "field": "register",
          "quote": "Registration closes on Jan 6, 2027 at 17:00 UTC.",
          "value": "2027-01-06T17:00:00.000Z",
          "model": true
        }
      ],
      "issues": [
        "registerConflict"
      ],
      "rejected": [],
      "conditions": [
        {
          "source": 2,
          "field": "condition",
          "quote": "Prize recipients must live in the host city.",
          "value": null,
          "model": true,
          "question": "If seeking a prize, do you live in the host city?"
        }
      ],
      "register": [
        "2027-01-06T16:00:00.000Z",
        "2027-01-06T17:00:00.000Z"
      ],
      "submit": [
        "2027-01-09T18:00:00.000Z"
      ],
      "team": [
        1,
        1
      ],
      "state": "conflict",
      "part": null,
      "deadline": null
    }
  }
}
