from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException, status


def to_object_id(value: str, what: str = "Resource") -> ObjectId:
    """Parse a path-supplied id. A malformed id is a 404 (nothing can match it),
    not a 500 from an unhandled bson.InvalidId."""
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{what} not found")
