from datetime import datetime
from enum import Enum

DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

def is_open_now(hours: dict | None, now: datetime | None = None) -> bool:

    if hours is None:
        return True 

    if now is None:
        now = datetime.now()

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