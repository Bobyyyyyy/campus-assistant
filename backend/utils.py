from datetime import datetime
from enum import Enum
from zoneinfo import ZoneInfo

DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

# Opening hours are wall-clock times at the campus, while the server (e.g. a
# Docker container) usually runs in UTC: evaluate "now" in the campus time zone.
CAMPUS_TZ = ZoneInfo("Europe/Rome")

def is_open_now(hours: dict | None, now: datetime | None = None) -> bool:
    """Tell whether a PoI is open at the given time (default: now at the campus). No hours means always open."""
    if hours is None:
        return True

    if now is None:
        now = datetime.now(CAMPUS_TZ)

    day_key = DAY_KEYS[now.weekday()]
    slots = hours.get(day_key, [])
    current = now.strftime("%H:%M") 

    for slot in slots:
        open_time, close_time = slot[0], slot[1]
        if open_time <= current <= close_time:
            return True
    return False


class Category(str, Enum):
    RISTORAZIONE = "ristorazione"
    FONTANELLA = "fontanella"
    UNIBO = "unibo"
    MUSEO = "museo"

class EventType(str, Enum):
    SUGGESTION_SHOWN = "suggestion_shown"
    POI_SELECTED = "poi_selected"
    NOTIFICATION_SENT = "notification_sent"


class Reason(str, Enum):
    NEARBY = "nearby"
    OPEN = "open"
    PREFERRED_CATEGORY = "preferred_category"


class Feedback(str, Enum):
    USEFUL = "useful"
    NOT_USEFUL = "not_useful"
    SAVED = "saved"
    IGNORED = "ignored"