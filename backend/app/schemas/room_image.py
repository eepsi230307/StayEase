
from pydantic import BaseModel, ConfigDict


class RoomImageResponse(BaseModel):
    id: int
    image_url: str
    room_id: int

    model_config = ConfigDict(from_attributes=True)
