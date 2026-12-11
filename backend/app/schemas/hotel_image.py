
from pydantic import BaseModel, ConfigDict


class HotelImageResponse(BaseModel):
    id: int
    image_url: str
    is_primary: bool
    hotel_id: int

    model_config = ConfigDict(from_attributes=True)
