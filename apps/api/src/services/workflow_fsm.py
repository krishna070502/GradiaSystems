from transitions import Machine

from src.models.enums import WorkflowInstanceStatus

STATES = [s.value for s in WorkflowInstanceStatus]

TRANSITIONS = [
    {"trigger": "start", "source": "PENDING", "dest": "IN_PROGRESS"},
    {"trigger": "approve", "source": "IN_PROGRESS", "dest": "APPROVED"},
    {"trigger": "reject", "source": ["PENDING", "IN_PROGRESS"], "dest": "REJECTED"},
    {
        "trigger": "cancel",
        "source": ["PENDING", "IN_PROGRESS"],
        "dest": "CANCELLED",
    },
]


class InstanceFSM:
    """Thin wrapper around `transitions` to validate instance status changes."""

    def __init__(self, initial: str):
        self.state = initial
        self.machine = Machine(
            model=self,
            states=STATES,
            transitions=TRANSITIONS,
            initial=initial,
            auto_transitions=False,
            ignore_invalid_triggers=False,
        )
